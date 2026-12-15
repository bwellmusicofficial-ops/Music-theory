/**
 * Every number of the mastery design (docs/mastery-and-retention.md, Appendix A),
 * in one place so they can be tuned. Values are starting points, not research.
 * Constants for later tasks (mix, placement, motivation) live here too so that
 * nothing is typed twice; the model and checkpoint code use the first groups.
 */

const SECOND = 1000;
const MINUTE = 60 * SECOND;
export const DAY_MS = 24 * 60 * MINUTE;

// --- evidence (2.2) ---------------------------------------------------------------
/** A second answer to the same question within this many ms of the first is the same run. */
export const RUN_WINDOW_MS = 10 * MINUTE;
/** Runs on one skill with gaps under this form one session. */
export const SESSION_GAP_MS = 30 * MINUTE;

export const QUALITY = {
  rightFirstTime: 1,
  slowRight: 0.85,
  rightAfterHint: 0.4,
  wrong: 0,
} as const;

/** Slow means over this many ms, only on these quick-recognition types. */
export const SLOW_MS_BY_TYPE: Readonly<Record<string, number>> = {
  'multiple-choice': 8 * SECOND,
  'note-on-stave': 10 * SECOND,
};

// --- skill state (2.4, 2.5, 2.6) ---------------------------------------------------
export const SUCCESS_MIN_Q = 0.8;
export const SHAKY_MIN_Q = 0.5;

export const FIRST_HALF_LIFE_DAYS = { success: 2, shaky: 1, lapse: 0.5 } as const;
export const MIN_HALF_LIFE_DAYS = 0.5;
export const MAX_HALF_LIFE_DAYS = 180;
/** accuracy = OLD * old + (1 - OLD) * q. */
export const ACCURACY_OLD_WEIGHT = 0.5;
/** Due when this fraction of the half-life has passed (recall about 71%). */
export const DUE_FRACTION_OF_HALF_LIFE = 0.5;

export const STATUS = {
  learningBelowHalfLifeDays: 4,
  learningBelowAccuracy: 0.6,
  gettingThereBelowHalfLifeDays: 8,
} as const;

export const MASTERED = {
  minHalfLifeDays: 16,
  minAccuracy: 0.8,
  minRuns: 2,
  minSessionQuality: 0.9,
} as const;

// --- checkpoints (8.1) -------------------------------------------------------------
/** Answers older than this are folded into the checkpoint on app open. */
export const SETTLE_WINDOW_MS = 7 * DAY_MS;

// --- XP, levels, practice days, goals (6.2, 6.3) -----------------------------------
export const XP = {
  rightFirstTime: 10,
  rightAfterHint: 6,
  wrong: 3,
  firstMastered: 50,
  weeklyGoal: 100,
  /** After this many runs on one skill in one local day, further runs earn `softCapXp`. */
  softCapRuns: 20,
  softCapXp: 1,
} as const;
/** Level n starts at LEVEL_XP_FACTOR * n * (n - 1) XP. */
export const LEVEL_XP_FACTOR = 50;
export const PRACTICE_DAY_MIN_RUNS = 10;
export const WEEKLY_GOAL_CHOICES = [2, 3, 5] as const;
export const DEFAULT_WEEKLY_GOAL_DAYS = 3;
export const FREE_REST_DAYS_PER_WEEK = 1;

// --- Daily Mix and mistake bank (3, 4, 5) ------------------------------------------
export const MIX_BUDGET_SECONDS = 300;
export const MIX_FIXUPS_MAX = 2;
export const MIX_QUESTIONS_PER_SKILL = { normal: 1, double: 2, max: 3 } as const;
export const WEAK_BELOW_ACCURACY = 0.6;
export const AUTHORED_REPEAT_GAP_DAYS = 3;
export const MISTAKE_LIFETIME_DAYS = 30;
export const MISTAKES_MAX_OPEN = 30;
/** Quick warm-up (4.5): "Quick warm-up (2 minutes)". Not in Appendix A; the doc gives the length in words only. */
export const MIX_WARMUP_BUDGET_SECONDS = 120;
/** Warm-up skills are added only when the other candidates fill less than this share of the budget (4.3 step 1). */
export const MIX_WARMUP_BELOW_BUDGET_SHARE = 0.5;
/** Fewer started skills than this: no mix card, the Continue card leads (4.4). */
export const MIX_MIN_STARTED_SKILLS = 3;
/** Seconds for a question type missing from the table below. */
export const MIX_DEFAULT_SECONDS = 20;
/** A mistake is cleared by this many later successful sessions on its skill, on different days (5). */
export const MISTAKE_CLEAR_SUCCESS_SESSIONS = 2;
/** Seconds per question type including feedback (4.2). */
export const MIX_SECONDS_BY_TYPE: Readonly<Record<string, number>> = {
  'multiple-choice': 20,
  'note-on-stave': 20,
  'spot-mistake': 20,
  'find-in-passage': 20,
  'by-ear': 20,
  'play-keyboard': 20,
  ordering: 25,
  'complete-bar': 25,
  'tap-rhythm': 25,
  'match-up': 30,
  'place-bar-lines': 30,
  'fix-beaming': 30,
  'write-key-signature': 30,
};

// --- placement (7.2, 7.3) ----------------------------------------------------------
export const PLACEMENT = {
  questionsPerProbe: 2,
  questionsPerSplitProbe: 3,
  stopMinutes: 12,
  /** `stopMinutes` in ms. */
  stopMs: 12 * 60 * 1000,
  stopQuestions: 45,
  testedSkill: { halfLifeDays: 8, accuracy: 0.9 },
  untestedSkill: { halfLifeDays: 3, accuracy: 0.75 },
  /** First screen "some": the first probe of each track is this far along it (about a third, 7.2). */
  someStartFraction: 1 / 3,
} as const;

/**
 * Probe question preference (7.2: "generated preferred; quick types preferred; tapping and listening only when
 * the lesson has nothing else"). Not in Appendix A as numbers; the doc names the groups in words.
 */
export const PLACEMENT_QUICK_TYPES: readonly string[] = ['multiple-choice', 'note-on-stave', 'spot-mistake', 'find-in-passage'];
export const PLACEMENT_TAP_LISTEN_TYPES: readonly string[] = ['tap-rhythm', 'by-ear'];

// --- badges, goal limits (6.3, 6.4) -------------------------------------------------
/** Weekly goal days are always kept within these (Totals.weeklyGoalDays is 1..7). */
export const WEEKLY_GOAL_MIN_DAYS = 1;
export const WEEKLY_GOAL_MAX_DAYS = 7;
/** "N skills mastered" badges. */
export const MASTERED_SKILL_BADGE_COUNTS = [10, 25, 50] as const;
/** "N weeks with the goal met" badges (not necessarily in a row). */
export const GOAL_WEEKS_BADGE_COUNTS = [4, 12] as const;
/** "Steady N" badges: best day streak. */
export const STEADY_BADGE_DAYS = [7, 30] as const;
/** Welcome back: practising again after at least this many whole days without a practice day. */
export const WELCOME_BACK_AWAY_DAYS = 14;
