/**
 * What a finished placement test writes (docs/mastery-and-retention.md, 7.3). The checkpoint is built purely here;
 * `savePlacement` does the writes in an order that can be repeated safely after a crash:
 *   1. placed lessons saved as complete (bestScore kept if there was one, otherwise null),
 *   2. the test's answers recorded as attempts (those already stored are skipped),
 *   3. the checkpoint (skill seeds merged, settled point moved to the placement time),
 *   4. the saved test removed.
 * A retake can only add: completed lessons are never probed, seeds never lower a skill.
 */

import type { AttemptEvent, LessonProgress, ProgressSink } from '../lesson/contracts';
import { modelNow, type MasteryStore } from '../mastery/store';
import { emptyCheckpoint } from '../mastery/checkpoint';
import { mergePlacementSeeds, type PlacementOutcome } from '../mastery/placement';
import type { Checkpoint, DayClock, MockEvidenceInput, ModelOptions } from '../mastery/types';
import { clearSaved } from './storage';

const answerKey = (a: Pick<AttemptEvent, 'lessonId' | 'questionId' | 'at'>) => `${a.lessonId}|${a.questionId}|${a.at}`;

/**
 * The checkpoint after the test. The learner's own answers older than the placement time are folded in first (so
 * moving the settled point forward drops none of them), then the seeds are merged, and `placementAt` is set
 * (the earliest placement wins). The test's own answers are left out of the fold: the seeds already say what they showed.
 */
export function placedCheckpoint(args: {
  outcome: PlacementOutcome;
  checkpoint: Checkpoint | null;
  attempts: readonly AttemptEvent[];
  mocks: readonly MockEvidenceInput[];
  opts: ModelOptions;
  clock: DayClock;
}): Checkpoint {
  const { outcome, opts, clock } = args;
  const cp = args.checkpoint ?? emptyCheckpoint();
  const mine = new Set(outcome.answers.map(answerKey));
  const others = args.attempts.filter((a) => !mine.has(answerKey(a)));
  const settledThrough = Math.max(cp.settledThrough, outcome.settledAt);
  const folded = modelNow(cp, others, args.mocks, settledThrough - 1, opts, clock);
  const placementAt = cp.totals.placementAt === null ? outcome.settledAt : Math.min(cp.totals.placementAt, outcome.settledAt);
  return {
    version: 1,
    settledThrough,
    skills: mergePlacementSeeds(folded.skills, outcome.skillSeeds),
    totals: { ...folded.totals, placementAt },
  };
}

/** Lesson progress rows for the placed lessons: complete, with no challenge score of their own. */
export function placedProgress(placedLessonIds: readonly string[], existing: readonly LessonProgress[], now: number): LessonProgress[] {
  const had = new Map(existing.map((p) => [p.lessonId, p]));
  return placedLessonIds
    .filter((id) => {
      const p = had.get(id);
      return !p || (p.state !== 'complete' && p.state !== 'mastered');
    })
    .map((id) => ({
      lessonId: id,
      state: 'complete' as const,
      step: 'recap' as const,
      questionIndex: 0,
      bestScore: had.get(id)?.bestScore ?? null,
      updatedAt: new Date(now).toISOString(),
    }));
}

export interface SaveDeps {
  store: MasteryStore;
  sink: ProgressSink & { loadAttempts?: () => Promise<AttemptEvent[]> };
  /** Everything the checkpoint is built from, read just before writing. */
  read: () => { attempts: AttemptEvent[]; mocks: MockEvidenceInput[]; opts: ModelOptions };
  clock: DayClock;
  now: number;
  storage?: Storage;
}

export async function savePlacement(outcome: PlacementOutcome, deps: SaveDeps): Promise<void> {
  const { store, sink } = deps;
  const { attempts, mocks, opts } = deps.read();
  const checkpoint = store.readCheckpoint();

  const existing = await sink.loadAllLessonProgress();
  for (const row of placedProgress(outcome.placedLessonIds, existing, deps.now)) await sink.saveLessonProgress(row);

  const have = new Set(attempts.map(answerKey));
  for (const a of outcome.answers) if (!have.has(answerKey(a))) await sink.recordAttempt(a);

  store.writeCheckpoint(placedCheckpoint({ outcome, checkpoint, attempts, mocks, opts, clock: deps.clock }));
  clearSaved(deps.storage);
}
