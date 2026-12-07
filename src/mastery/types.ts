/**
 * Mastery model: shared types (docs/mastery-and-retention.md, sections 2.2, 2.3, 8.1, 8.3).
 *
 * Pure data shapes only. Every time is epoch milliseconds (the model never
 * reads a clock); days and weeks are whole local-day and local-week indexes
 * produced by an injected DayClock. Everything here is plain JSON so it can be
 * saved on the device and synced as it is.
 */

import type { AttemptEvent } from '../lesson/contracts';
import type { QuestionTypeId, StepId } from '../lesson/schema';

export type { AttemptEvent };

export interface ModelOptions {
  /** `LearnerSettings.untimed`: when true, speed is ignored everywhere. */
  untimed: boolean;
}

/** Local days and Monday-start weeks. Injected so tests use UTC and the app uses the device zone. */
export interface DayClock {
  /** Whole local days since an epoch. Must not decrease as `ms` increases. */
  dayIndex(ms: number): number;
  /** Monday-start local weeks (same rule as startOfWeek in progress-view/activity.ts). */
  weekIndex(ms: number): number;
}

/** One question asked: the first answer and, in practice, the second after the hint (2.2 step 1). */
export interface Run {
  lessonId: string;
  step: StepId;
  questionId: string;
  skill: string;
  type: QuestionTypeId;
  seed?: number;
  /** Epoch ms of the first answer. */
  at: number;
  first: AttemptEvent;
  second?: AttemptEvent;
}

/** One session on one skill, ready to apply to a SkillState (2.2 steps 2 and 3). */
export interface Evidence {
  skill: string;
  /** Epoch ms of the end of the session (last answer in it). */
  at: number;
  /** 0..1, mean run quality. */
  quality: number;
  /** Number of runs in the session. */
  runs: number;
}

/** A mock test result as the model needs it: a per-skill tally at one time. */
export interface MockEvidenceInput {
  at: number;
  skills: readonly { skill: string; correct: number; total: number }[];
}

export type SkillSource = 'practice' | 'placement';

export interface SkillState {
  skill: string;
  /** 0.5 .. 180 */
  halfLifeDays: number;
  /** 0 .. 1, running average of session quality. */
  accuracy: number;
  /** Epoch ms of the end of the last session. */
  lastAt: number;
  sessions: number;
  lapses: number;
  /** First time it reached mastered; never cleared, never moved later. */
  masteredAt: number | null;
  source: SkillSource;
}

export type StatusWord = 'not-started' | 'learning' | 'getting-there' | 'strong' | 'mastered';

/**
 * Per-learner motivation totals (8.3). The mastery core folds `xp` only;
 * streak, weekly-goal and badge fields are carried and merged here and are
 * updated by the motivation module (task M5).
 */
export interface Totals {
  xp: number;
  /** Current streak length and the local day index it last counted, null when none. */
  streakDays: number;
  streakLastDay: number | null;
  bestStreakDays: number;
  /** Weeks the weekly goal was met, in total / in a row, and the local week index of the last one. */
  goalWeeksMet: number;
  goalRunWeeks: number;
  goalLastWeek: number | null;
  /** 1..7, default 3. */
  weeklyGoalDays: number;
  /** Badge ids, sorted, no duplicates. */
  badges: string[];
  placementAt: number | null;
}

/** Skill states and totals as of `settledThrough` (8.1). Answers at or after it are not yet folded in. */
export interface Checkpoint {
  version: 1;
  /** Epoch ms. Everything with `at` strictly before this is already in `skills` and `totals`. */
  settledThrough: number;
  skills: Record<string, SkillState>;
  totals: Totals;
}

/** A checkpoint plus the current state of the model: what the app reads. */
export interface LearnerModel {
  skills: Record<string, SkillState>;
  totals: Totals;
  settledThrough: number;
}

/** One side of a guest merge: its checkpoint and the raw answers it still holds. */
export interface Side {
  checkpoint: Checkpoint;
  attempts: readonly AttemptEvent[];
  mocks: readonly MockEvidenceInput[];
}
