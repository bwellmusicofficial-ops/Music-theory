'use client';

import { useEffect, useMemo } from 'react';
import { lessonHref, lessonTitle, nextLesson, type LessonMeta } from '../progress-view';
import { useMixProgress } from '../mastery/hooks';
import { TodayCard } from './today-card';
import { describeToday, type NextTarget, type TodayCardProps } from './today-view';
import { useMixLessons, useMixPlan } from './use-mix-plan';
import { useMixInputs } from './use-mix-inputs';

export interface TodayMixSummary {
  /** The day's plan has questions in it. */
  hasMix: boolean;
  /** More skills were due than fit: the home page puts the mix above the next lesson (4.4). */
  backlog: boolean;
  /** The card now shows this state. */
  state: TodayCardProps['state'];
}

export interface TodayCardLiveProps {
  /** Every lesson's card data, for the "next lesson" button and to know which lessons can feed a mix. */
  lessonMetas: readonly LessonMeta[];
  /** Told once the plan is known, so the home page can order its cards. Called again only when the answer changes. */
  onSummary?: (summary: TodayMixSummary) => void;
  /** Passed to the card: leave out its own next lesson button. */
  hideNext?: boolean;
}

/**
 * The home page's card: reads the learner's model, lesson progress and any half-done mix after mount, fetches the
 * questions of the lessons the learner has completed (static files, only those), plans today's mix with its
 * generators loaded on demand, and shows the matching `TodayCard`. Renders nothing until all of that is known.
 */
export function TodayCardLive({ lessonMetas, onSummary, hideNext }: TodayCardLiveProps) {
  const inputs = useMixInputs();
  const { learner, stored, settings, completedLessonIds } = inputs;
  const terminology = settings.terminology;
  // `readMix` discards a mix saved for another day, so it is only asked once the real day is known.
  const mix = useMixProgress(inputs.ready ? learner.today : null);
  const { lessons } = useMixLessons(lessonMetas, completedLessonIds, inputs.ready);
  const plan = useMixPlan({ learner, lessons, completedLessonIds, terminology, enabled: inputs.ready });
  const caughtUp = plan?.status === 'all-caught-up';
  const warmup = useMixPlan({ learner, lessons, completedLessonIds, terminology, mode: 'quick-warmup', enabled: inputs.ready && caughtUp });
  const next = useMemo<NextTarget | null>(() => {
    const n = nextLesson(lessonMetas, stored.progress);
    return n ? { title: lessonTitle(n.lesson, terminology), href: lessonHref(n.lesson) } : null;
  }, [lessonMetas, stored.progress, terminology]);

  const ready = inputs.ready && mix.loaded && plan !== null && (!caughtUp || warmup !== null);
  const card = useMemo(
    () => (plan ? describeToday({ plan, saved: mix.saved, warmupAvailable: (warmup?.items.length ?? 0) > 0, next }) : null),
    [plan, mix.saved, warmup, next],
  );

  const hasMix = (plan?.items.length ?? 0) > 0;
  const backlog = plan?.backlog ?? false;
  const state = card?.state;
  useEffect(() => {
    if (ready && state) onSummary?.({ hasMix, backlog, state });
  }, [ready, hasMix, backlog, state, onSummary]);

  if (!ready || !card) return null;
  return <TodayCard {...card} hideNext={hideNext} />;
}
