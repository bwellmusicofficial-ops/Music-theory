'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getAudioEngine } from '@/audio';
import { Button } from '@/components/ui';
import { Stave } from '@/components/stave';
import { createRng } from '@/engine/rng';
import type { Key, Passage, Terminology } from '@/engine/types';
import type { LearnerSettings } from '@/lesson/contracts';
import { barOf, lengthOf } from './challenge';
import {
  add,
  check,
  clear,
  createGame,
  MAX_ADDED,
  multiplierForStreak,
  next,
  skip,
  STREAK_STEP,
  tick,
  undo,
  type BarBuilderConfig,
  type GameEvent,
  type GameResult,
  type GameState,
  type Step,
} from './engine';
import { adviceText, barWord, contentsText, countText, feedbackText, fillState, tileName, timeText } from './text';
import { TileGlyph } from './tile-view';

export interface PlayScreenProps {
  settings: LearnerSettings;
  config: BarBuilderConfig;
  seed: number;
  onFinished: (result: GameResult) => void;
  onExit: () => void;
}

/** Longest frame time passed to the engine, so a stalled frame cannot skip a whole bar. */
const MAX_FRAME_MS = 100;
const TOAST_MS = 1600;
const C_MAJOR: Key = { tonic: { letter: 'C', accidental: 0 }, mode: 'major' };

type RunState = 'running' | 'paused' | 'countdown';
type Toast = { text: string; key: number };

function formatClock(secs: number): string {
  return `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
}

const wholeSecs = (g: GameState) => (g.roundLeftMs === null ? null : Math.ceil(g.roundLeftMs / 1000));

export function PlayScreen({ settings, config, seed, onFinished, onExit }: PlayScreenProps) {
  const t = settings.terminology;
  const untimed = config.untimed;

  const [initial] = useState(() => createGame(config, createRng(seed)));
  const gameRef = useRef<GameState>(initial);
  const [game, setGame] = useState<GameState>(initial);
  const [run, setRun] = useState<RunState>('running');
  const [count, setCount] = useState(3);
  const [toast, setToast] = useState<Toast | null>(null);

  const [announcement, setAnnouncement] = useState<{ text: string; key: number }>(() => ({
    text: `${barWord(t)[0]!.toUpperCase()}${barWord(t).slice(1)} 1. ${timeText(initial.challenge.time, t)}. ${barSpeech(initial, t)}`,
    key: 0,
  }));

  const latest = useRef({ settings, onFinished });
  useEffect(() => {
    latest.current = { settings, onFinished };
  });
  const keyCounter = useRef(0);
  const finishedRef = useRef(false);
  const barRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const firstTileRef = useRef<HTMLButtonElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );

  const playSound = useCallback((sound: 'correct' | 'wrong' | 'complete') => {
    if (!latest.current.settings.soundOn) return;
    try {
      getAudioEngine().playUi(sound);
    } catch {
      // Sound is best effort.
    }
  }, []);

  const showToast = useCallback((text: string) => {
    const key = ++keyCounter.current;
    setToast({ text, key });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast((x) => (x && x.key === key ? null : x)), TOAST_MS);
  }, []);

  const writeBar = useCallback(() => {
    const g = gameRef.current;
    const fill = fillRef.current;
    const holder = barRef.current;
    if (!fill || !holder || g.roundLeftMs === null) return;
    const total = g.config.roundSeconds * 1000;
    const fraction = Math.max(0, Math.min(1, g.roundLeftMs / total));
    fill.style.transform = `scaleX(${fraction.toFixed(4)})`;
    holder.dataset.low = fraction < 0.2 ? 'true' : 'false';
  }, []);

  /** Applies an engine step: stores the state, turns events into sound, speech and the view. */
  const commit = useCallback(
    (prev: GameState, step: Step) => {
      const g = step.state;
      gameRef.current = g;
      const said: string[] = [];
      let result: GameResult | null = null;
      const time = g.challenge.time;
      const describe = (ev: GameEvent) => {
        switch (ev.type) {
          case 'added':
            said.push(`Added ${tileName(ev.tile, t)}. ${barSpeech(g, t)}`);
            break;
          case 'undone':
            said.push(`Removed ${tileName(ev.tile, t)}. ${barSpeech(g, t)}`);
            break;
          case 'cleared':
            said.push(`Cleared. ${barSpeech(g, t)}`);
            break;
          case 'short':
          case 'long':
            playSound('wrong');
            said.push(`Not quite. ${feedbackText(ev.type, ev.difference, prev.challenge.time, t)} ${adviceText(ev.type, ev.difference, prev.challenge.time, t)}`);
            break;
          case 'solved': {
            playSound('correct');
            const tidy = ev.info.problems.length === 0;
            said.push(
              `${barWord(t)[0]!.toUpperCase()}${barWord(t).slice(1)} complete. ${ev.info.points} points${ev.info.multiplier > 1 ? `, times ${ev.info.multiplier}` : ''}. ${
                tidy ? 'Tidy bonus.' : `Not tidy: ${ev.info.problems[0]!.message}`
              }`,
            );
            break;
          }
          case 'skipped':
            showToast('Skipped');
            said.push('Skipped.');
            break;
          case 'levelUp':
            showToast(`Level ${ev.level}`);
            said.push(`Level up. Now level ${ev.level}.`);
            break;
          case 'bar':
            said.push(`${barWord(t)[0]!.toUpperCase()}${barWord(t).slice(1)} ${ev.number}. ${timeText(time, t)}. ${barSpeech(g, t)}`);
            break;
          case 'finished':
            result = ev.result;
            said.push('Round over.');
            break;
        }
      };
      step.events.forEach(describe);
      if (said.length > 0) setAnnouncement({ text: said.join(' '), key: ++keyCounter.current });

      if (step.events.length > 0 || wholeSecs(prev) !== wholeSecs(g)) setGame(g);
      writeBar();

      if (result && !finishedRef.current) {
        finishedRef.current = true;
        playSound('complete');
        latest.current.onFinished(result);
      }
    },
    [playSound, showToast, t, writeBar],
  );

  const act = useCallback(
    (fn: (s: GameState) => Step) => {
      const prev = gameRef.current;
      commit(prev, fn(prev));
    },
    [commit],
  );
  const addTile = useCallback((id: string) => act((s) => add(s, id)), [act]);
  const doUndo = useCallback(() => act(undo), [act]);
  const doClear = useCallback(() => act(clear), [act]);
  const doCheck = useCallback(() => act(check), [act]);
  const doSkip = useCallback(() => act(skip), [act]);
  const goNext = useCallback(() => act(next), [act]);

  // --- the frame loop: engine.tick plus the clock bar; React only hears about events and whole seconds ---
  useEffect(() => {
    if (run !== 'running' || untimed) return;
    let raf = 0;
    let last: number | null = null;
    const frame = (ts: number) => {
      const dt = last === null ? 0 : Math.min(Math.max(ts - last, 0), MAX_FRAME_MS);
      last = ts;
      const prev = gameRef.current;
      commit(prev, tick(prev, dt));
      if (gameRef.current.phase !== 'finished') raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [run, untimed, commit]);

  useEffect(() => {
    writeBar();
  }, [game.barNumber, run, writeBar]);

  // A new bar takes the place of one that had focus (the Next button, or Check): keep keyboard users on the tiles.
  useEffect(() => {
    if (game.barNumber === 1) return;
    const active = document.activeElement;
    if (!active || active === document.body) firstTileRef.current?.focus({ preventScroll: true });
  }, [game.barNumber]);

  // --- pause, resume with a countdown, hidden tab --------------------------------------------------
  const pause = useCallback(() => {
    setRun((r) => (r === 'running' || r === 'countdown' ? 'paused' : r));
  }, []);
  const resume = useCallback(() => {
    setCount(3);
    setRun('countdown');
    setAnnouncement({ text: 'Resuming in 3', key: ++keyCounter.current });
  }, []);
  useEffect(() => {
    if (run !== 'countdown') return;
    const id = setTimeout(() => {
      if (count > 1) {
        setCount(count - 1);
        setAnnouncement({ text: String(count - 1), key: ++keyCounter.current });
      } else {
        setRun('running');
      }
    }, 1000);
    return () => clearTimeout(id);
  }, [run, count]);
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') pause();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [pause]);

  // --- keys: 1 to 9 add a tile; Backspace undoes; Enter checks (or moves on once solved) ------------------
  useEffect(() => {
    if (run !== 'running') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable === true)) return;
      const onButton = !!(target && typeof target.closest === 'function' && target.closest('button'));
      const g = gameRef.current;
      if (g.phase === 'building' && e.key >= '1' && e.key <= '9') {
        const tile = g.challenge.tiles[Number(e.key) - 1];
        if (tile) {
          e.preventDefault();
          addTile(tile.id);
        }
      } else if (g.phase === 'building' && e.key === 'Backspace') {
        e.preventDefault();
        doUndo();
      } else if (e.key === 'Enter' && !onButton) {
        e.preventDefault();
        if (g.phase === 'building') doCheck();
        else if (g.phase === 'solved') goNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [run, addTile, doUndo, doCheck, goNext]);

  // --- render --------------------------------------------------------------------------------------------
  const { challenge } = game;
  const time = challenge.time;
  const events = useMemo(() => barOf(challenge, game.added).events, [challenge, game.added]);
  const soFar = useMemo(() => lengthOf(events), [events]);
  const fill = fillState(soFar, time);
  const building = game.phase === 'building';
  const solved = game.phase === 'solved' ? game.solved : null;
  const frozen = run !== 'running';
  const multiplier = multiplierForStreak(game.streak);
  const filledPips = multiplier >= 3 ? STREAK_STEP : game.streak % STREAK_STEP;
  const word = barWord(t);
  const Word = word[0]!.toUpperCase() + word.slice(1);
  const isLastUntimed = untimed && game.barsSolved + game.barsSkipped >= config.untimedBars;

  const passage: Passage = useMemo(() => ({ clef: 'treble', key: C_MAJOR, time, bars: [{ events }] }), [time, events]);
  const marks = useMemo(() => {
    const out: Record<string, 'correct' | 'wrong' | 'near' | 'highlight'> = {};
    if (solved) {
      if (solved.problems.length === 0) out['0'] = 'correct';
      else for (const p of solved.problems) out[`0:${p.eventIndex}`] = 'near';
    } else if (game.feedback) {
      out['0'] = 'wrong';
    }
    return out;
  }, [solved, game.feedback]);

  const tiles = challenge.tiles;
  const notes = tiles.filter((x) => x.kind === 'note');
  const rests = tiles.filter((x) => x.kind === 'rest');
  const indexOf = (id: string) => tiles.findIndex((x) => x.id === id);
  const full = game.added.length >= MAX_ADDED;
  const dev = process.env.NEXT_PUBLIC_ENABLE_DEV_ROUTES === '1';

  const renderTile = (tile: (typeof tiles)[number]) => {
    const name = tileName(tile, t);
    const n = indexOf(tile.id) + 1;
    return (
      <button
        key={tile.id}
        ref={n === 1 ? firstTileRef : undefined}
        type="button"
        className="bb-tile"
        data-rest={tile.kind === 'rest' ? 'true' : undefined}
        data-tile={tile.id}
        disabled={frozen || !building || full}
        aria-label={name}
        onClick={() => addTile(tile.id)}
      >
        {/* The shortcut number is drawn by CSS, so the visible text is exactly the aria-label (WCAG 2.5.3). */}
        {n <= 9 ? <span className="bb-num" aria-hidden="true" data-n={n} /> : null}
        <TileGlyph tile={tile} terminology={t} />
        <span className="bb-tile-name" aria-hidden="true">
          {name}
        </span>
      </button>
    );
  };

  const wrong = game.feedback;
  return (
    <div className="flex flex-col gap-2.5 p-3 sm:p-5">
      <h1 className="sr-only">Bar Builder</h1>
      <p role="status" aria-live="polite" aria-atomic="true" className="sr-only" data-testid="bb-announce">
        <span key={announcement.key}>{announcement.text}</span>
      </p>

      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="m-0 text-xs font-bold uppercase tracking-widest text-muted">Score</p>
          <p className="bb-score m-0" data-testid="bb-score">
            {game.score}
          </p>
        </div>
        <div className="flex flex-wrap items-stretch justify-end gap-1.5 text-right">
          <div className="bb-stat" aria-label={`Score multiplier ${multiplier}`}>
            <p className="m-0 text-xs font-bold uppercase tracking-widest text-muted">Streak</p>
            <p className="m-0 text-lg font-black tabular-nums" data-testid="bb-multiplier">
              x{multiplier}
            </p>
            <div aria-hidden="true" className="mt-0.5 flex justify-end gap-0.5">
              {Array.from({ length: STREAK_STEP }, (_, i) => (
                <span key={i} className={`bb-pip${i < filledPips ? ' bb-pip--on' : ''}`} />
              ))}
            </div>
          </div>
          <div className="bb-stat">
            <p className="m-0 text-xs font-bold uppercase tracking-widest text-muted">Level</p>
            <p className="m-0 text-lg font-black tabular-nums" data-testid="bb-level">
              {game.level}
            </p>
          </div>
          {untimed ? (
            <div className="bb-stat">
              <p className="m-0 text-xs font-bold uppercase tracking-widest text-muted">{Word}</p>
              <p className="m-0 text-lg font-black tabular-nums" data-testid="bb-progress">
                {Math.min(game.barNumber, config.untimedBars)}/{config.untimedBars}
              </p>
            </div>
          ) : (
            <div className="bb-stat">
              <p className="m-0 text-xs font-bold uppercase tracking-widest text-muted">Time</p>
              <p className="m-0 text-lg font-black tabular-nums" data-testid="bb-time">
                {formatClock(wholeSecs(game) ?? 0)}
              </p>
            </div>
          )}
        </div>
      </div>

      {untimed ? null : (
        <div ref={barRef} className="bb-bar" aria-hidden="true" data-testid="bb-bar">
          <div ref={fillRef} className="bb-bar-fill" />
        </div>
      )}

      {run === 'paused' ? (
        <div className="bb-overlay" role="group" aria-label="Paused">
          <p className="m-0 text-3xl font-black uppercase tracking-widest">Paused</p>
          <Button size="lg" onClick={resume} autoFocus>
            Resume
          </Button>
        </div>
      ) : run === 'countdown' ? (
        <div className="bb-overlay" aria-hidden="true" data-testid="bb-countdown">
          <p className="bb-count-down m-0" key={count}>
            {count}
          </p>
        </div>
      ) : (
        <>
          <div>
            <h2 className="m-0 text-lg font-black leading-snug" data-testid="bb-prompt">
              Fill the {word}: it must add up
            </h2>
            <p className="m-0 mt-0.5 text-sm font-semibold text-fg-secondary" data-testid="bb-time-text">
              {timeText(time, t)}
            </p>
          </div>

          <div className="bb-exhibit" data-testid="bb-exhibit" data-state={wrong ? 'wrong' : solved ? 'full' : undefined}>
            <Stave
              passage={passage}
              mode="read"
              size="md"
              marks={marks}
              terminology={t}
              show={{ finalBarline: false }}
              ariaLabel={`${Word} ${game.barNumber}, ${timeText(time, t)}. It reads: ${contentsText(events, t)}.`}
              reducedMotion={settings.reducedMotion}
            />
          </div>

          <ol className="sr-only" aria-label={`Notes and rests in the ${word}`} data-testid="bb-contents">
            {events.map((e, i) => (
              <li key={i}>{tileName({ kind: e.kind, duration: e.duration }, t)}</li>
            ))}
          </ol>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="bb-count m-0" data-state={fill} data-testid="bb-count">
              <span aria-hidden="true">{fill === 'full' ? '✓' : fill === 'long' ? '✗' : '…'}</span>
              <span>{countText(soFar, time, t)}</span>
              <span className="sr-only">{fill === 'full' ? ', full' : fill === 'long' ? ', too long' : ', not full yet'}</span>
            </p>
            <p className="m-0 text-xs font-bold uppercase tracking-widest text-muted">Added {game.added.length}</p>
          </div>

          <div className="bb-panel" data-testid="bb-panel">
            {solved ? (
              <div className="bb-note" data-kind="solved" data-testid="bb-solved">
                <p className="m-0 text-base font-black text-success">
                  <span aria-hidden="true">✓ </span>
                  {Word} complete <span className="tabular-nums" data-testid="bb-points">+{solved.points}</span>
                </p>
                <p className="m-0 mt-0.5 text-sm font-bold">
                  {Word} {solved.base}
                  {solved.firstTry > 0 ? `, first try ${solved.firstTry}` : ''}
                  {solved.tidy > 0 ? `, tidy ${solved.tidy}` : ''}
                  {solved.multiplier > 1 ? `, times ${solved.multiplier}` : ''}
                </p>
                {solved.problems.length > 0 ? (
                  <p className="m-0 mt-0.5 text-sm font-bold" data-testid="bb-tip">
                    Tidy tip: {solved.problems[0]!.message}
                  </p>
                ) : (
                  <p className="m-0 mt-0.5 text-sm font-bold text-success" data-testid="bb-tidy">
                    Tidy!
                  </p>
                )}
                <div className="mt-1.5">
                  <Button size="md" onClick={goNext} autoFocus>
                    {isLastUntimed ? 'See results' : `Next ${word}`}
                  </Button>
                </div>
              </div>
            ) : wrong ? (
              <div className="bb-note" data-kind="wrong" data-testid="bb-wrong">
                <p className="m-0 text-base font-black text-danger">
                  <span aria-hidden="true">✗ </span>
                  Not quite
                </p>
                <p className="m-0 mt-0.5 text-base font-bold" data-testid="bb-feedback">
                  {feedbackText(wrong.kind, wrong.difference, time, t)}
                </p>
                <p className="m-0 text-sm font-semibold text-fg-secondary">{adviceText(wrong.kind, wrong.difference, time, t)}</p>
              </div>
            ) : toast ? (
              <p className="bb-toast m-0" aria-hidden="true" data-testid="bb-toast">
                <span key={toast.key}>{toast.text}</span>
              </p>
            ) : (
              <p className="m-0 text-sm font-semibold text-fg-secondary">
                Tap notes and rests to fill the {word}, then Check. Keys 1 to {Math.min(9, tiles.length)} add tiles, Backspace undoes, Enter checks.
              </p>
            )}
          </div>

          <div
            role="group"
            aria-label="Notes and rests to add"
            className="flex flex-col gap-1.5"
            data-testid="bb-tiles"
            {...(dev ? { 'data-test-solution': JSON.stringify(challenge.solution) } : {})}
          >
            <div className="bb-tiles">{notes.map(renderTile)}</div>
            {rests.length > 0 ? <div className="bb-tiles">{rests.map(renderTile)}</div> : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="md" onClick={doUndo} disabled={frozen || !building || game.added.length === 0}>
              Undo
            </Button>
            <Button variant="secondary" size="md" onClick={doClear} disabled={frozen || !building || game.added.length === 0}>
              Clear
            </Button>
            <Button size="md" className="flex-1" onClick={doCheck} disabled={frozen || !building || game.added.length === 0} data-testid="bb-check">
              Check {word}
            </Button>
          </div>
        </>
      )}

      <div className="flex items-center justify-between gap-2">
        <Button variant="secondary" size="md" onClick={pause} disabled={run === 'paused'}>
          Pause
        </Button>
        <Button variant="ghost" size="md" onClick={doSkip} disabled={frozen || !building}>
          Skip {word}
        </Button>
        <Button variant="ghost" size="md" onClick={onExit}>
          Exit
        </Button>
      </div>
    </div>
  );
}

/** The bar as it stands, for the screen reader: its contents then how full it is. */
function barSpeech(g: GameState, t: Terminology): string {
  const events = barOf(g.challenge, g.added).events;
  return `The ${barWord(t)} reads: ${contentsText(events, t)}. ${countText(lengthOf(events), g.challenge.time, t)}.`;
}
