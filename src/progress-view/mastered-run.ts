/**
 * Reads the learner model and saves the lessons it has newly mastered. Loaded with `import()` by
 * `useStoredProgress`, only when a complete lesson exists, so pages do not carry the mastery code up front.
 */

import type { LessonProgress, ProgressSink } from '@/lesson/contracts';
import { createLocalProgressSink } from '@/lesson/progress';
import { createMasteryStore, type MasteryStore } from '@/mastery/store';
import { withAccountSync } from '@/sync';
import { masteredUpgrades, type SkilledLesson } from './mastered';
import { toProgressMap } from './progress';

export interface UpgradeDeps {
  /** Where progress is kept; saves also go to the account when there is one. */
  sink?: ProgressSink;
  store?: MasteryStore;
  now?: number;
}

/** Saves 'mastered' for every lesson that has earned it and returns the rows written (none the second time). */
export async function upgradeMasteredLessons(lessons: readonly SkilledLesson[], deps: UpgradeDeps = {}): Promise<LessonProgress[]> {
  const sink = withAccountSync(deps.sink ?? createLocalProgressSink());
  const { model } = (deps.store ?? createMasteryStore()).open(deps.now ?? Date.now());
  // Read again just before writing, so a resume position saved in the meantime is not overwritten.
  const rows = masteredUpgrades(lessons, toProgressMap(await sink.loadAllLessonProgress()), model.skills);
  for (const row of rows) await sink.saveLessonProgress(row);
  return rows;
}
