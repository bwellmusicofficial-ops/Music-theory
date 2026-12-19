'use client';

import { useEffect, useMemo, useState } from 'react';
import type { LessonMeta } from '@/progress-view';
import type { StoredProgress } from '@/progress-view/hooks';
import { useLearnerModel, type LearnerModelState } from '@/mastery/hooks';
import { emptyCheckpoint } from '@/mastery/checkpoint';
import { createMasteryStore } from '@/mastery/store';
import { useSettings } from '@/settings';
import {
  buildBadgeView,
  buildWeekView,
  skillRows,
  strandStatuses,
  type BadgeView,
  type SkillRow,
  type StrandStatus,
  type WeekView,
} from './motivation-view';

export interface Motivation {
  /** False until the learner model and the lesson progress have both been read. */
  ready: boolean;
  learner: LearnerModelState;
  week: WeekView;
  rows: SkillRow[];
  strands: StrandStatus[];
  badges: BadgeView;
  /** Badges first noticed during this visit: they stay marked "New" until the page is left, even after they are saved. */
  announced: string[];
  showStreak: boolean;
}

/**
 * Everything the motivation cards show, read after mount. Badges that have been earned are written back to the
 * device's totals the first time they are seen, so they are kept for good (a lesson reset or trimmed answers cannot
 * take one away). The learner model and the lesson progress are read by the caller's `stored`, so the page reads once.
 */
export function useMotivation(lessons: readonly LessonMeta[], stored: StoredProgress): Motivation {
  const learner = useLearnerModel();
  const { settings } = useSettings();
  const ready = learner.status === 'ready' && stored.status === 'ready';

  const week = useMemo(
    () => buildWeekView({ checkpoint: learner.checkpoint, model: learner.model, attempts: learner.attempts, now: learner.now, today: learner.today }),
    [learner.checkpoint, learner.model, learner.attempts, learner.now, learner.today],
  );
  const rows = useMemo(() => skillRows(lessons, learner.model.skills, learner.now), [lessons, learner.model.skills, learner.now]);
  const strands = useMemo(() => strandStatuses(rows), [rows]);
  const badges = useMemo(() => buildBadgeView(learner, lessons, stored.progress, week), [learner, lessons, stored.progress, week]);

  const [announced, setAnnounced] = useState<string[]>([]);
  const fresh = ready ? badges.fresh : [];
  const freshKey = fresh.join('|');
  // Remembered for the rest of the visit, even after the badge is saved and stops being "fresh".
  const unseen = fresh.filter((b) => !announced.includes(b));
  if (unseen.length > 0) setAnnounced([...announced, ...unseen]);
  useEffect(() => {
    if (!ready || fresh.length === 0) return;
    try {
      const store = createMasteryStore();
      const cp = store.readCheckpoint() ?? learner.checkpoint ?? emptyCheckpoint();
      const kept = [...new Set([...cp.totals.badges, ...badges.earned])].sort();
      if (kept.length !== cp.totals.badges.length) store.writeCheckpoint({ ...cp, totals: { ...cp.totals, badges: kept } });
    } catch {
      // Saving a badge is best effort; it is earned again from the same progress next time.
    }
    // `freshKey` stands for `fresh`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, freshKey]);

  return { ready, learner, week, rows, strands, badges, announced, showStreak: settings.showStreak !== false };
}
