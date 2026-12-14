/**
 * The Daily Mix player: shared types (docs/mastery-and-retention.md, 4.4 to 4.6 and 9).
 *
 * A mix is saved on the device by `useMixProgress` (src/mastery/hooks.ts) as `{ day, seed, position, plan }`.
 * The store keeps unknown fields on `plan`, so the player adds a `session` record to it: how each question
 * went, and what the learner's skills looked like when the mix began. That is what lets a half-done mix pick up
 * where it stopped, and the end screen say what improved, even after a reload.
 */

import type { MixPlan } from '../mastery/types';

/** How one question ended. 'dropped' is a question skipped because the skill went wrong twice in a row (4.4). */
export type MixOutcome = 'first' | 'hinted' | 'missed' | 'skipped' | 'dropped';

/** A skill as it was when the mix began: just what "got stronger" is measured against. */
export interface SkillBefore {
  halfLifeDays: number;
  masteredAt: number | null;
}

export interface SessionRecord {
  /** Epoch ms the mix was started. */
  startedAt: number;
  /** Epoch ms the last question was left, or null while it is still going. */
  finishedAt: number | null;
  /** One entry per plan item: null while still to come. */
  outcomes: (MixOutcome | null)[];
  /** Total XP when the mix began. */
  xpBefore: number;
  /** State of each skill in the mix when it began; absent for a skill the model had not seen. */
  before: Record<string, SkillBefore>;
}

/** A plan with its session record attached (what is stored). */
export type PlanWithSession = MixPlan & { session?: SessionRecord };

const OUTCOMES: readonly string[] = ['first', 'hinted', 'missed', 'skipped', 'dropped'];

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/** Checks a stored session record against the plan it came with. Null when it is missing or does not fit. */
export function parseSessionRecord(raw: unknown, itemCount: number): SessionRecord | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (!isFiniteNumber(r.startedAt) || !(r.finishedAt === null || isFiniteNumber(r.finishedAt)) || !isFiniteNumber(r.xpBefore)) {
    return null;
  }
  if (!Array.isArray(r.outcomes) || r.outcomes.length !== itemCount) return null;
  if (!r.outcomes.every((o) => o === null || (typeof o === 'string' && OUTCOMES.includes(o)))) return null;
  if (typeof r.before !== 'object' || r.before === null || Array.isArray(r.before)) return null;
  const before: Record<string, SkillBefore> = {};
  for (const [skill, v] of Object.entries(r.before)) {
    if (typeof v !== 'object' || v === null) return null;
    const s = v as Record<string, unknown>;
    if (!isFiniteNumber(s.halfLifeDays) || !(s.masteredAt === null || isFiniteNumber(s.masteredAt))) return null;
    before[skill] = { halfLifeDays: s.halfLifeDays, masteredAt: s.masteredAt };
  }
  return {
    startedAt: r.startedAt,
    finishedAt: r.finishedAt,
    outcomes: r.outcomes as (MixOutcome | null)[],
    xpBefore: r.xpBefore,
    before,
  };
}
