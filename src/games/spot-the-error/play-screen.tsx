'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getAudioEngine } from '@/audio';
import { Stave, type StaveMark } from '@/components/stave';
import { Button } from '@/components/ui';
import { pitch } from '@/engine/pitch';
import { createRng } from '@/engine/rng';
import type { Terminology } from '@/engine/types';
import type { LearnerSettings } from '@/lesson/contracts';
import {
  createGame,
  giveUp,
  isHit,
  multiplierForStreak,
  next,
  STREAK_STEP,
  tap,
  tick,
  type GameEvent,
  type GameResult,
  type GameState,
  type SpotConfig,
  type Step,
  type Tap,
} from './engine';
import { KeySignatureTarget } from './key-signature-target';
import { barWord, captionOf, explainText, signatureWords, whereText } from './text';

export interface PlayScreenProps {
  settings: LearnerSettings;
  config: SpotConfig;
  seed: number;
  onFinished: (result: GameResult) => void;
  onExit: () => void;
}

/** Longest frame time passed to the engine, so a stalled frame cannot skip a whole passage. */
const MAX_FRAME_MS = 100;

type RunState = 'running' | 'paused' | 'countdown';

const wholeSecs = (g: GameState) => (g.leftMs === null ? null : Math.ceil(g.leftMs / 1000));

function formatClock(secs: number): string {
  return `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
}

/** What is said when a passage starts. */
function passageSpeech(g: GameState, t: Terminology): string {
  return `Passage ${g.number} of ${g.config.passages}. ${captionOf(g.item, t)}. One mistake: find it.`;
}

/** Index of an event among all the stave's event buttons, in reading order. */
function flatIndex(g: GameState, bar: number, event: number): number {
  return g.item.passage.bars.slice(0, bar).reduce((n, b) => n + b.events.length, 0) + event;
}

export function PlayScreen({ settings, config, seed, onFinished, onExit }: PlayScreenProps) {
  const t = settings.terminology;
  const untimed = config.untimed;

  const [initial] = useState(() => createGame(config, createRng(seed)));
  const gameRef = useRef<GameState>(initial);
  const [game, setGame] = useState<GameState>(initial);
  const [run, setRun] = useState<RunState>('running');
  const [count, setCount] = useState(3);
  const [announcement, setAnnouncement] = useState<{ text: string; key: number }>(() => ({ text: passageSpeech(initial, t), key: 0 }));

  const latest = useRef({ settings, onFinished });
  useEffect(() => {
    latest.current = { settings, onFinished };
  });
  const keyCounter = useRef(0);
  const finishedRef = useRef(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const exhibitRef = useRef<HTMLDivElement>(null);

  const playSound = useCallback((sound: 'correct' | 'wrong' | 'complete') => {
    if (!latest.current.settings.soundOn) return;
    try {
      getAudioEngine().playUi(sound);
    } catch {
      // Sound is best effort.
    }
  }, []);

  const writeBar = useCallback(() => {
    const g = gameRef.current;
    const fill = fillRef.current;
    const holder = barRef.current;
    if (!fill || !holder || g.leftMs === null || g.totalMs === null) return;
    const fraction = Math.max(0, Math.min(1, g.leftMs / g.totalMs));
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
      const describe = (ev: GameEvent) => {
        switch (ev.type) {
          case 'found':
            playSound('correct');
            said.push(`Spotted it. ${ev.points} points${ev.multiplier > 1 ? `, times ${ev.multiplier}` : ''}. ${explainText(g.item, t)}`);
            break;
          case 'wrong':
            playSound('wrong');
            said.push(ev.triesLeft > 0 ? 'Not that one. One more try.' : 'Not that one.');
            break;
          case 'missed':
            said.push(`The mistake was in ${whereText(g.item.target, t)}. ${explainText(g.item, t)}`);
            break;
          case 'timeout':
            playSound('wrong');
            said.push(`Time is up. The mistake was in ${whereText(g.item.target, t)}. ${explainText(g.item, t)}`);
            break;
          case 'levelUp':
            said.push(`Level up. Now level ${ev.level}.`);
            break;
          case 'passage':
            said.push(passageSpeech(g, t));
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
    [playSound, t, writeBar],
  );

  const act = useCallback(
    (fn: (s: GameState) => Step) => {
      const prev = gameRef.current;
      commit(prev, fn(prev));
    },
    [commit],
  );
  const doTap = useCallback((at: Tap) => act((s) => tap(s, at)), [act]);
  const goNext = useCallback(() => act(next), [act]);
  const doGiveUp = useCallback(() => act(giveUp), [act]);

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
  }, [game.number, run, writeBar]);

  // A new passage takes the place of one that had focus (the Next button): keep keyboard users on the music.
  useEffect(() => {
    if (game.number === 1) return;
    const active = document.activeElement;
    if (!active || active === document.body) rootRef.current?.querySelector<HTMLElement>('.mtn-stave__event-button')?.focus({ preventScroll: true });
  }, [game.number]);

  // --- pause, resume with a countdown, hidden tab ---------------------------------------------------
  const pause = useCallback(() => setRun((r) => (r === 'running' || r === 'countdown' ? 'paused' : r)), []);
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

  // Enter moves on from an explanation when focus is not on a button.
  useEffect(() => {
    if (run !== 'running') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.key !== 'Enter') return;
      const target = e.target as HTMLElement | null;
      if (target && typeof target.closest === 'function' && target.closest('button, input, textarea, select')) return;
      if (gameRef.current.phase === 'reveal') {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [run, goNext]);

  // --- render --------------------------------------------------------------------------------------
  const { item } = game;
  const asking = game.phase === 'asking';
  const frozen = run !== 'running';
  const word = barWord(t);
  const multiplier = multiplierForStreak(game.streak);
  const filledPips = multiplier >= 3 ? STREAK_STEP : game.streak % STREAK_STEP;
  const target = item.target;
  const lastPassage = game.number >= config.passages;
  const dev = process.env.NEXT_PUBLIC_ENABLE_DEV_ROUTES === '1';

  const marks = useMemo(() => {
    const out: Record<string, StaveMark> = {};
    const keyFor = (bar: number, event: number) => (target.type === 'bar' ? String(bar) : `${bar}:${event}`);
    for (const w of game.wrongTaps) if (w.type === 'event') out[keyFor(w.bar, w.event)] = 'wrong';
    if (game.phase === 'reveal' && target.type !== 'key-signature') {
      const k = target.type === 'bar' ? String(target.bar) : `${target.bar}:${target.event}`;
      out[k] = game.outcome === 'found' ? 'correct' : 'highlight';
    }
    return out;
  }, [game.wrongTaps, game.phase, game.outcome, target]);

  const keySigMark: 'wrong' | 'correct' | undefined =
    game.phase === 'reveal' && target.type === 'key-signature' ? 'correct' : game.wrongTaps.some((w) => w.type === 'key-signature') ? 'wrong' : undefined;

  const state = game.phase === 'reveal' ? (game.outcome === 'found' ? 'found' : 'missed') : game.wrongTaps.length > 0 ? 'wrong' : undefined;
  const tries = 2 - game.wrongTaps.length;
  const caption = captionOf(item, t);
  const hasKeySig = item.claim.type !== 'rhythm';

  // The tap the tests use (dev routes only): the mistake, and one place that is not.
  const answerIndex = target.type === 'key-signature' ? 'keysig' : flatIndex(game, target.bar, target.type === 'bar' ? 0 : target.event);
  const wrongIndex = (() => {
    for (let bar = 0; bar < item.passage.bars.length; bar += 1) {
      const events = item.passage.bars[bar]!.events;
      for (let event = 0; event < events.length; event += 1) if (!isHit(item, { type: 'event', bar, event })) return flatIndex(game, bar, event);
    }
    return 'keysig';
  })();

  return (
    <div ref={rootRef} className="flex flex-col gap-2.5 p-3 sm:p-5">
      <h1 className="sr-only">Spot the Error</h1>
      <p role="status" aria-live="polite" aria-atomic="true" className="sr-only" data-testid="se-announce">
        <span key={announcement.key}>{announcement.text}</span>
      </p>

      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="m-0 text-xs font-bold uppercase tracking-widest text-muted">Score</p>
          <p className="se-score m-0" data-testid="se-score">
            {game.score}
          </p>
        </div>
        <div className="flex flex-wrap items-stretch justify-end gap-1.5 text-right">
          <div className="se-stat" aria-label={`Score multiplier ${multiplier}`}>
            <p className="m-0 text-xs font-bold uppercase tracking-widest text-muted">Streak</p>
            <p className="m-0 text-lg font-black tabular-nums" data-testid="se-multiplier">
              x{multiplier}
            </p>
            <div aria-hidden="true" className="mt-0.5 flex justify-end gap-0.5">
              {Array.from({ length: STREAK_STEP }, (_, i) => (
                <span key={i} className={`se-pip${i < filledPips ? ' se-pip--on' : ''}`} />
              ))}
            </div>
          </div>
          <div className="se-stat">
            <p className="m-0 text-xs font-bold uppercase tracking-widest text-muted">Level</p>
            <p className="m-0 text-lg font-black tabular-nums" data-testid="se-level">
              {game.level}
            </p>
          </div>
          <div className="se-stat">
            <p className="m-0 text-xs font-bold uppercase tracking-widest text-muted">{untimed ? 'Passage' : 'Time'}</p>
            <p className="m-0 text-lg font-black tabular-nums" data-testid={untimed ? 'se-progress' : 'se-time'}>
              {untimed ? `${game.number}/${config.passages}` : formatClock(wholeSecs(game) ?? 0)}
            </p>
          </div>
        </div>
      </div>

      {untimed ? null : (
        <div ref={barRef} className="se-bar" aria-hidden="true" data-testid="se-bar">
          <div ref={fillRef} className="se-bar-fill" />
        </div>
      )}

      {run === 'paused' ? (
        <div className="se-overlay" role="group" aria-label="Paused">
          <p className="m-0 text-3xl font-black uppercase tracking-widest">Paused</p>
          <Button size="lg" onClick={resume} autoFocus>
            Resume
          </Button>
        </div>
      ) : run === 'countdown' ? (
        <div className="se-overlay" aria-hidden="true" data-testid="se-countdown">
          <p className="se-count-down m-0" key={count}>
            {count}
          </p>
        </div>
      ) : (
        <>
          <div>
            <h2 className="m-0 text-lg font-black leading-snug" data-testid="se-prompt">
              {untimed ? `Passage ${game.number} of ${config.passages}: ` : ''}Find the one mistake
            </h2>
            <p className="m-0 mt-0.5 text-sm font-semibold text-fg-secondary" data-testid="se-caption">
              {caption}
            </p>
          </div>

          <div
            ref={exhibitRef}
            className="se-exhibit"
            data-testid="se-exhibit"
            data-state={state}
            {...(dev ? { 'data-test-answer': String(answerIndex), 'data-test-wrong': String(wrongIndex), 'data-test-kind': item.kind } : {})}
          >
            <Stave
              passage={item.passage}
              mode="read"
              size="md"
              marks={marks}
              terminology={t}
              show={{ finalBarline: false }}
              ariaLabel={`${caption}. Find the one mistake. Move along the notes with the arrow keys and press Enter on the one you think is wrong.`}
              onEventTap={asking && !frozen ? (bar, event) => doTap({ type: 'event', bar, event }) : undefined}
              reducedMotion={settings.reducedMotion}
            />
            {hasKeySig ? (
              <KeySignatureTarget
                holder={exhibitRef}
                label={`Key signature: ${signatureWords(pitch.keySignature(item.passage.key))}`}
                mark={keySigMark}
                disabled={!asking || frozen}
                onTap={() => doTap({ type: 'key-signature' })}
              />
            ) : null}
          </div>

          <div className="se-panel" data-testid="se-panel">
            {game.phase === 'reveal' ? (
              <div className="se-note" data-kind={game.outcome === 'found' ? 'found' : 'missed'} data-testid="se-result">
                <p className={`m-0 text-base font-black ${game.outcome === 'found' ? 'text-success' : ''}`}>
                  <span aria-hidden="true">{game.outcome === 'found' ? '✓ ' : ''}</span>
                  {game.outcome === 'found' ? (
                    <>
                      Spotted it <span className="tabular-nums" data-testid="se-points">+{game.points}</span>
                    </>
                  ) : (
                    <>
                      {game.outcome === 'timeout' ? 'Time is up. ' : ''}The mistake was in {whereText(target, t)}
                    </>
                  )}
                </p>
                <p className="m-0 mt-0.5 text-sm font-bold" data-testid="se-explain">
                  {explainText(item, t)}
                </p>
                <div className="mt-1.5">
                  <Button size="md" onClick={goNext} autoFocus data-testid="se-next">
                    {lastPassage ? 'See results' : `Next passage`}
                  </Button>
                </div>
              </div>
            ) : game.wrongTaps.length > 0 ? (
              <div className="se-note" data-kind="wrong" data-testid="se-wrong">
                <p className="m-0 text-base font-black text-danger">
                  <span aria-hidden="true">✗ </span>
                  Not that one
                </p>
                <p className="m-0 mt-0.5 text-sm font-bold">{tries === 1 ? 'One more try. Look again.' : 'Look again.'}</p>
              </div>
            ) : (
              <p className="m-0 text-sm font-semibold text-fg-secondary">
                Tap the {word}, {hasKeySig ? 'note or key signature' : 'note or rest'} you think is wrong. You can have {tries} {tries === 1 ? 'try' : 'tries'}. With a keyboard, use the arrow keys and Enter.
              </p>
            )}
          </div>
        </>
      )}

      <div className="flex items-center justify-between gap-2">
        <Button variant="secondary" size="md" onClick={pause} disabled={run === 'paused'}>
          Pause
        </Button>
        <Button variant="ghost" size="md" onClick={doGiveUp} disabled={frozen || !asking}>
          Show me
        </Button>
        <Button variant="ghost" size="md" onClick={onExit}>
          Exit
        </Button>
      </div>
    </div>
  );
}

