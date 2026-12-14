/**
 * Motivation (docs/mastery-and-retention.md, section 6 and Appendix A; owner rulings of 7 Dec 2026):
 * levels, practice days, the forgiving day streak with its weekly freeze, the weekly goal and badges.
 *
 * Pure and deterministic. Time is never read: callers pass local day indexes (`clock.dayIndex(now)`)
 * and use the injected DayClock. Games are not part of this: only runs (answers in lessons, practice,
 * the Daily Mix) count, and games never produce them.
 *
 * XP is NOT counted here. The XP for answers and for first mastery is already folded by checkpoint.ts
 * (`runXp`, the daily cap, +50), so `Totals.xp` is the one XP count and `levelOf` reads it. The only
 * XP this module adds is the +100 for meeting the weekly goal, once per week, inside `foldMotivation`.
 *
 * How it fits the checkpoint: `foldMotivation(totals, runs, clock)` takes the Totals of a model or
 * checkpoint and the runs of the window being folded (the same window the checkpoint fold used) and
 * returns the Totals with streak, goal-week, XP-bonus and badge fields brought up to date. Like XP it
 * is applied to a checkpoint plus the unsettled runs each time, so it never double counts.
 *
 * Known limits of the stored shape (see the report that came with this file): `Totals` does not hold
 * which week's freeze is already spent, nor how many practice days the current week had when a
 * checkpoint was cut. A streak that crosses a checkpoint assumes the freeze of its last week is
 * still free (forgiving, never wrongly broken), and a week split by a checkpoint cut counts only the
 * days on the later side. `dayStreak` accepts the missing freeze state through `StreakBase`.
 */

import {
  DAY_MS,
  DEFAULT_WEEKLY_GOAL_DAYS,
  FREE_REST_DAYS_PER_WEEK,
  GOAL_WEEKS_BADGE_COUNTS,
  LEVEL_XP_FACTOR,
  MASTERED_SKILL_BADGE_COUNTS,
  PRACTICE_DAY_MIN_RUNS,
  STEADY_BADGE_DAYS,
  WEEKLY_GOAL_MAX_DAYS,
  WEEKLY_GOAL_MIN_DAYS,
  WELCOME_BACK_AWAY_DAYS,
  XP,
} from './params';
import type { DayClock, Run, Totals } from './types';

// --- finding days and weeks from the clock -------------------------------------------

/**
 * Smallest whole ms at which `f` reaches `target`, for a non-decreasing `f`, searching outward from
 * `est` (a good guess, so the search is short). Gives `est` back if it cannot bracket the answer.
 */
function firstMsAtLeast(f: (ms: number) => number, target: number, est: number): number {
  let lo = Math.floor(est);
  let hi = lo;
  let step = DAY_MS;
  if (f(hi) >= target) {
    for (let n = 0; n < 24; n++) {
      lo = hi - step;
      if (f(lo) < target) break;
      hi = lo;
      step *= 2;
      if (n === 23) return Math.floor(est);
    }
  } else {
    for (let n = 0; n < 24; n++) {
      hi = lo + step;
      if (f(hi) >= target) break;
      lo = hi;
      step *= 2;
      if (n === 23) return Math.floor(est);
    }
  }
  while (hi - lo > 1) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (f(mid) >= target) hi = mid;
    else lo = mid;
  }
  return hi;
}

/** First ms of a local day. The DayClock only maps ms to days, so this searches (the guess is the Unix-epoch day). */
function dayStartMs(day: number, clock: DayClock): number {
  return firstMsAtLeast((ms) => clock.dayIndex(ms), day, day * DAY_MS);
}

/** Memoised "which week is this local day in", for one calculation. */
function weekOfDayFn(clock: DayClock): (day: number) => number {
  const memo = new Map<number, number>();
  return (day) => {
    let w = memo.get(day);
    if (w === undefined) {
      w = clock.weekIndex(dayStartMs(day, clock));
      memo.set(day, w);
    }
    return w;
  };
}

/** The local day index of the Monday that starts `week`. */
function mondayOf(week: number, clock: DayClock): number {
  const ms = firstMsAtLeast((m) => clock.weekIndex(m), week, (week * 7 - 3) * DAY_MS);
  return clock.dayIndex(ms);
}

function count(n: number): number {
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
}

// --- levels (6.2) --------------------------------------------------------------------

/** XP at which level `n` starts: 50 * n * (n - 1). Level 1 starts at 0. */
export function levelStartXp(level: number): number {
  return LEVEL_XP_FACTOR * level * (level - 1);
}

export interface LevelView {
  /** Plain number, 1 or more. */
  level: number;
  /** XP earned since this level started. */
  xpIntoLevel: number;
  /** Size of this level in XP (progress is `xpIntoLevel / xpForNext`). */
  xpForNext: number;
  /** XP still needed to reach the next level. */
  xpToNext: number;
}

/** Level for a total XP. Never goes down as XP rises. Negative or non-numeric XP counts as 0. */
export function levelOf(xp: number): LevelView {
  const total = count(xp);
  let level = Math.max(1, Math.floor((1 + Math.sqrt(1 + (4 * total) / LEVEL_XP_FACTOR)) / 2));
  while (levelStartXp(level) > total) level--;
  while (levelStartXp(level + 1) <= total) level++;
  const start = levelStartXp(level);
  const size = levelStartXp(level + 1) - start;
  return { level, xpIntoLevel: total - start, xpForNext: size, xpToNext: size - (total - start) };
}

// --- practice days (6.3) -------------------------------------------------------------

/**
 * Local days with at least 10 runs (about one Daily Mix or one lesson). Runs are counted whatever
 * their step, because answers are answers; there is no speed or accuracy test.
 */
export function practiceDays(runs: readonly Run[], clock: DayClock): ReadonlySet<number> {
  const perDay = new Map<number, number>();
  for (const run of runs) {
    if (!Number.isFinite(run.at)) continue;
    const day = clock.dayIndex(run.at);
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
  }
  const days = new Set<number>();
  for (const [day, n] of perDay) if (n >= PRACTICE_DAY_MIN_RUNS) days.add(day);
  return days;
}

// --- the day streak (6.3) ------------------------------------------------------------

/** Where a streak stood before the days being folded (the Totals streak fields, plus the freeze if known). */
export interface StreakBase {
  streakDays: number;
  /** The last practice day counted, null when there is no streak yet. */
  streakLastDay: number | null;
  bestStreakDays: number;
  /** Week whose free rest days are being used, and how many are used. Unknown (omitted) is treated as none used. */
  freezeWeek?: number | null;
  freezeUsed?: number;
}

export const EMPTY_STREAK_BASE: StreakBase = { streakDays: 0, streakLastDay: null, bestStreakDays: 0 };

export function streakBaseOf(totals: Totals): StreakBase {
  return {
    streakDays: totals.streakDays,
    streakLastDay: totals.streakLastDay,
    bestStreakDays: totals.bestStreakDays,
    freezeWeek: totals.freezeWeek ?? null,
    freezeUsed: totals.freezeUsed ?? 0,
  };
}

/** Everything needed to carry a streak forward, including the freeze that Totals cannot store. */
export interface StreakState {
  streakDays: number;
  streakLastDay: number | null;
  bestStreakDays: number;
  freezeWeek: number | null;
  freezeUsed: number;
}

export interface StreakView {
  /** What to show: practice days in a row, 0 when the streak is over ("Start a new streak today"). */
  current: number;
  /** Best streak ever, never lowered. */
  best: number;
  practisedToday: boolean;
  /** Missed days the weekly freeze covered in the current streak, including a pending one (shown as "rest day"). */
  restDays: ReadonlySet<number>;
  /** The state to store and to pass back as the base next time. */
  state: StreakState;
  /** A practice day in this calculation came after at least 14 whole days away (Welcome back). */
  returnedAfterBreak: boolean;
}

interface Walk {
  len: number;
  last: number | null;
  best: number;
  freezeWeek: number | null;
  freezeUsed: number;
  rest: Set<number>;
  returned: boolean;
}

/**
 * Tries to cover every missed day in `from..to` (inclusive) with free rest days, at most
 * FREE_REST_DAYS_PER_WEEK per Monday-to-Sunday week. On success returns the new freeze state.
 */
function cover(
  w: Pick<Walk, 'freezeWeek' | 'freezeUsed'>,
  from: number,
  to: number,
  weekOf: (day: number) => number,
): { freezeWeek: number | null; freezeUsed: number; covered: number[] } | null {
  let { freezeWeek, freezeUsed } = w;
  const covered: number[] = [];
  for (let m = from; m <= to; m++) {
    const wk = weekOf(m);
    const used = freezeWeek === wk ? freezeUsed : 0;
    if (used >= FREE_REST_DAYS_PER_WEEK) return null;
    freezeWeek = wk;
    freezeUsed = used + 1;
    covered.push(m);
  }
  return { freezeWeek, freezeUsed, covered };
}

function walkDays(days: readonly number[], base: StreakBase, weekOf: (day: number) => number): Walk {
  const hasBase = base.streakLastDay !== null && Number.isFinite(base.streakLastDay) && count(base.streakDays) > 0;
  const w: Walk = {
    len: hasBase ? count(base.streakDays) : 0,
    last: hasBase ? (base.streakLastDay as number) : null,
    best: count(base.bestStreakDays),
    freezeWeek: hasBase ? (base.freezeWeek ?? null) : null,
    freezeUsed: hasBase ? count(base.freezeUsed ?? 0) : 0,
    rest: new Set(),
    returned: false,
  };
  w.best = Math.max(w.best, w.len);
  for (const d of days) {
    if (w.last !== null && d <= w.last) continue;
    if (w.last === null) {
      w.len = 1;
    } else {
      const gap = d - w.last - 1;
      if (gap >= WELCOME_BACK_AWAY_DAYS) w.returned = true;
      if (gap === 0) {
        w.len += 1;
      } else {
        const ok = cover(w, w.last + 1, d - 1, weekOf);
        if (ok) {
          w.len += 1;
          w.freezeWeek = ok.freezeWeek;
          w.freezeUsed = ok.freezeUsed;
          for (const m of ok.covered) w.rest.add(m);
        } else {
          w.best = Math.max(w.best, w.len);
          w.len = 1;
          w.freezeWeek = null;
          w.freezeUsed = 0;
          w.rest = new Set();
        }
      }
    }
    w.last = d;
    w.best = Math.max(w.best, w.len);
  }
  return w;
}

/**
 * The day streak at local day `today`, carried on from `base` through the practice days after
 * `base.streakLastDay` (days up to and including it are taken as already counted, days after
 * `today` are ignored).
 *
 * - Consecutive practice days count. A missed day does not add to the count.
 * - Each Monday-to-Sunday week covers one missed day automatically (a "rest day"). A second missed
 *   day in the same week ends the streak; the next practice day starts a new one at 1.
 * - Today never breaks a streak: today is not counted as missed, only the days before it.
 * - When a streak has ended `current` is 0 and `best` keeps the record. Nothing here says so.
 */
export function dayStreak(
  days: ReadonlySet<number>,
  today: number,
  clock: DayClock,
  base: StreakBase = EMPTY_STREAK_BASE,
): StreakView {
  const weekOf = weekOfDayFn(clock);
  const lowest = base.streakLastDay ?? -Infinity;
  const list = [...days].filter((d) => Number.isInteger(d) && d > lowest && d <= today).sort((a, b) => a - b);
  const w = walkDays(list, base, weekOf);
  const state: StreakState = {
    streakDays: w.len,
    streakLastDay: w.last,
    bestStreakDays: w.best,
    freezeWeek: w.freezeWeek,
    freezeUsed: w.freezeUsed,
  };

  let alive = false;
  const rest = new Set(w.rest);
  if (w.last !== null && w.len > 0) {
    if (w.last >= today) {
      alive = true;
    } else {
      // Days before today that are still missed must be coverable; today itself is not over.
      const ok = cover(w, w.last + 1, today - 1, weekOf);
      if (ok) {
        alive = true;
        for (const m of ok.covered) rest.add(m);
      }
    }
  }
  return {
    current: alive ? w.len : 0,
    best: w.best,
    practisedToday: w.last === today || days.has(today),
    restDays: alive ? rest : new Set(),
    state,
    returnedAfterBreak: w.returned,
  };
}

// --- the weekly goal (6.3) -----------------------------------------------------------

/** A goal is a whole number of days, 1..7; anything else becomes the default. */
export function cleanGoalDays(goalDays: number): number {
  if (!Number.isFinite(goalDays)) return DEFAULT_WEEKLY_GOAL_DAYS;
  return Math.min(WEEKLY_GOAL_MAX_DAYS, Math.max(WEEKLY_GOAL_MIN_DAYS, Math.floor(goalDays)));
}

export interface WeekGoalView {
  week: number;
  goalDays: number;
  /** Practice days this week. */
  done: number;
  met: boolean;
  /** Days still to go, 0 once met. */
  remaining: number;
  /** The seven days Monday to Sunday and whether each was a practice day (for the day marks). */
  days: { day: number; practised: boolean }[];
}

/** "2 of 3 days this week". `week` is a local week index (`clock.weekIndex(now)`). */
export function weekGoal(days: ReadonlySet<number>, week: number, goalDays: number, clock: DayClock): WeekGoalView {
  const goal = cleanGoalDays(goalDays);
  const monday = mondayOf(week, clock);
  const marks = Array.from({ length: 7 }, (_, i) => ({ day: monday + i, practised: days.has(monday + i) }));
  const done = marks.filter((m) => m.practised).length;
  return { week, goalDays: goal, done, met: done >= goal, remaining: Math.max(0, goal - done), days: marks };
}

/** "Weeks in a row": consecutive goal weeks up to `thisWeek`. This week not being met yet does not break the run. */
export function weeksInARow(totals: Pick<Totals, 'goalRunWeeks' | 'goalLastWeek'>, thisWeek: number): number {
  if (totals.goalLastWeek === null) return 0;
  return totals.goalLastWeek >= thisWeek - 1 ? count(totals.goalRunWeeks) : 0;
}

// --- badges (6.4) --------------------------------------------------------------------

export const BADGE = {
  firstSteps: 'first-steps',
  firstMix: 'first-mix',
  placed: 'placed',
  firstMastered: 'mastered-1',
  goalMet: 'goal-met',
  welcomeBack: 'welcome-back',
  mockPass: 'mock-pass',
} as const;

export const unitBadge = (unitId: string): string => `unit:${unitId}`;
export const gradeBadge = (gradeId: string): string => `grade:${gradeId}`;
export const masteredBadge = (n: number): string => `mastered-${n}`;
export const goalWeeksBadge = (n: number): string => `weeks-${n}`;
export const steadyBadge = (n: number): string => `steady-${n}`;

/** What the badge rules read. Every figure only ever goes up, so no badge can be taken away. */
export interface BadgeInputs {
  /** Badges already held (usually `Totals.badges`). Always kept. */
  held: readonly string[];
  lessonsComplete: number;
  mixesFinished: number;
  placementDone: boolean;
  /** Ids of units with every lesson complete. */
  completeUnits: readonly string[];
  /** Ids of grades with every lesson complete. */
  completeGrades: readonly string[];
  skillsMastered: number;
  goalWeeksMet: number;
  bestStreakDays: number;
  mockPassed: boolean;
}

/** Every badge earned now, with those already held: sorted, no duplicates. */
export function badgesEarned(view: BadgeInputs): string[] {
  const out = new Set<string>(view.held);
  if (view.lessonsComplete >= 1) out.add(BADGE.firstSteps);
  if (view.mixesFinished >= 1) out.add(BADGE.firstMix);
  if (view.placementDone) out.add(BADGE.placed);
  for (const u of view.completeUnits) out.add(unitBadge(u));
  for (const g of view.completeGrades) out.add(gradeBadge(g));
  if (view.skillsMastered >= 1) out.add(BADGE.firstMastered);
  for (const n of MASTERED_SKILL_BADGE_COUNTS) if (view.skillsMastered >= n) out.add(masteredBadge(n));
  if (view.goalWeeksMet >= 1) out.add(BADGE.goalMet);
  for (const n of GOAL_WEEKS_BADGE_COUNTS) if (view.goalWeeksMet >= n) out.add(goalWeeksBadge(n));
  for (const n of STEADY_BADGE_DAYS) if (view.bestStreakDays >= n) out.add(steadyBadge(n));
  if (view.mockPassed) out.add(BADGE.mockPass);
  return [...out].sort();
}

/** Badges in `next` that `before` did not have, for a one-time "you earned" message. */
export function newBadges(before: readonly string[], next: readonly string[]): string[] {
  const had = new Set(before);
  return next.filter((b) => !had.has(b));
}

// --- folding into Totals ------------------------------------------------------------

/**
 * Brings the motivation fields of `base` up to date with the runs of one window.
 *
 * Streak: the practice days of the window extend the streak held in `base` (see `dayStreak`).
 * Goal weeks: each week of the window with at least `weeklyGoalDays` practice days, and later than
 * `goalLastWeek`, counts once: `goalWeeksMet` +1, `goalRunWeeks` +1 if the week follows the last met
 * week (else 1), and +100 XP. Welcome back is added when a practice day follows 14 or more whole
 * days without one. The badges that follow from these fields are added too; badges that need lessons,
 * mixes, mastered counts or mocks come from `badgesEarned` with the caller's figures.
 *
 * Pure: `base` is not changed. Nothing here can lower a field.
 */
export function foldMotivation(base: Totals, runs: readonly Run[], clock: DayClock): Totals {
  const days = practiceDays(runs, clock);
  const weekOf = weekOfDayFn(clock);
  const list = [...days].sort((a, b) => a - b);

  const walk = walkDays(list.filter((d) => d > (base.streakLastDay ?? -Infinity)), streakBaseOf(base), weekOf);

  const goal = cleanGoalDays(base.weeklyGoalDays);
  const perWeek = new Map<number, number>();
  for (const d of list) {
    const wk = weekOf(d);
    perWeek.set(wk, (perWeek.get(wk) ?? 0) + 1);
  }
  let { goalWeeksMet, goalRunWeeks, goalLastWeek, xp } = base;
  for (const wk of [...perWeek.keys()].sort((a, b) => a - b)) {
    if ((perWeek.get(wk) as number) < goal) continue;
    if (goalLastWeek !== null && wk <= goalLastWeek) continue;
    goalRunWeeks = goalLastWeek === wk - 1 ? goalRunWeeks + 1 : 1;
    goalWeeksMet += 1;
    goalLastWeek = wk;
    xp += XP.weeklyGoal;
  }

  const badges = new Set(base.badges);
  if (walk.returned) badges.add(BADGE.welcomeBack);
  const bestStreakDays = Math.max(base.bestStreakDays, walk.best);
  const out: Totals = {
    ...base,
    xp,
    streakDays: walk.len,
    streakLastDay: walk.last,
    bestStreakDays,
    freezeWeek: walk.freezeWeek,
    freezeUsed: walk.freezeUsed,
    goalWeeksMet,
    goalRunWeeks,
    goalLastWeek,
    badges: [...badges].sort(),
  };
  out.badges = badgesEarned({
    held: out.badges,
    lessonsComplete: 0,
    mixesFinished: 0,
    placementDone: false,
    completeUnits: [],
    completeGrades: [],
    skillsMastered: 0,
    goalWeeksMet,
    bestStreakDays,
    mockPassed: false,
  });
  return out;
}
