/**
 * Building a mix from what the device holds: the one place that wires `buildDailyMix` to the site's own
 * generators, the learner's settings and clock. Used by the player and by the home card.
 */

import type { GeneratorRegistry } from '../lesson/contracts';
import type { Lesson } from '../lesson/schema';
import { buildDailyMix } from '../mastery/review';
import { localDayClock } from '../mastery/store';
import type { LearnerModelState } from '../mastery/hooks';
import type { Terminology } from '../engine/types';
import type { MixMode, MixPlan, SkillState } from '../mastery/types';
import type { SessionRecord } from './types';

export interface PlanInput {
  learner: Pick<LearnerModelState, 'model' | 'attempts' | 'opts' | 'now'>;
  /** Reviewed lessons in curriculum order (see `lessons.server.ts`). */
  lessons: readonly Lesson[];
  completedLessonIds: ReadonlySet<string>;
  terminology: Terminology;
  /** The generators the plan may draw from (see `planMixLoading` in modules.ts for loading them on demand). */
  generators: GeneratorRegistry;
  mode?: MixMode;
  /** Same value on reload; a new one for another round. */
  seed?: number;
}

/** The day's plan. Pure given its input, so the same on every reload. */
export function planMix(input: PlanInput): MixPlan {
  return buildDailyMix({
    now: input.learner.now,
    seed: input.seed ?? 0,
    mode: input.mode ?? 'daily',
    clock: localDayClock,
    opts: input.learner.opts,
    model: input.learner.model,
    attempts: input.learner.attempts,
    lessons: input.lessons,
    completedLessonIds: input.completedLessonIds,
    generators: input.generators,
    terminology: input.terminology,
  });
}

/** A seed for a round that is not the day's first, so its fresh questions differ from the last round's. */
export function roundSeed(now: number): number {
  return Math.floor(now / 1000) % 2_147_483_647;
}

/** What a new session record holds: the state of the mix's skills before the first answer. */
export function newSessionRecord(plan: MixPlan, skills: Readonly<Record<string, SkillState>>, xp: number, now: number): SessionRecord {
  const before: SessionRecord['before'] = {};
  for (const item of plan.items) {
    const s = skills[item.skill];
    if (s && !before[item.skill]) before[item.skill] = { halfLifeDays: s.halfLifeDays, masteredAt: s.masteredAt };
  }
  return { startedAt: now, finishedAt: null, outcomes: plan.items.map(() => null), xpBefore: xp, before };
}
