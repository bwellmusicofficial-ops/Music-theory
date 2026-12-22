/** What the report runs: the main table, the bigger-course and soft-ordering checks, and the parameter trials. */

import type { Curve } from './forgetting';
import { simLessons } from './content';
import { metricsOf, type Metrics } from './metrics';
import { PERFECT, PROFILES, profile } from './profiles';
import { simulate } from './simulate';

export const DAYS = 98;
export const CURVES: readonly Curve[] = ['exponential', 'power'];

/**
 * A trial of different numbers, or of a different rule. `edits` are exact text replacements made in memory by the
 * report script (to params.ts, or to review.ts when the third entry says so); no file on disk is changed.
 */
export interface Variant {
  id: string;
  label: string;
  edits: readonly (readonly [from: string, to: string, file?: 'review.ts'])[];
}

export const VARIANTS: readonly Variant[] = [
  { id: 'current', label: 'Current numbers', edits: [] },
  {
    id: 'warmup2',
    label: 'Warm-ups ask two questions when that could master the skill (rule change in review.ts)',
    edits: [["'warmup', 1, s);\n  }", "'warmup', confirming(s) ? 2 : 1, s);\n  }", 'review.ts']],
  },
  { id: 'due33', label: 'Due at a third of the half-life (now a half)', edits: [['DUE_FRACTION_OF_HALF_LIFE = 0.5', 'DUE_FRACTION_OF_HALF_LIFE = 0.33']] },
  { id: 'due75', label: 'Due at three quarters of the half-life', edits: [['DUE_FRACTION_OF_HALF_LIFE = 0.5', 'DUE_FRACTION_OF_HALF_LIFE = 0.75']] },
  { id: 'first1', label: 'First half-life 1 day (now 2)', edits: [['success: 2, shaky: 1', 'success: 1, shaky: 1']] },
  { id: 'first3', label: 'First half-life 3 days', edits: [['success: 2, shaky: 1', 'success: 3, shaky: 1']] },
  { id: 'master8', label: 'Mastered at half-life 8 (now 16)', edits: [['minHalfLifeDays: 16', 'minHalfLifeDays: 8']] },
  { id: 'master32', label: 'Mastered at half-life 32', edits: [['minHalfLifeDays: 16', 'minHalfLifeDays: 32']] },
  { id: 'budget420', label: 'Mix of 7 minutes (now 5)', edits: [['MIX_BUDGET_SECONDS = 300', 'MIX_BUDGET_SECONDS = 420']] },
  { id: 'confirm85', label: 'Confirming sitting needs 0.85 (now 0.9)', edits: [['minSessionQuality: 0.9', 'minSessionQuality: 0.85']] },
];

export const VARIANT_PROFILES = ['keen', 'regular', 'slow'] as const;

export interface Job {
  /** Which table the result belongs to. */
  group: 'main' | 'trial' | 'course' | 'wait' | 'perfect';
  variant: string;
  curve: Curve;
  profile: string;
  seed: number;
}

export interface JobResult extends Job {
  metrics: Metrics;
}

export function allJobs(): Job[] {
  const jobs: Job[] = [];
  const push = (group: Job['group'], variant: string, curve: Curve, id: string, seeds: number) => {
    for (let seed = 1; seed <= seeds; seed++) jobs.push({ group, variant, curve, profile: id, seed });
  };
  for (const curve of CURVES) for (const p of PROFILES) push('main', 'current', curve, p.id, 3);
  for (const v of VARIANTS) for (const curve of CURVES) for (const id of VARIANT_PROFILES) push('trial', v.id, curve, id, 2);
  for (const id of ['keen', 'regular']) push('course', 'current', 'exponential', id, 3);
  for (const id of ['daily', 'keen']) push('wait', 'current', 'exponential', id, 3);
  for (const v of ['current', 'warmup2']) for (const id of ['daily', 'keen', 'regular']) push('perfect', v, 'exponential', id, 1);
  return jobs;
}

let live: ReturnType<typeof simLessons> | undefined;
let whole: ReturnType<typeof simLessons> | undefined;

export function runJob(job: Job): JobResult {
  const lessons = job.group === 'course' ? (whole ??= simLessons(false)) : (live ??= simLessons());
  const who = profile(job.profile);
  const learner =
    job.group === 'wait' ? { ...who, waitsForBacklog: true } : job.group === 'perfect' ? { ...who, ability: PERFECT, quitChance: 0 } : who;
  const result = simulate(learner, {
    days: DAYS,
    curve: job.curve,
    lessons,
    seed: job.seed * 7919,
  });
  return { ...job, metrics: metricsOf(result) };
}
