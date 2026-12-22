'use client';

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { getAudioEngine } from '@/audio';
import { LessonContextProvider } from '@/lesson/player/context';
import { QuestionStage } from '@/lesson/player/question-stage';
import { createLocalProgressSink } from '@/lesson/progress';
import type { GlossaryEntry } from '@/lesson/schema';
import '@/lesson/setup';
import { withAccountSync } from '@/sync';
import type { MarkResult, QuestionTypeRegistry } from '../lesson/contracts';
import type { MixProgress } from '../mastery/hooks';
import { localDayClock } from '../mastery/store';
import type { MixMode, MixPlan } from '../mastery/types';
import { nextLesson, lessonHref, lessonTitle, type LessonMeta } from '../progress-view';
import { EndScreen } from './end-screen';
import { recordFinishedMix } from './finished';
import { MixShell } from './mix-shell';
import { useMixPlan } from './use-mix-plan';
import { createSession, firstUnsettled, progressOf, questionNumber, reduceSession, totalQuestions, type SessionAction, type SessionState } from './session';
import { summarise } from './summary';
import { questionTag } from './tags';
import type { NextTarget } from './today-view';
import type { SessionRecord } from './types';
import type { Lesson } from '../lesson/schema';
import type { MixInputs } from './use-mix-inputs';

export interface PlayLaunch {
  plan: MixPlan;
  record: SessionRecord;
  seed: number;
  /** Local day index the mix was built for. */
  day: number;
}

export interface MixPlayerProps {
  launch: PlayLaunch;
  /** The question types of the plan's questions, loaded before play (`loadPlanQuestionTypes`). */
  questionTypes: QuestionTypeRegistry;
  inputs: MixInputs;
  mix: MixProgress;
  lessons: readonly Lesson[];
  lessonMetas: readonly LessonMeta[];
  glossary: readonly GlossaryEntry[];
  onAnother: (mode: MixMode) => void;
  onExit: () => void;
}

type ActionInput = SessionAction extends infer A ? (A extends { now: number } ? Omit<A, 'now'> : A) : never;

function warn(what: string, e: unknown) {
  if (typeof console !== 'undefined') console.warn(`MixPlayer: ${what} failed`, e);
}

/**
 * Plays one mix. The session reducer (session.ts) holds the practice rules; this component wires it to the
 * question stage the lesson player uses, records every answer through the same progress sink a lesson uses, saves
 * the position after every question so a half-done mix resumes, and shows the end screen.
 */
export function MixPlayer({ launch, questionTypes, inputs, mix, lessons, lessonMetas, glossary, onAnother, onExit }: MixPlayerProps) {
  const { plan, record, seed, day } = launch;
  const { settings, learner } = inputs;
  const [sink] = useState(() => withAccountSync(createLocalProgressSink()));
  const [state, dispatch] = useReducer(
    (s: SessionState, a: SessionAction) => reduceSession(s, a),
    undefined,
    () => createSession(plan.items, Date.now(), record.outcomes, record.finishedAt),
  );
  const send = useCallback((a: ActionInput) => dispatch({ ...a, now: Date.now() } as SessionAction), []);

  // --- every answer is recorded exactly as a practice answer is -------------------------------------
  const written = useRef(0);
  useEffect(() => {
    while (written.current < state.events.length) {
      const event = state.events[written.current++]!;
      sink.recordAttempt(event).catch((e) => warn('recording an attempt', e));
    }
  }, [state.events, sink]);

  // --- the position is saved after every question ----------------------------------------------------
  const { save } = mix;
  const session = useMemo<SessionRecord>(
    () => ({ ...record, outcomes: [...state.outcomes], finishedAt: state.finishedAt }),
    [record, state.outcomes, state.finishedAt],
  );
  useEffect(() => {
    save({ day, seed, position: firstUnsettled(session.outcomes), plan: { ...plan, session } as MixPlan });
  }, [save, day, seed, plan, session]);

  // --- sound ----------------------------------------------------------------------------------------
  const soundOn = settings.soundOn;
  const playUi = useCallback(
    (sound: 'correct' | 'wrong' | 'complete') => {
      if (!soundOn) return;
      try {
        getAudioEngine().playUi(sound);
      } catch {
        // Sound is best effort.
      }
    },
    [soundOn],
  );
  const onResult = useCallback(
    (result: MarkResult) => {
      playUi(result.correct ? 'correct' : 'wrong');
      send({ type: 'ANSWER', result });
    },
    [playUi, send],
  );

  const finished = state.position >= state.items.length;
  const finishedAt = session.finishedAt;
  // Declared before the refresh below, so the model read for the end screen already holds it.
  useEffect(() => {
    if (finished && plan.mode === 'daily') recordFinishedMix();
  }, [finished, plan.mode]);
  // A mix that was already over when this page opened (a reload) needs no fanfare and no second read.
  const refreshed = useRef(finished);
  const { refresh } = learner;
  useEffect(() => {
    if (!finished || refreshed.current) return;
    refreshed.current = true;
    playUi('complete');
    refresh();
  }, [finished, refresh, playUi]);

  // --- the end screen waits for the model to be read again, so its numbers include this mix -------------
  const modelFresh = finished && finishedAt !== null && learner.now >= finishedAt;
  const summary = useMemo(
    () => (modelFresh ? summarise(plan.items, session, learner.model) : null),
    [modelFresh, plan.items, session, learner.model],
  );
  const terminology = settings.terminology;
  const next = useMemo<NextTarget | null>(() => {
    const n = nextLesson(lessonMetas, inputs.stored.progress);
    return n ? { title: lessonTitle(n.lesson, terminology), href: lessonHref(n.lesson) } : null;
  }, [lessonMetas, inputs.stored.progress, terminology]);
  // What "Another round" would play. Only worth planning once the end screen can show it.
  const anotherMode: MixMode = plan.mode === 'quick-warmup' ? 'quick-warmup' : 'another-round';
  const anotherPlan = useMixPlan({
    learner: { model: learner.model, attempts: learner.attempts, opts: learner.opts, now: learner.now },
    lessons,
    completedLessonIds: inputs.completedLessonIds,
    terminology,
    mode: anotherMode,
    enabled: modelFresh,
  });
  const another =
    modelFresh && anotherPlan && anotherPlan.items.length > 0
      ? { mode: anotherMode, label: anotherMode === 'quick-warmup' ? 'Another quick warm-up' : 'Another round' }
      : null;

  // --- screens ---------------------------------------------------------------------------------------
  const total = totalQuestions(state);
  let body: React.ReactNode;
  let label: string;
  let spoken: string;
  let announce: string;
  if (finished) {
    label = 'Done';
    spoken = 'Mix complete';
    announce = 'Mix complete';
    body = summary ? (
      <EndScreen summary={summary} mode={plan.mode} next={next} another={another} onAnother={onAnother} onHome={onExit} />
    ) : (
      <p role="status" className="py-10 text-center text-fg-secondary">
        Saving your answers
      </p>
    );
  } else {
    const n = questionNumber(state);
    const item = state.items[state.position]!;
    label = `${n} of ${total}`;
    spoken = `Question ${n} of ${total}`;
    announce = spoken;
    // The last question of the mix: every other one is settled (answered, skipped or dropped).
    const last = state.outcomes.every((o, i) => i === state.position || o !== null);
    body = (
      <QuestionStage
        key={`${state.position}-${state.run.attempt}`}
        mode="practice"
        item={item.question}
        run={state.run}
        eyebrow={questionTag(item, learner.now, localDayClock)}
        settings={settings}
        glossary={glossary}
        questionTypes={questionTypes}
        onResult={onResult}
        onSkip={() => send({ type: 'SKIP' })}
        onContinue={() => send({ type: 'CONTINUE' })}
        continueLabel={last ? 'See how it went' : 'Continue'}
      />
    );
  }

  return (
    <LessonContextProvider settings={settings} glossary={glossary}>
      <MixShell progress={finished ? 1 : progressOf(state)} label={label} labelSpoken={spoken} onExit={onExit} announce={announce}>
        {body}
      </MixShell>
    </LessonContextProvider>
  );
}
