/**
 * Mastery model: shared types (docs/mastery-and-retention.md, sections 2.2, 2.3, 8.1, 8.3).
 *
 * Pure data shapes only. Every time is epoch milliseconds (the model never
 * reads a clock); days and weeks are whole local-day and local-week indexes
 * produced by an injected DayClock. Everything here is plain JSON so it can be
 * saved on the device and synced as it is.
 */

import type { Terminology } from '../engine/types';
import type { AttemptEvent, GeneratorRegistry } from '../lesson/contracts';
import type { ResolvedQuestion } from '../lesson/player/resolve';
import type { Lesson, QuestionTypeId, StepId } from '../lesson/schema';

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
  /**
   * The week whose free rest days are being used, and how many are used (additive, optional: absent in older
   * checkpoints and read as "none used"). Lets a streak carry across a checkpoint exactly.
   */
  freezeWeek?: number | null;
  freezeUsed?: number;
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

// --- mistake bank (5) and Daily Mix (3, 4) -------------------------------------------------

/** One open mistake: a question (lesson, question id, seed) whose latest first answer was wrong. */
export interface Mistake {
  lessonId: string;
  questionId: string;
  step: StepId;
  skill: string;
  type: QuestionTypeId;
  seed?: number;
  /** Epoch ms of the latest wrong first answer. */
  at: number;
  /** Epoch ms of the earliest wrong first answer on this question still on record. */
  firstAt: number;
  /** True when the exact question was missed on two or more different days: it returns as a fresh question (5, rule 3). */
  missedAgain: boolean;
}

export type MixMode = 'daily' | 'another-round' | 'quick-warmup';
export type MixItemKind = 'fixup' | 'due' | 'weak' | 'warmup';

/** One question of a mix, ready to play. Plain JSON, so a half-done mix can be saved on the device. */
export interface MixItem {
  kind: MixItemKind;
  skill: string;
  /** Source lesson id, recorded in the AttemptEvent. */
  lessonId: string;
  pool: 'practice' | 'challenge';
  questionId: string;
  generated: boolean;
  /** Answers are recorded with step 'practice' (the mix has a hint and a second try). */
  step: 'practice';
  /** Estimated seconds including feedback (4.2). */
  seconds: number;
  /** Set on fix-ups: when it was missed, and whether it is a fresh question on the skill rather than the same one. */
  fixup?: { missedAt: number; fresh: boolean };
  question: ResolvedQuestion;
}

export type MixStatus = 'ready' | 'new-learner' | 'all-caught-up' | 'nothing-available';

export interface MixPlan {
  status: MixStatus;
  mode: MixMode;
  items: MixItem[];
  budgetSeconds: number;
  plannedSeconds: number;
  /** More skills were due than fit: the home page puts the mix above the next lesson (4.4). Never shown as a count. */
  backlog: boolean;
  /** Open fix-ups waiting from yesterday or earlier (before the cap of 2), for the home card's "2 fix-ups". */
  fixupsOpen: number;
}

export interface MixInput {
  /** Epoch ms. */
  now: number;
  /** Mixes the day's question seeds; use the same value on reload, a new one for "Another round". */
  seed: number;
  mode?: MixMode;
  clock: DayClock;
  opts: ModelOptions;
  model: LearnerModel;
  /** Every raw answer still held (mistake bank and question rotation). */
  attempts: readonly AttemptEvent[];
  /** Every lesson, in curriculum order (later means more advanced). Drafts and unmet lessons are filtered here. */
  lessons: readonly Lesson[];
  /** Ids of lessons the learner has completed or been placed into. */
  completedLessonIds: ReadonlySet<string>;
  generators: GeneratorRegistry;
  terminology: Terminology;
}
