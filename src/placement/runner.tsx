'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui';
import { withAccountSync } from '@/sync';
import { createLocalProgressSink } from '@/lesson/progress';
import type { GlossaryEntry, Lesson } from '../lesson/schema';
import { createMasteryStore, localDayClock, readAttempts, readMocks, readOptions, defaultStorage } from '../mastery/store';
import type { PlacementOutcome, PlacementQuestion } from '../mastery/placement';
import { useMixInputs } from '../mix/use-mix-inputs';
import { savePlacement } from './commit';
import { fetchPlacementData } from './data';
import { Intro, type StartChoice } from './intro';
import { Result } from './result';
import { describeResult } from './result-view';
import { clearSaved, dismissOffer, readSaved, type PlacementSetup, type SavedPlacement } from './storage';
import { TestScreen } from './test-screen';

export interface PlacementRunnerProps {
  /** Test harness only (see `TestScreen`). */
  simulate?: (q: PlacementQuestion, lessons: readonly Lesson[]) => boolean;
  simulateUntil?: number;
}

function Loading({ text }: { text: string }) {
  return (
    <div className="flex flex-1 items-center justify-center text-fg-secondary" role="status">
      {text}
    </div>
  );
}

/** The `/placement` page: intro, test, result. Reads the device after mount; the lessons arrive from one static file. */
export function PlacementRunner(props: PlacementRunnerProps) {
  const inputs = useMixInputs();
  const [data, setData] = useState<{ lessons: Lesson[]; glossary: GlossaryEntry[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let cancelled = false;
    fetchPlacementData().then(
      (d) => !cancelled && setData(d),
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, [retry]);
  if (failed && !data) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center" role="alert">
        <p>The test could not load. Check your connection and try again.</p>
        <Button
          onClick={() => {
            setFailed(false);
            setRetry((n) => n + 1);
          }}
        >
          Try again
        </Button>
      </div>
    );
  }
  if (!inputs.ready || !data) return <Loading text="Loading" />;
  return <Flow {...props} lessons={data.lessons} glossary={data.glossary} inputs={inputs} />;
}

type Screen =
  | { kind: 'intro'; note: string | null }
  | { kind: 'test'; setup: PlacementSetup; answers: SavedPlacement['answers']; id: number }
  | { kind: 'result'; outcome: PlacementOutcome };

function Flow({ lessons, glossary, inputs, simulate, simulateUntil }: PlacementRunnerProps & { lessons: Lesson[]; glossary: GlossaryEntry[]; inputs: ReturnType<typeof useMixInputs> }) {
  const router = useRouter();
  const { settings, completedLessonIds, learner } = inputs;
  const [screen, setScreen] = useState<Screen>(() => {
    const saved = readSaved();
    return saved ? { kind: 'test', setup: saved.setup, answers: saved.answers, id: 0 } : { kind: 'intro', note: null };
  });
  const [saved, setSaved] = useState(false);

  const choose = useCallback(
    (c: StartChoice) => {
      if (c === 'new') {
        dismissOffer();
        const first = lessons.find((l) => l.grade === 'start') ?? lessons[0];
        router.push(first ? `/lessons/${first.id}` : '/learn');
        return;
      }
      const now = Date.now();
      const setup: PlacementSetup = {
        hint: c,
        seed: (now % 2147483647) | 0,
        startedAt: now,
        terminology: settings.terminology,
        completed: [...completedLessonIds].sort(),
      };
      setScreen({ kind: 'test', setup, answers: [], id: now });
    },
    [lessons, router, settings.terminology, completedLessonIds],
  );

  const done = useCallback((outcome: PlacementOutcome) => {
    setScreen({ kind: 'result', outcome });
  }, []);

  // The writes happen once, when the result first shows.
  const resultOutcome = screen.kind === 'result' ? screen.outcome : null;
  useEffect(() => {
    if (!resultOutcome) return;
    let cancelled = false;
    const store = createMasteryStore();
    const storage = defaultStorage();
    void savePlacement(resultOutcome, {
      store,
      sink: withAccountSync(createLocalProgressSink()),
      read: () => ({ attempts: readAttempts(storage), mocks: readMocks(storage), opts: readOptions(storage) }),
      clock: localDayClock,
      now: Date.now(),
    })
      .catch((e) => console.warn('Placement: saving the result failed', e))
      .finally(() => {
        dismissOffer();
        if (!cancelled) setSaved(true);
      });
    return () => {
      cancelled = true;
    };
  }, [resultOutcome]);

  const view = useMemo(() => (resultOutcome ? describeResult(resultOutcome, lessons, settings.terminology) : null), [resultOutcome, lessons, settings.terminology]);

  if (screen.kind === 'intro') {
    return <Intro onChoose={choose} retake={learner.checkpoint.totals.placementAt !== null} note={screen.note} />;
  }
  if (screen.kind === 'test') {
    return (
      <TestScreen
        key={screen.id}
        setup={screen.setup}
        initialAnswers={screen.answers}
        lessons={lessons}
        glossary={glossary}
        settings={settings}
        onDone={done}
        onStale={() => {
          clearSaved();
          setScreen({ kind: 'intro', note: 'The test you had started is out of date because the lessons changed, so it has been cleared. You can start again.' });
        }}
        onExit={() => router.push('/')}
        simulate={simulate ? (q) => simulate(q, lessons) : undefined}
        simulateUntil={simulateUntil}
      />
    );
  }
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-4 pt-6">
      {view ? <Result view={view} saved={saved} /> : null}
    </div>
  );
}
