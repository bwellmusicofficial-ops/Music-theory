/**
 * The mastery checkpoint as the account keeps it (migration 0007, docs/mastery-and-retention.md 8.1).
 *
 * Two different ways of combining checkpoints, used for different things:
 *
 *  - `reconcileCheckpoints(stored, incoming)`: two checkpoints of the SAME learner's history (this device's copy of
 *    the account and the account's own). The later settled point is kept and nothing goes down (XP, best streak,
 *    weeks met, badges, the earliest mastered time of each skill, the earliest placement); a skill is never
 *    dropped; the weekly goal is the incoming one (the learner's latest choice). XP is NOT added: both copies hold
 *    the same answers. This is exactly what the database trigger in 0007 does, so device and account agree;
 *    `src/db/mastery-migration.test.ts` runs both on the same cases.
 *  - `mergeCheckpoints` (src/mastery/checkpoint.ts): a guest device joining an account. Two different histories,
 *    so XP IS added. Used once, by the guest merge in the engine.
 *
 * Pure. No account words or paths in here.
 */
import type { Checkpoint, SkillState, Totals } from '@/mastery/types';
import type { CheckpointWire } from './wire';

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function skillOf(s: SkillState): SkillState {
  return {
    skill: s.skill,
    halfLifeDays: s.halfLifeDays,
    accuracy: s.accuracy,
    lastAt: s.lastAt,
    sessions: s.sessions,
    lapses: s.lapses,
    masteredAt: s.masteredAt,
    source: s.source,
  };
}

/**
 * The checkpoint in one canonical form: skills sorted by id with their fields in a fixed order, badges sorted and
 * unique, and the freeze fields as the database stores them (both absent, or `freezeUsed` with `freezeWeek`).
 */
export function normaliseCheckpoint(cp: Checkpoint | CheckpointWire): Checkpoint {
  const t = cp.totals;
  const totals: Totals = {
    xp: t.xp,
    streakDays: t.streakDays,
    streakLastDay: t.streakLastDay,
    bestStreakDays: t.bestStreakDays,
    goalWeeksMet: t.goalWeeksMet,
    goalRunWeeks: t.goalRunWeeks,
    goalLastWeek: t.goalLastWeek,
    weeklyGoalDays: t.weeklyGoalDays,
    badges: [...new Set(t.badges)].sort(),
    placementAt: t.placementAt,
  };
  if (t.freezeUsed !== undefined || t.freezeWeek !== undefined) {
    totals.freezeWeek = t.freezeWeek ?? null;
    totals.freezeUsed = t.freezeUsed ?? 0;
  }
  const skills = Object.fromEntries(
    Object.entries(cp.skills)
      .sort((a, b) => cmp(a[0], b[0]))
      .map(([k, s]) => [k, skillOf(s)]),
  );
  return { version: 1, settledThrough: cp.settledThrough, skills, totals };
}

export function sameCheckpoint(a: Checkpoint | null, b: Checkpoint | null): boolean {
  if (a === null || b === null) return a === b;
  return JSON.stringify(normaliseCheckpoint(a)) === JSON.stringify(normaliseCheckpoint(b));
}

/** Nothing worth storing: no skills, no XP, no badges, no placement, no streak, default goal. */
export function isEmptyCheckpoint(cp: Checkpoint, defaultGoalDays = 3): boolean {
  const t = cp.totals;
  return (
    Object.keys(cp.skills).length === 0 && t.xp === 0 && t.badges.length === 0 && t.placementAt === null &&
    t.bestStreakDays === 0 && t.streakDays === 0 && t.goalWeeksMet === 0 && t.weeklyGoalDays === defaultGoalDays
  );
}

const minOrNull = (a: number | null, b: number | null) => (a === null ? b : b === null ? a : Math.min(a, b));

/** The account's rule for two checkpoints of one history (see the header). Same result as the 0007 trigger. */
export function reconcileCheckpoints(stored: Checkpoint, incoming: Checkpoint): Checkpoint {
  const old = normaliseCheckpoint(stored);
  const neu = normaliseCheckpoint(incoming);
  const [base, other] = neu.settledThrough < old.settledThrough ? [old, neu] : [neu, old];

  const skills: Record<string, SkillState> = { ...base.skills };
  for (const [k, s] of Object.entries(other.skills)) {
    const mine = skills[k];
    if (!mine) skills[k] = s;
    else if (s.masteredAt !== null && (mine.masteredAt === null || s.masteredAt < mine.masteredAt)) {
      skills[k] = { ...mine, masteredAt: s.masteredAt };
    }
  }
  const totals: Totals = {
    ...base.totals,
    xp: Math.max(old.totals.xp, neu.totals.xp),
    bestStreakDays: Math.max(old.totals.bestStreakDays, neu.totals.bestStreakDays),
    goalWeeksMet: Math.max(old.totals.goalWeeksMet, neu.totals.goalWeeksMet),
    badges: [...old.totals.badges, ...neu.totals.badges],
    placementAt: minOrNull(old.totals.placementAt, neu.totals.placementAt),
    weeklyGoalDays: neu.totals.weeklyGoalDays,
  };
  return normaliseCheckpoint({ version: 1, settledThrough: base.settledThrough, skills, totals });
}
