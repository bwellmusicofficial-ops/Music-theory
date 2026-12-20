'use client';

import { useCallback, useMemo, useState } from 'react';
import { getAudioEngine } from '@/audio';
import type { LearnerSettings } from '@/lesson/contracts';
import './spot-the-error.css';
import type { DeckId } from './decks';
import { resolveConfig, type GameResult, type SpotConfig } from './engine';
import { PlayScreen } from './play-screen';
import { ResultsScreen } from './results-screen';
import { StartScreen } from './start-screen';

export interface SpotTheErrorProps {
  settings: LearnerSettings;
  /** Partial; anything missing takes the engine default. */
  config?: Partial<SpotConfig>;
  /** Previous best scores by variant (see `variantOf`). */
  bests?: Record<string, number>;
  /** `variant` says which best the score belongs to. */
  onFinish: (result: GameResult, variant: string) => void;
  onExit: () => void;
  /** Fixes the passages (tests, replays). Default: from the clock at each start. */
  seed?: number;
}

/** The key under which a score is kept: the deck, and timed or untimed. */
export function variantOf(deck: DeckId, untimed: boolean): string {
  return `${deck}:${untimed ? 'untimed' : 'timed'}`;
}

type Screen =
  | { name: 'start' }
  | { name: 'play'; run: number; deck: DeckId; seed: number }
  | { name: 'results'; result: GameResult; variant: string; previousBest: number | undefined };

/** Runs an audio call without letting a failure reach the UI. */
function safely(fn: () => unknown) {
  try {
    void Promise.resolve(fn()).catch(() => {});
  } catch {
    // Audio is best effort.
  }
}

export function SpotTheError({ settings, config, bests, onFinish, onExit, seed }: SpotTheErrorProps) {
  const base = useMemo(() => resolveConfig(config), [config]);
  const untimed = settings.untimed || base.untimed;
  const [screen, setScreen] = useState<Screen>({ name: 'start' });
  const [deck, setDeck] = useState<DeckId>(base.deck);
  const [runs, setRuns] = useState(0);

  const begin = useCallback(
    (chosen: DeckId) => {
      // The Start press is the user gesture that lets audio play.
      if (settings.soundOn) {
        const engine = getAudioEngine();
        safely(() => engine.unlock());
        safely(() => engine.load());
      }
      setDeck(chosen);
      setRuns((n) => n + 1);
      setScreen({ name: 'play', run: runs + 1, deck: chosen, seed: seed ?? Date.now() + runs });
    },
    [runs, seed, settings.soundOn],
  );

  const handleFinished = useCallback(
    (result: GameResult) => {
      const variant = variantOf(deck, result.untimed);
      // The best before this round: the caller may update `bests` as soon as `onFinish` runs.
      setScreen({ name: 'results', result, variant, previousBest: bests?.[variant] });
      onFinish(result, variant);
    },
    [onFinish, bests, deck],
  );

  const playConfig = useMemo(() => (screen.name === 'play' ? resolveConfig({ ...base, deck: screen.deck, untimed }) : base), [screen, base, untimed]);

  return (
    <section className="se-root" aria-label="Spot the Error" data-reduced={settings.reducedMotion ? 'true' : undefined}>
      {screen.name === 'start' ? (
        <StartScreen untimed={untimed} passages={base.passages} initialDeck={deck} bestFor={(d) => bests?.[variantOf(d, untimed)]} onStart={begin} onExit={onExit} />
      ) : null}
      {screen.name === 'play' ? <PlayScreen key={screen.run} settings={settings} config={playConfig} seed={screen.seed} onFinished={handleFinished} onExit={onExit} /> : null}
      {screen.name === 'results' ? <ResultsScreen result={screen.result} bestScore={screen.previousBest} onPlayAgain={() => begin(deck)} onExit={onExit} /> : null}
    </section>
  );
}
