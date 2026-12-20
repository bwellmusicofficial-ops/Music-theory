'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { QuestionStage } from '@/lesson/player/question-stage';
import { LessonContextProvider } from '@/lesson/player/context';
import '@/lesson/setup';
import type { AttemptEvent, LearnerSettings, MarkResult, QuestionTypeRegistry } from '../lesson/contracts';
import type { GlossaryEntry, Lesson } from '../lesson/schema';
import { placementAnswer, type PlacementOutcome, type PlacementQuestion, type PlacementStep } from '../mastery/placement';
import { Button } from '@/components/ui';
import { engineStart } from './clock';
import { ensureTypes, stepLoading } from './modules';
import { PlacementShell } from './shell';
import { writeSaved, type PlacementSetup } from './storage';

export interface TestScreenProps {
  setup: PlacementSetup;
  initialAnswers: AttemptEvent[];
  lessons: readonly Lesson[];
  glossary: readonly GlossaryEntry[];
  settings: LearnerSettings;
  onDone: (outcome: PlacementOutcome) => void;
  /** The saved answers no longer match what this test would ask (the lessons changed). */
  onStale: () => void;
  onExit: () => void;
  /** Test harness only: answers for the learner (true is right) without showing the question. */
  simulate?: (q: PlacementQuestion) => boolean;
  /** Harness: stop simulating once this many answers are given, and show the real question. */
  simulateUntil?: number;
}

interface Computed {
  key: string;
  step: PlacementStep | null;
  types: QuestionTypeRegistry;
  failed: boolean;
}

interface Pending {
  correct: boolean;
  msTaken: number;
  at: number;
}

/**
 * The test: one question at a time through the lesson player's question stage, with no marking shown (a neutral
 * "Next"). The saved state is the setup and the answers; every answer is saved as it is accepted, so a reload
 * asks the same next question. The engine decides everything else (`placementStep`).
 */
export function TestScreen({ setup, initialAnswers, lessons, glossary, settings, onDone, onStale, onExit, simulate, simulateUntil }: TestScreenProps) {
  const [answers, setAnswers] = useState<AttemptEvent[]>(initialAnswers);
  const [finishNow, setFinishNow] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [computed, setComputed] = useState<Computed | null>(null);
  const shownAt = useRef(0);
  const doneSent = useRef(false);

  const key = `${answers.length}|${finishNow}`;
  useEffect(() => {
    let cancelled = false;
    const now = Date.now();
    const input = {
      lessons,
      terminology: setup.terminology,
      seed: setup.seed,
      startHint: setup.hint,
      startedAt: engineStart(setup.startedAt, answers, now),
      completedLessonIds: new Set(setup.completed),
    };
    void stepLoading(input, answers, now, finishNow)
      .then(async (step) => {
        const types = step.status === 'ask' ? await ensureTypes([step.question.type]) : {};
        if (!cancelled) setComputed({ key, step, types, failed: false });
      })
      .catch((e) => {
        console.warn('Placement: could not compute the next step', e);
        if (e instanceof Error && /does not match/.test(e.message)) {
          if (!cancelled) onStale();
          return;
        }
        if (!cancelled) setComputed({ key, step: null, types: {}, failed: true });
      });
    return () => {
      cancelled = true;
    };
    // `key` stands for answers and finishNow; the rest is fixed for a test.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, lessons, setup]);

  const current = computed && computed.key === key ? computed : null;
  const step = current?.step ?? null;

  useEffect(() => {
    if (step?.status === 'done' && !doneSent.current) {
      doneSent.current = true;
      onDone(step.outcome);
    }
  }, [step, onDone]);

  const asked = step?.status === 'ask' ? step.question : null;
  useEffect(() => {
    if (asked) shownAt.current = Date.now();
  }, [asked]);

  const accept = useCallback(
    (reply: Pending, then?: () => void) => {
      if (!asked) return;
      const next = [...answers, placementAnswer(asked, reply)];
      writeSaved({ version: 1, setup, answers: next });
      setAnswers(next);
      setPending(null);
      then?.();
    },
    [asked, answers, setup],
  );

  // The harness learner answers by itself.
  useEffect(() => {
    if (!simulate || !asked || (simulateUntil !== undefined && answers.length >= simulateUntil)) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) accept({ correct: simulate(asked), msTaken: 8000, at: Date.now() });
    });
    return () => {
      cancelled = true;
    };
  }, [simulate, simulateUntil, asked, answers.length, accept]);

  const onResult = useCallback((r: MarkResult) => setPending({ correct: r.correct, msTaken: Date.now() - shownAt.current, at: Date.now() }), []);
  const placeNow = useCallback(() => {
    if (pending && asked) accept(pending, () => setFinishNow(true));
    else setFinishNow(true);
  }, [pending, asked, accept]);

  const run = useMemo(
    () => ({ phase: pending ? ('feedback' as const) : ('answering' as const), attempt: 1 as const, startedAt: 0, result: null, outcome: null }),
    [pending],
  );

  const max = step?.status === 'ask' ? step.progress.maxQuestions : 45;
  const n = answers.length + 1;
  const label = asked ? `Question ${n}` : 'Getting ready';
  const devAttrs =
    process.env.NEXT_PUBLIC_ENABLE_DEV_ROUTES === '1' && asked ? { 'data-test-lesson': asked.lessonId, 'data-test-skill': asked.skill } : {};

  let body: React.ReactNode;
  if (current?.failed) {
    body = (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center" role="alert">
        <p>The next question could not load. Check your connection and try again.</p>
        <Button onClick={() => window.location.reload()}>Try again</Button>
      </div>
    );
  } else if (asked && current) {
    body = (
      <div className="flex flex-1 flex-col" {...devAttrs}>
        <QuestionStage
          key={`${answers.length}`}
          mode="practice"
          item={asked.question}
          run={run}
          eyebrow="Find your level"
          settings={settings}
          glossary={glossary}
          questionTypes={current.types}
          onResult={onResult}
          onSkip={() => accept({ correct: false, msTaken: Date.now() - shownAt.current, at: Date.now() })}
          onContinue={() => pending && accept(pending)}
          continueLabel="Next"
          hideCheckWhenLocked
        />
      </div>
    );
  } else {
    body = (
      <p role="status" className="py-10 text-center text-fg-secondary">
        {finishNow || step?.status === 'done' ? 'Working out your level' : 'Loading the next question'}
      </p>
    );
  }

  return (
    <LessonContextProvider settings={settings} glossary={glossary}>
      <PlacementShell
        progress={Math.min(1, answers.length / max)}
        label={label}
        labelSpoken={asked ? `Question ${n}. You can stop at any time.` : 'Getting ready'}
        onExit={onExit}
        onPlaceNow={asked || pending ? placeNow : undefined}
        announce={asked ? `Question ${n}` : ''}
      >
        {body}
      </PlacementShell>
    </LessonContextProvider>
  );
}
