// @vitest-environment node
/**
 * Smoke test for the mastery simulation: it runs against the real model, mix and lessons, and the promises
 * that must hold whatever the numbers are tuned to. The full report is `node scripts/mastery-sim-report.mjs`.
 */
import { simLessons } from './content';
import { addMetrics, metricsOf } from './metrics';
import { profile } from './profiles';
import { simulate } from './simulate';

const lessons = simLessons();
const run = (id: string, seed = 11) => simulate(profile(id), { days: 35, curve: 'exponential', lessons, seed });

describe('mastery simulation', () => {
  const daily = run('daily');
  const guesser = run('guesser');

  it('plays learners through lessons and mixes', () => {
    for (const r of [daily, guesser]) {
      expect(r.lessonsCompleted).toBeGreaterThan(5);
      expect(r.mixes.filter((m) => m.answered > 0).length).toBeGreaterThan(10);
    }
    expect(Object.values(daily.skills).some((s) => s.masteredDay !== null)).toBe(true);
  });

  it('never plans a mix over its time budget', () => {
    for (const m of [...daily.mixes, ...guesser.mixes]) expect(m.plannedSeconds).toBeLessThanOrEqual(m.budgetSeconds);
  });

  it('never calls a skill mastered within about a week of first meeting it', () => {
    for (const r of [daily, guesser]) {
      for (const s of Object.values(r.skills)) {
        // 1 + 2 + 4 days of spacing at the least; counted in calendar days, so allow one for time of day.
        if (s.masteredDay !== null) expect(s.masteredDay - s.introducedDay).toBeGreaterThanOrEqual(6);
      }
    }
  });

  it('keeps strength and recall within 0 to 1', () => {
    for (const s of daily.samples) {
      for (const v of [s.strength, s.predicted, s.truth]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
  });

  it('gives the same result for the same seed', () => {
    expect(run('keen', 5)).toEqual(run('keen', 5));
  });

  it('adds up results from several learners', () => {
    const a = metricsOf(daily);
    const b = metricsOf(guesser);
    const sum = addMetrics([a, b]);
    expect(sum.runs).toBe(2);
    expect(sum.answers).toBe(daily.attempts + guesser.attempts);
    expect(sum.daysToMaster).toHaveLength(a.daysToMaster.length + b.daysToMaster.length);
    expect(sum.strength[4]!.n).toBe(a.strength[4]!.n + b.strength[4]!.n);
  });
});
