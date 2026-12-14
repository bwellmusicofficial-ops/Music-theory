'use client';

import { useEffect, useMemo } from 'react';
import type { Lesson } from '../lesson/schema';
import { lessonHref, lessonTitle, nextLesson, type LessonMeta } from '../progress-view';
import { useMixProgress } from '../mastery/hooks';
import { planMix } from './plan';
import { TodayCard } from './today-card';
import { describeToday, type NextTarget, type TodayCardProps } from './today-view';
import { useMixInputs, type MixInputs } from './use-mix-inputs';

export interface TodayMixSummary {
  /** The day's plan has questions in it. */
  hasMix: boolean;
  /** More skills were due than fit: the home page puts the mix above the next lesson (4.4). */
  backlog: boolean;
  /** The card now shows this state. */
  state: TodayCardProps['state'];
}

export interface TodayCardLiveProps {
  /** Reviewed lessons cut down for the mix: `loadMixPageData().lessons`. */
  lessons: readonly Lesson[];
  /** Every lesson's card data, for the "next lesson" button: `loadMixPageData().metas`. */
  lessonMetas: readonly LessonMeta[];
  /** Told once the plan is known, so the home page can order its cards. Called again only when the answer changes. */
  onSummary?: (summary: TodayMixSummary) => void;
}

/**
 * The home page's card: reads the learner's model, lesson progress and any half-done mix after mount, plans
 * today's mix and shows the matching `TodayCard`. Renders nothing while loading.
 *
 * Two stages on purpose: the half-done mix is read by day, and `readMix` discards a mix saved for a different
 * day, so it must never be asked with the placeholder day the model shows before it has loaded.
 */
export function TodayCardLive(props: TodayCardLiveProps) {
  const inputs = useMixInputs();
  if (!inputs.ready) return null;
  return <Ready {...props} inputs={inputs} />;
}

function Ready({ lessons, lessonMetas, onSummary, inputs }: TodayCardLiveProps & { inputs: MixInputs }) {
  const { learner, stored, settings, completedLessonIds } = inputs;
  const mix = useMixProgress(learner.today);

  const { model, attempts, opts, now } = learner;
  const terminology = settings.terminology;
  const plan = useMemo(
    () => planMix({ learner: { model, attempts, opts, now }, lessons, completedLessonIds, terminology }),
    [model, attempts, opts, now, lessons, completedLessonIds, terminology],
  );
  const caughtUp = plan.status === 'all-caught-up';
  const warmupAvailable = useMemo(
    () =>
      caughtUp &&
      planMix({ learner: { model, attempts, opts, now }, lessons, completedLessonIds, terminology, mode: 'quick-warmup' }).items.length > 0,
    [caughtUp, model, attempts, opts, now, lessons, completedLessonIds, terminology],
  );
  const next = useMemo<NextTarget | null>(() => {
    const n = nextLesson(lessonMetas, stored.progress);
    return n ? { title: lessonTitle(n.lesson, terminology), href: lessonHref(n.lesson) } : null;
  }, [lessonMetas, stored.progress, terminology]);

  const card = useMemo(() => describeToday({ plan, saved: mix.saved, warmupAvailable, next }), [plan, mix.saved, warmupAvailable, next]);

  const hasMix = plan.items.length > 0;
  const { backlog } = plan;
  const state = card.state;
  useEffect(() => {
    if (mix.loaded) onSummary?.({ hasMix, backlog, state });
  }, [mix.loaded, hasMix, backlog, state, onSummary]);

  if (!mix.loaded) return null;
  return <TodayCard {...card} />;
}
