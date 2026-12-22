/**
 * The "mastered" lesson upgrade (docs/mastery-and-retention.md, 2.6): a lesson that is complete, and whose every
 * skill has been mastered in the learner model, is saved as 'mastered'. Pure and small (types only), so the pages
 * can ask "is there anything to check?" without downloading the mastery code.
 *
 * Only 'complete' lessons move, and only upwards: a lesson that is not finished is left alone, a mastered one is
 * never written again, and nothing here can take 'mastered' away. Placed lessons are saved as complete, so they
 * follow the same rule. Every other field, including `updatedAt`, is kept: mastering a lesson is not opening it,
 * so "Recently opened" does not reorder.
 */

import type { LessonProgress } from '@/lesson/contracts';
import type { LessonMeta } from './course';
import type { ProgressMap } from './progress';

export type SkilledLesson = Pick<LessonMeta, 'id' | 'skills'>;

/** Lessons that could still be upgraded: saved as complete and teaching at least one skill. */
export function upgradeCandidates(lessons: readonly SkilledLesson[], progress: ProgressMap): SkilledLesson[] {
  return lessons.filter((l) => l.skills.length > 0 && progress.get(l.id)?.state === 'complete');
}

/** The rows to save: the candidates whose skills are all mastered. */
export function masteredUpgrades(
  lessons: readonly SkilledLesson[],
  progress: ProgressMap,
  skills: Readonly<Record<string, { masteredAt: number | null } | undefined>>,
): LessonProgress[] {
  return upgradeCandidates(lessons, progress)
    .filter((l) => l.skills.every((s) => (skills[s]?.masteredAt ?? null) !== null))
    .map((l) => ({ ...progress.get(l.id)!, state: 'mastered' as const }));
}
