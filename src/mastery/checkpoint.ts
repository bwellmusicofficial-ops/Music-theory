/**
 * Checkpoints (docs/mastery-and-retention.md, section 8.1): the skill states and
 * totals as of a settled time, so old answers can drop away. The current model
 * is the checkpoint plus every answer at or after `settledThrough`.
 *
 * Pure and deterministic; time and the day clock are passed in.
 *
 * Why `settle` may stop earlier than asked: the model groups answers into
 * sessions (30 minute gaps) and applies the daily XP cap per local day. To make
 * "settle, then fold the rest" give exactly the same result as folding
 * everything at once, a checkpoint must not cut through a session, a run, or a
 * local day. `settle(before)` therefore settles up to the latest such point at
 * or before `before`. Callers that must settle up to a given answer (the device
 * about to trim old attempts) must read `settledThrough` from the result.
 */

import { applyEvidence, attemptKey, attemptTime, mockEvidence, runsOf, sessionSpansOf, strengthAt } from './model';
import { DEFAULT_WEEKLY_GOAL_DAYS, XP } from './params';
import type {
  AttemptEvent,
  Checkpoint,
  DayClock,
  Evidence,
  LearnerModel,
  MockEvidenceInput,
  ModelOptions,
  Run,
  Side,
  SkillState,
  Totals,
} from './types';

// --- construction ------------------------------------------------------------------

export function emptyTotals(): Totals {
  return {
    xp: 0,
    streakDays: 0,
    streakLastDay: null,
    bestStreakDays: 0,
    goalWeeksMet: 0,
    goalRunWeeks: 0,
    goalLastWeek: null,
    weeklyGoalDays: DEFAULT_WEEKLY_GOAL_DAYS,
    badges: [],
    placementAt: null,
  };
}

export function emptyCheckpoint(): Checkpoint {
  return { version: 1, settledThrough: 0, skills: {}, totals: emptyTotals() };
}

function cloneTotals(t: Totals): Totals {
  return { ...t, badges: [...t.badges] };
}

function cmp(a: string | number, b: string | number): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Plain record with own keys in sorted order (safe for any skill id, including "__proto__"). */
function toRecord(map: ReadonlyMap<string, SkillState>): Record<string, SkillState> {
  return Object.fromEntries([...map.entries()].sort((a, b) => cmp(a[0], b[0])));
}

function toMap(rec: Readonly<Record<string, SkillState>>): Map<string, SkillState> {
  return new Map(Object.entries(rec));
}

// --- XP from runs ------------------------------------------------------------------

/** XP for one run before the daily cap: right first time 10, after the hint 6, wrong 3. */
export function runXp(run: Run): number {
  if (run.first.correct) return XP.rightFirstTime;
  return run.second?.correct ? XP.rightAfterHint : XP.wrong;
}

// --- folding -----------------------------------------------------------------------

function mockKey(m: MockEvidenceInput): string {
  const skills = m.skills.map((s) => `${s.skill}:${s.correct}/${s.total}`).sort();
  return `${m.at}|${skills.join(',')}`;
}

function compareEvidence(a: Evidence, b: Evidence): number {
  return cmp(a.at, b.at) || cmp(a.skill, b.skill) || cmp(a.quality, b.quality) || cmp(a.runs, b.runs);
}

/**
 * Folds every answer and mock result with `lo <= at < hi` into the base
 * checkpoint's skills and XP. Answers outside the window are ignored.
 * Exact duplicates (answers with the same database key, mocks with the same
 * time and tallies) are counted once.
 */
function foldWindow(
  base: Checkpoint,
  attempts: readonly AttemptEvent[],
  mocks: readonly MockEvidenceInput[],
  lo: number,
  hi: number,
  opts: ModelOptions,
  clock: DayClock,
): { skills: Map<string, SkillState>; totals: Totals } {
  const skills = toMap(base.skills);
  const totals = cloneTotals(base.totals);

  const inWindow = attempts.filter((a) => {
    const t = attemptTime(a);
    return t >= lo && t < hi;
  });
  const runs = runsOf(inWindow);
  const spans = sessionSpansOf(runs, opts);

  const seenMocks = new Set<string>();
  const mockEvents: Evidence[] = [];
  for (const m of mocks) {
    if (!(m.at >= lo && m.at < hi)) continue;
    const key = mockKey(m);
    if (seenMocks.has(key)) continue;
    seenMocks.add(key);
    mockEvents.push(...mockEvidence(m));
  }

  // XP per run, with the daily cap per skill. Whole local days sit on one side of a checkpoint,
  // so counting inside the window is exact.
  const perSkillDay = new Map<string, number>();
  for (const run of runs) {
    const key = `${run.skill}\u0000${clock.dayIndex(run.at)}`;
    const n = perSkillDay.get(key) ?? 0;
    perSkillDay.set(key, n + 1);
    totals.xp += n >= XP.softCapRuns ? XP.softCapXp : runXp(run);
  }

  const events = [...spans.map((s) => ({ skill: s.skill, at: s.at, quality: s.quality, runs: s.runs })), ...mockEvents].sort(
    compareEvidence,
  );
  for (const ev of events) {
    const before = skills.get(ev.skill);
    const after = applyEvidence(before, ev);
    if ((before?.masteredAt ?? null) === null && after.masteredAt !== null) totals.xp += XP.firstMastered;
    skills.set(ev.skill, after);
  }
  return { skills, totals };
}

/** The model now: the checkpoint plus every answer from `settledThrough` up to and including `now`. */
export function currentModel(
  cp: Checkpoint,
  attempts: readonly AttemptEvent[],
  mocks: readonly MockEvidenceInput[],
  opts: ModelOptions,
  clock: DayClock,
  now: number,
): LearnerModel {
  const hi = Number.isFinite(now) ? Math.floor(now) + 1 : Infinity;
  const { skills, totals } = foldWindow(cp, attempts, mocks, cp.settledThrough, hi, opts, clock);
  return { skills: toRecord(skills), totals, settledThrough: cp.settledThrough };
}

/** Earliest ms of the local day containing `ms`, searching no earlier than `lo`. */
function dayStart(ms: number, lo: number, clock: DayClock): number {
  const day = clock.dayIndex(ms);
  let a = Math.floor(lo);
  let b = Math.floor(ms);
  if (clock.dayIndex(a) === day) return a;
  // invariant: dayIndex(a) < day, dayIndex(b) === day
  while (b - a > 1) {
    const mid = a + Math.floor((b - a) / 2);
    if (clock.dayIndex(mid) === day) b = mid;
    else a = mid;
  }
  return b;
}

/**
 * Folds answers older than `before` into the checkpoint and moves `settledThrough`
 * forward (never back). Stops at the latest point at or before `before` that cuts
 * through no session, run or local day (see the header), so the result's
 * `settledThrough` can be earlier than `before`. If nothing can be settled the
 * checkpoint is returned unchanged.
 */
export function settle(
  cp: Checkpoint,
  attempts: readonly AttemptEvent[],
  mocks: readonly MockEvidenceInput[],
  before: number,
  opts: ModelOptions,
  clock: DayClock,
): Checkpoint {
  const lo = cp.settledThrough;
  if (!Number.isFinite(before) || before <= lo) return cp;

  const usable = attempts.filter((a) => attemptTime(a) >= lo);
  const spans = sessionSpansOf(runsOf(usable), opts);

  let cut = Math.floor(before);
  for (;;) {
    cut = dayStart(cut, lo, clock);
    let lowered = false;
    for (const s of spans) {
      if (s.start < cut && cut <= s.at) {
        cut = s.start;
        lowered = true;
      }
    }
    if (!lowered) break;
  }
  if (cut <= lo) return cp;

  const { skills, totals } = foldWindow(cp, attempts, mocks, lo, cut, opts, clock);
  return { version: 1, settledThrough: cut, skills: toRecord(skills), totals };
}

// --- merging -----------------------------------------------------------------------

/** Brings one side up to `T`, leaving out answers the other side's checkpoint already holds. */
function bringUp(
  side: Side,
  other: Side,
  T: number,
  opts: ModelOptions,
  clock: DayClock,
): { skills: Map<string, SkillState>; totals: Totals } {
  const lo = side.checkpoint.settledThrough;
  if (lo >= T) return { skills: toMap(side.checkpoint.skills), totals: cloneTotals(side.checkpoint.totals) };

  const otherSettled = other.checkpoint.settledThrough;
  const otherKeys = new Set(other.attempts.map(attemptKey));
  const attempts = side.attempts.filter((a) => !(attemptTime(a) < otherSettled && otherKeys.has(attemptKey(a))));
  const otherMocks = new Set(other.mocks.map(mockKey));
  const mocks = side.mocks.filter((m) => !(m.at < otherSettled && otherMocks.has(mockKey(m))));
  return foldWindow(side.checkpoint, attempts, mocks, lo, T, opts, clock);
}

/** Total order used to choose between two states of one skill: stronger at `T` first. */
function compareStates(a: SkillState, b: SkillState, T: number): number {
  return (
    cmp(strengthAt(b, T), strengthAt(a, T)) ||
    cmp(b.halfLifeDays, a.halfLifeDays) ||
    cmp(b.lastAt, a.lastAt) ||
    cmp(b.accuracy, a.accuracy) ||
    cmp(b.sessions, a.sessions) ||
    cmp(a.lapses, b.lapses) ||
    cmp(a.source, b.source) ||
    cmp(a.masteredAt ?? Infinity, b.masteredAt ?? Infinity)
  );
}

function mergeSkill(a: SkillState | undefined, b: SkillState | undefined, T: number): SkillState {
  if (!a) return { ...(b as SkillState) };
  if (!b) return { ...a };
  const chosen = compareStates(a, b, T) <= 0 ? a : b;
  const mastered = [a.masteredAt, b.masteredAt].filter((m): m is number => m !== null);
  return {
    ...chosen,
    masteredAt: mastered.length ? Math.min(...mastered) : null,
    sessions: Math.max(a.sessions, b.sessions),
    lapses: Math.max(a.lapses, b.lapses),
  };
}

function mergeTotals(a: Totals, b: Totals): Totals {
  const streakFrom = cmp(a.streakLastDay ?? -Infinity, b.streakLastDay ?? -Infinity) || cmp(a.streakDays, b.streakDays);
  const streak = streakFrom >= 0 ? a : b;
  const runFrom = cmp(a.goalLastWeek ?? -Infinity, b.goalLastWeek ?? -Infinity) || cmp(a.goalRunWeeks, b.goalRunWeeks);
  const goalRun = runFrom >= 0 ? a : b;
  const placements = [a.placementAt, b.placementAt].filter((p): p is number => p !== null);
  // A learner's chosen goal beats the default; two different choices keep the larger.
  const goalDays =
    a.weeklyGoalDays === b.weeklyGoalDays
      ? a.weeklyGoalDays
      : a.weeklyGoalDays === DEFAULT_WEEKLY_GOAL_DAYS
        ? b.weeklyGoalDays
        : b.weeklyGoalDays === DEFAULT_WEEKLY_GOAL_DAYS
          ? a.weeklyGoalDays
          : Math.max(a.weeklyGoalDays, b.weeklyGoalDays);
  return {
    xp: a.xp + b.xp,
    streakDays: streak.streakDays,
    streakLastDay: streak.streakLastDay,
    bestStreakDays: Math.max(a.bestStreakDays, b.bestStreakDays, streak.streakDays),
    ...(streak.freezeWeek !== undefined || streak.freezeUsed !== undefined
      ? { freezeWeek: streak.freezeWeek ?? null, freezeUsed: streak.freezeUsed ?? 0 }
      : {}),
    goalWeeksMet: Math.max(a.goalWeeksMet, b.goalWeeksMet),
    goalRunWeeks: goalRun.goalRunWeeks,
    goalLastWeek: goalRun.goalLastWeek,
    weeklyGoalDays: goalDays,
    badges: [...new Set([...a.badges, ...b.badges])].sort(),
    placementAt: placements.length ? Math.min(...placements) : null,
  };
}

/**
 * Guest merge (8.1). Both sides are brought up to the later settled point by
 * folding their own answers; then per skill the state that is stronger at that
 * point is kept (earliest `masteredAt` wins, sessions and lapses take the larger),
 * XP is added, best streak and weeks met take the larger, badges are joined.
 * Commutative. Never lowers a skill or a total.
 *
 * Not counting an answer twice: an answer present on both sides is folded by
 * only one of them when the other's checkpoint already holds it. XP already
 * inside both checkpoints cannot be told apart, so two checkpoints built from
 * the same answers would add that XP twice; the merge is meant for sides with
 * different answers (a guest device and an account).
 */
export function mergeCheckpoints(a: Side, b: Side, opts: ModelOptions, clock: DayClock): Checkpoint {
  const T = Math.max(a.checkpoint.settledThrough, b.checkpoint.settledThrough);
  const left = bringUp(a, b, T, opts, clock);
  const right = bringUp(b, a, T, opts, clock);
  const skills = new Map<string, SkillState>();
  for (const key of new Set([...left.skills.keys(), ...right.skills.keys()])) {
    skills.set(key, mergeSkill(left.skills.get(key), right.skills.get(key), T));
  }
  return { version: 1, settledThrough: T, skills: toRecord(skills), totals: mergeTotals(left.totals, right.totals) };
}

