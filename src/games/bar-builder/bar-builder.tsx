'use client';

import { useCallback, useMemo, useState } from 'react';
import { getAudioEngine } from '@/audio';
import type { LearnerSettings } from '@/lesson/contracts';
import './bar-builder.css';
import { resolveConfig, type BarBuilderConfig, type GameResult } from './engine';
import type { FamilyId } from './families';
import { PlayScreen } from './play-screen';
import { ResultsScreen } from './results-screen';
import { StartScreen } from './start-screen';

export interface BarBuilderProps {
  settings: LearnerSettings;
  /** Partial; anything missing takes the engine default. */
  config?: Partial<BarBuilderConfig>;
  /** Previous best scores by variant (see `variantOf`). */
  bests?: Record<string, number>;
  /** `variant` says which best the score belongs to. */
  onFinish: (result: GameResult, variant: string) => void;
  onExit: () => void;
  /** Fixes the bar sequence (tests, replays). Default: from the clock at each start. */
  seed?: number;
}

/** The key under which a score is kept: the family of time signatures, and timed or untimed. */
export function variantOf(family: FamilyId, untimed: boolean): string {
  return `${family}:${untimed ? 'untimed' : 'timed'}`;
}

type Screen =
  | { name: 'start' }
  | { name: 'play'; run: number; family: FamilyId; seed: number }
  | { name: 'results'; result: GameResult; variant: string; previousBest: number | undefined };

/** Runs an audio call without letting a failure reach the UI. */
function safely(fn: () => unknown) {
  try {
    void Promise.resolve(fn()).catch(() => {});
  } catch {
    // Audio is best effort.
  }
}

export function BarBuilder({ settings, config, bests, onFinish, onExit, seed }: BarBuilderProps) {
  const base = useMemo(() => resolveConfig(config), [config]);
  const untimed = settings.untimed || base.untimed;
  const [screen, setScreen] = useState<Screen>({ name: 'start' });
  const [family, setFamily] = useState<FamilyId>(base.family);
  const [runs, setRuns] = useState(0);

  const begin = useCallback(
    (chosen: FamilyId) => {
      // The Start press is the user gesture that lets audio play.
      if (settings.soundOn) {
        const engine = getAudioEngine();
        safely(() => engine.unlock());
        safely(() => engine.load());
      }
      setFamily(chosen);
      setRuns((n) => n + 1);
      setScreen({ name: 'play', run: runs + 1, family: chosen, seed: seed ?? Date.now() + runs });
    },
    [runs, seed, settings.soundOn],
  );

  const handleFinished = useCallback(
    (result: GameResult) => {
      const variant = variantOf(family, result.untimed);
      // The best before this round: the caller may update `bests` as soon as `onFinish` runs.
      setScreen({ name: 'results', result, variant, previousBest: bests?.[variant] });
      onFinish(result, variant);
    },
    [onFinish, bests, family],
  );

  const playConfig = useMemo(
    () => (screen.name === 'play' ? resolveConfig({ ...base, family: screen.family, untimed }) : base),
    [screen, base, untimed],
  );

  return (
    <section className="bb-root" aria-label="Bar Builder" data-reduced={settings.reducedMotion ? 'true' : undefined}>
      {screen.name === 'start' ? (
        <StartScreen
          untimed={untimed}
          untimedBars={base.untimedBars}
          roundSeconds={base.roundSeconds}
          initialFamily={family}
          bestFor={(f) => bests?.[variantOf(f, untimed)]}
          onStart={begin}
          onExit={onExit}
        />
      ) : null}
      {screen.name === 'play' ? (
        <PlayScreen key={screen.run} settings={settings} config={playConfig} seed={screen.seed} onFinished={handleFinished} onExit={onExit} />
      ) : null}
      {screen.name === 'results' ? <ResultsScreen result={screen.result} bestScore={screen.previousBest} onPlayAgain={() => begin(family)} onExit={onExit} /> : null}
    </section>
  );
}
