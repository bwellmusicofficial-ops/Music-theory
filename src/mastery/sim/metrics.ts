/** Boils a `SimResult` down to counts that can be added up across learners, and adds them up. Pure. */

import type { SimResult } from './simulate';

/** A skill must have been met at least this long before the end to count towards "what share got mastered". */
export const FOLLOW_UP_DAYS = 28;
export const MILESTONE_DAYS = [7, 14, 21, 28, 56] as const;
export const BUCKETS = 5;

export interface Bucket {
  n: number;
  model: number;
  truth: number;
}

export interface Metrics {
  runs: number;
  activeDays: number;
  lessonsCompleted: number;
  lessonsAvailable: number;
  answers: number;
  /** Skills mastered by each of MILESTONE_DAYS, then by the end, summed over runs. */
  masteredBy: number[];
  skillsMet: number;
  followed: number;
  followedMastered: number;
  daysToMaster: number[];
  sessionsToMaster: number[];
  recall30: number[];
  mixDays: number;
  /** Planned seconds and questions of each mix that had questions. */
  mixSeconds: number[];
  mixQuestions: number[];
  overBudget: number;
  caughtUpDays: number;
  newLearnerDays: number;
  nothingAvailableDays: number;
  /** Ready mixes, and those with the backlog flag, in weeks 1-4, 5-8 and 9 onwards. */
  readyByPhase: number[];
  backlogByPhase: number[];
  dueAsked: number;
  dueRight: number;
  dropped: number;
  fixups: number;
  strengthN: number;
  strengthAbsError: number;
  strengthBias: number;
  strength: Bucket[];
  /** Predicted recall against the share of first tries that were right. */
  calibration: Bucket[];
  masteredSamples: number;
  masteredForgotten: number;
  masteredTruth: number;
  practiceDays: number;
  weeks: number;
  goalWeeks: number;
  finishedMixDays: number;
  finishedMixNotCounted: number;
  /** Finished-mix days that would still not count if a practice day were 8, or 5, questions. */
  notCountedAt8: number;
  notCountedAt5: number;
  bestStreak: number[];
  xp: number[];
}

const buckets = (): Bucket[] => Array.from({ length: BUCKETS }, () => ({ n: 0, model: 0, truth: 0 }));

function addToBucket(list: Bucket[], model: number, truth: number): void {
  const b = list[Math.min(BUCKETS - 1, Math.floor(model * BUCKETS))]!;
  b.n += 1;
  b.model += model;
  b.truth += truth;
}

export function metricsOf(r: SimResult): Metrics {
  const skills = Object.values(r.skills);
  const mastered = skills.filter((s) => s.masteredDay !== null);
  const followed = skills.filter((s) => s.introducedDay <= r.days - FOLLOW_UP_DAYS);
  const ready = r.mixes.filter((x) => x.questions > 0);
  const phase = (day: number) => (day < 28 ? 0 : day < 56 ? 1 : 2);
  const phases = (list: typeof ready) => [0, 1, 2].map((p) => list.filter((x) => phase(x.day) === p).length);
  const sum = (f: (x: (typeof r.mixes)[number]) => number) => r.mixes.reduce((n, x) => n + f(x), 0);

  const strength = buckets();
  const calibration = buckets();
  let absError = 0;
  let bias = 0;
  for (const s of r.samples) {
    addToBucket(strength, s.strength, s.truth);
    absError += Math.abs(s.strength - s.truth);
    bias += s.strength - s.truth;
  }
  for (const c of r.calibration) addToBucket(calibration, c.predicted, c.right ? 1 : 0);
  const masteredSamples = r.samples.filter((s) => s.mastered);

  return {
    runs: 1,
    activeDays: r.activeDays,
    lessonsCompleted: r.lessonsCompleted,
    lessonsAvailable: r.lessonsAvailable,
    answers: r.attempts,
    masteredBy: [...MILESTONE_DAYS, r.days].map((d) => mastered.filter((s) => s.masteredDay! < d).length),
    skillsMet: skills.length,
    followed: followed.length,
    followedMastered: followed.filter((s) => s.masteredDay !== null).length,
    daysToMaster: mastered.map((s) => s.masteredDay! - s.introducedDay),
    sessionsToMaster: mastered.map((s) => s.sessionsToMaster!),
    recall30: mastered.map((s) => s.recall30!),
    mixDays: r.mixes.length,
    mixSeconds: ready.map((x) => x.plannedSeconds),
    mixQuestions: ready.map((x) => x.questions),
    overBudget: ready.filter((x) => x.plannedSeconds > x.budgetSeconds).length,
    caughtUpDays: r.mixes.filter((x) => x.status === 'all-caught-up').length,
    newLearnerDays: r.mixes.filter((x) => x.status === 'new-learner').length,
    nothingAvailableDays: r.mixes.filter((x) => x.status === 'nothing-available').length,
    readyByPhase: phases(ready),
    backlogByPhase: phases(ready.filter((x) => x.backlog)),
    dueAsked: sum((x) => x.dueAsked),
    dueRight: sum((x) => x.dueFirstRight),
    dropped: sum((x) => x.dropped),
    fixups: sum((x) => x.fixups),
    strengthN: r.samples.length,
    strengthAbsError: absError,
    strengthBias: bias,
    strength,
    calibration,
    masteredSamples: masteredSamples.length,
    masteredForgotten: masteredSamples.filter((s) => s.truth < 0.5).length,
    masteredTruth: masteredSamples.reduce((n, s) => n + s.truth, 0),
    practiceDays: r.practiceDays,
    weeks: r.weeks,
    goalWeeks: r.goalWeeksMet,
    finishedMixDays: r.finishedMixDays,
    finishedMixNotCounted: r.finishedMixNotCounted,
    notCountedAt8: r.mixes.filter((x) => x.questions > 0 && !x.quit && x.runs < 8).length,
    notCountedAt5: r.mixes.filter((x) => x.questions > 0 && !x.quit && x.runs < 5).length,
    bestStreak: [r.bestStreak],
    xp: [r.xp],
  };
}

export function addMetrics(list: readonly Metrics[]): Metrics {
  if (list.length === 0) throw new Error('nothing to add up');
  const add = (a: unknown, b: unknown): unknown => {
    if (typeof a === 'number') return a + (b as number);
    if (Array.isArray(a)) {
      const other = b as unknown[];
      // Samples are joined; fixed-length tallies are added position by position.
      return a.map((v, i) => add(v, other[i]));
    }
    return Object.fromEntries(Object.entries(a as object).map(([k, v]) => [k, add(v, (b as Record<string, unknown>)[k])]));
  };
  const SAMPLES = ['daysToMaster', 'sessionsToMaster', 'recall30', 'mixSeconds', 'mixQuestions', 'bestStreak', 'xp'] as const;
  return list.reduce((total, next) => {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(total) as (keyof Metrics)[]) {
      out[key] = (SAMPLES as readonly string[]).includes(key)
        ? [...(total[key] as number[]), ...(next[key] as number[])]
        : add(total[key], next[key]);
    }
    return out as unknown as Metrics;
  });
}

export function quantile(values: readonly number[], q: number): number {
  if (values.length === 0) return NaN;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))]!;
}

export const mean = (v: readonly number[]): number => (v.length === 0 ? NaN : v.reduce((n, x) => n + x, 0) / v.length);
