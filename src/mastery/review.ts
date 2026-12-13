/**
 * Review: the item index (docs/mastery-and-retention.md section 3). Task M3 adds `buildItemIndex`;
 * task M4 adds `buildDailyMix` to this file later.
 *
 * The index says which questions can review which skill. It holds references only (lesson id, pool,
 * question id), never payloads: to play one, call `resolveItem` from the lesson player with a seed.
 * Pure and deterministic.
 */

import type { ItemPool } from '../lesson/player/resolve';
import type { Lesson, QuestionTypeId } from '../lesson/schema';

/** One question that can review a skill. */
export interface IndexedItem {
  lessonId: string;
  /** The lesson's review status; the mix keeps only 'reviewed' lessons the learner has completed or been placed into. */
  lessonStatus: Lesson['status'];
  pool: ItemPool;
  questionId: string;
  skill: string;
  type: QuestionTypeId;
  /** True for a generator question (new seed every use), false for an authored one (fixed). */
  generated: boolean;
}

/** Skill id to every question that tests it, in lesson order, practice pool before challenge pool. */
export type ItemIndex = Readonly<Record<string, readonly IndexedItem[]>>;

/**
 * Maps each skill to every question (practice and challenge pools) of the given lessons whose `skill`
 * is that skill. Every lesson passed is indexed; `lessonStatus` lets the caller keep reviewed ones only
 * (the doc says reviewed lessons, and filtering at the call site keeps this function testable on drafts).
 */
export function buildItemIndex(lessons: readonly Lesson[]): ItemIndex {
  const index: Record<string, IndexedItem[]> = {};
  for (const lesson of lessons) {
    const pools: [ItemPool, Lesson['steps']['practice']['questions']][] = [
      ['practice', lesson.steps.practice.questions],
      ['challenge', lesson.steps.challenge.questions],
    ];
    for (const [pool, questions] of pools) {
      for (const q of questions) {
        (index[q.skill] ??= []).push({
          lessonId: lesson.id,
          lessonStatus: lesson.status,
          pool,
          questionId: q.id,
          skill: q.skill,
          type: q.type,
          generated: q.source === 'generated',
        });
      }
    }
  }
  return index;
}
