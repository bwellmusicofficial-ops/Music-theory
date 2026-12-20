/**
 * A `public.mastery_checkpoints` row (0007) as the device's Checkpoint, and back. Times in the row's own columns are
 * timestamptz (a Date from Postgres, an ISO string from PostgREST); times inside `skills` are already milliseconds.
 */
import type { Checkpoint, SkillState, Totals } from '@/mastery/types';
import { normaliseCheckpoint } from '@/sync/checkpoint';
import type { CheckpointSnapshotWire } from '@/sync/wire';

const ms = (v: unknown): number => (v instanceof Date ? v.getTime() : Date.parse(String(v)));
const msOrNull = (v: unknown): number | null => (v === null || v === undefined ? null : ms(v));
const num = (v: unknown): number => Number(v);
const numOrNull = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

export const CHECKPOINT_COLUMNS =
  'settled_through, skills, xp, streak_days, streak_last_day, best_streak_days, freeze_week, freeze_used, goal_weeks_met, goal_run_weeks, goal_last_week, weekly_goal_days, badges, placement_at, revision';

export function checkpointFromRow(row: Record<string, unknown>): CheckpointSnapshotWire {
  const totals: Totals = {
    xp: num(row.xp),
    streakDays: num(row.streak_days),
    streakLastDay: numOrNull(row.streak_last_day),
    bestStreakDays: num(row.best_streak_days),
    goalWeeksMet: num(row.goal_weeks_met),
    goalRunWeeks: num(row.goal_run_weeks),
    goalLastWeek: numOrNull(row.goal_last_week),
    weeklyGoalDays: num(row.weekly_goal_days),
    badges: Array.isArray(row.badges) ? row.badges.map(String) : [],
    placementAt: msOrNull(row.placement_at),
  };
  if (row.freeze_used !== null && row.freeze_used !== undefined) {
    totals.freezeUsed = num(row.freeze_used);
    totals.freezeWeek = numOrNull(row.freeze_week);
  }
  const skills = (typeof row.skills === 'string' ? JSON.parse(row.skills) : row.skills) as Record<string, SkillState>;
  const cp: Checkpoint = normaliseCheckpoint({ version: 1, settledThrough: ms(row.settled_through), skills: skills ?? {}, totals });
  return { checkpoint: cp, revision: num(row.revision) };
}
