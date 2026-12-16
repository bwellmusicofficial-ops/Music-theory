'use client';

import { useMemo } from 'react';
import { useLearnerModel, type LearnerModelState } from '../mastery/hooks';
import { useStoredProgress, type StoredProgress } from '../progress-view/hooks';
import { isDone } from '../progress-view';
import { useSettings } from '../settings';
import type { LearnerSettings } from '../lesson/contracts';

export interface MixInputs {
  /** True once settings, the model and lesson progress have all been read (never on the server). */
  ready: boolean;
  learner: LearnerModelState;
  stored: StoredProgress;
  settings: LearnerSettings;
  completedLessonIds: ReadonlySet<string>;
}

/** Everything a mix is planned from, read after mount. */
export function useMixInputs(): MixInputs {
  const { settings, loaded } = useSettings();
  const learner = useLearnerModel();
  const stored = useStoredProgress();
  const completedLessonIds = useMemo(() => {
    const ids = new Set<string>();
    for (const [id, p] of stored.progress) if (isDone(p.state)) ids.add(id);
    return ids;
  }, [stored.progress]);
  return { ready: loaded && learner.status === 'ready' && stored.status === 'ready', learner, stored, settings, completedLessonIds };
}
