'use client';

import { useEffect, useState } from 'react';
import type { Lesson } from '../lesson/schema';
import type { Terminology } from '../engine/types';
import type { MixMode, MixPlan } from '../mastery/types';
import type { LearnerModelState } from '../mastery/hooks';
import type { LessonMeta } from '../progress-view';
import { loadMixLessons } from './lesson-data';
import { planMixLoading } from './modules';

/** The completed reviewed lessons' questions, fetched once the learner's progress is known. `failed` after a network error. */
export function useMixLessons(
  metas: readonly LessonMeta[],
  completed: ReadonlySet<string>,
  enabled: boolean,
  retry = 0,
): { lessons: Lesson[] | null; failed: boolean } {
  const [state, setState] = useState<{ lessons: Lesson[] | null; failed: boolean; key: string }>({ lessons: null, failed: false, key: '' });
  const key = `${retry}|${[...completed].sort().join(',')}`;
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    loadMixLessons(metas, completed).then(
      (lessons) => !cancelled && setState({ lessons, failed: false, key }),
      () => !cancelled && setState({ lessons: null, failed: true, key }),
    );
    return () => {
      cancelled = true;
    };
    // `completed` is represented by `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, metas, key]);
  return state.key === key ? { lessons: state.lessons, failed: state.failed } : { lessons: null, failed: false };
}

export interface PlanArgs {
  learner: Pick<LearnerModelState, 'model' | 'attempts' | 'opts' | 'now'>;
  lessons: readonly Lesson[] | null;
  completedLessonIds: ReadonlySet<string>;
  terminology: Terminology;
  mode?: MixMode;
  /** False to hold off (for example, when the plan is only wanted in some states). */
  enabled?: boolean;
}

/** A plan built with its generators loaded on demand. Null until built; rebuilt when the inputs change. */
export function useMixPlan({ learner, lessons, completedLessonIds, terminology, mode = 'daily', enabled = true }: PlanArgs): MixPlan | null {
  const [result, setResult] = useState<{ plan: MixPlan; inputs: unknown[] } | null>(null);
  const { model, attempts, opts, now } = learner;
  const inputs = [model, attempts, opts, now, lessons, completedLessonIds, terminology, mode];
  useEffect(() => {
    if (!enabled || !lessons) return;
    let cancelled = false;
    planMixLoading({ learner: { model, attempts, opts, now }, lessons, completedLessonIds, terminology, mode }).then(
      (plan) => !cancelled && setResult({ plan, inputs }),
      (e) => console.warn('useMixPlan: planning failed', e),
    );
    return () => {
      cancelled = true;
    };
    // `inputs` is the dependency list below, in one array.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...inputs]);
  return result && result.inputs.every((v, i) => v === inputs[i]) ? result.plan : null;
}
