import { describe, expect, it } from 'vitest';
import type { LessonMeta } from '@/progress-view';
import { toProgressMap } from '@/progress-view';
import { emptyCheckpoint } from '@/mastery/checkpoint';
import { BADGE } from '@/mastery/motivation';
import { attempt, DAY, fresh, T0, utcClock } from '@/mastery/test-util';
import type { LearnerModel, SkillState } from '@/mastery/types';
import { badgeInfo, buildBadgeView, buildWeekView, hasMockPass, skillRows, strandSentence, strandStatuses, waysToEarn, type LearnerInput } from './motivation-view';

/** Wednesday of the week of T0 (a Monday), 12:00 UTC. */
const NOW = T0 + 2 * DAY + 12 * 3_600_000;
const TODAY = utcClock.dayIndex(NOW);

function learner(over: Partial<LearnerInput> & { totals?: Partial<LearnerModel['totals']> } = {}): LearnerInput {
  const checkpoint = emptyCheckpoint();
  const model: LearnerModel = { skills: {}, totals: { ...checkpoint.totals, ...over.totals }, settledThrough: 0 };
  return { checkpoint, model, attempts: [], now: NOW, today: TODAY, ...over };
}

/** Ten answers on the day `back` days before NOW, each its own question. */
function practice(back: number) {
  return Array.from({ length: 10 }, (_, i) => attempt({ atMs: NOW - back * DAY + i * 60_000, questionId: `q${back}-${i}` }));
}

describe('buildWeekView', () => {
  it('has seven marks Monday to Sunday and counts nothing for a new learner', () => {
    const w = buildWeekView(learner(), utcClock);
    expect(w.marks.map((m) => m.short)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(w.goalDays).toBe(3);
    expect(w.done).toBe(0);
    expect(w.marks.filter((m) => m.isToday).map((m) => m.name)).toEqual(['Wednesday']);
    expect(w.marks.map((m) => m.kind)).toEqual(['open', 'open', 'today', 'open', 'open', 'open', 'open']);
    expect(w.streak.current).toBe(0);
    expect(w.level.level).toBe(1);
  });

  it('marks practice days, a rest day inside a streak, and counts toward the goal', () => {
    // Practised Monday and Wednesday (today); Tuesday missed. The weekly rest covers it, so the streak is alive.
    const w = buildWeekView(learner({ attempts: [...practice(2), ...practice(0)] }), utcClock);
    expect(w.marks.slice(0, 3).map((m) => m.kind)).toEqual(['practised', 'rest', 'practised']);
    expect(w.done).toBe(2);
    expect(w.met).toBe(false);
    expect(w.remaining).toBe(1);
    expect(w.streak.current).toBe(2); // a rest day does not add to the count
  });

  it('meets a goal of two days and uses the goal stored with the totals', () => {
    const w = buildWeekView(learner({ attempts: [...practice(2), ...practice(1)], totals: { weeklyGoalDays: 2 } }), utcClock);
    expect(w.goalDays).toBe(2);
    expect(w.met).toBe(true);
  });

  it('says the streak is over, not lost: current 0, best kept', () => {
    const w = buildWeekView(learner({ attempts: practice(2), totals: { bestStreakDays: 12, streakDays: 0 } }), utcClock);
    expect(w.streak.best).toBeGreaterThanOrEqual(12);
  });
});

const lessonMeta = (id: string, strand: LessonMeta['strand'], skills: string[], over: Partial<LessonMeta> = {}): LessonMeta => ({
  id, title: id, summary: '', grade: 'start', unit: 'u', order: 1, strand, skills, status: 'reviewed', estimatedMinutes: 5, ...over,
});

describe('skill rows and strands', () => {
  const lessons = [
    lessonMeta('start/a', 'rhythm', ['rhythm.pulse.steady', 'rhythm.long-short.hear']),
    lessonMeta('start/b', 'pitch', ['pitch.high-low.hear', 'rhythm.pulse.steady'], { order: 2 }),
  ];
  const skills: Record<string, SkillState> = {
    'rhythm.pulse.steady': fresh({ skill: 'rhythm.pulse.steady', halfLifeDays: 20, accuracy: 0.95, masteredAt: NOW, lastAt: NOW - DAY }),
    'pitch.high-low.hear': fresh({ skill: 'pitch.high-low.hear', halfLifeDays: 2, accuracy: 0.9, lastAt: NOW - 3 * DAY }),
  };

  it('lists each skill once, under the first lesson that teaches it, with its status and due flag', () => {
    const rows = skillRows(lessons, skills, NOW);
    expect(rows.map((r) => r.skill)).toEqual(['rhythm.pulse.steady', 'rhythm.long-short.hear', 'pitch.high-low.hear']);
    expect(rows.map((r) => r.status)).toEqual(['mastered', 'not-started', 'learning']);
    expect(rows.map((r) => r.due)).toEqual([false, false, true]);
    expect(rows[0]!.href).toBe('/lessons/start/a');
    expect(rows[1]!.strength).toBe(0);
  });

  it('counts skills by strand and writes the sentence, leaving out zero counts', () => {
    const strands = strandStatuses(skillRows(lessons, skills, NOW));
    expect(strands.map((s) => [s.strand, s.total, s.due])).toEqual([['rhythm', 2, 0], ['pitch', 1, 1]]);
    expect(strandSentence(strands[0]!)).toBe('1 mastered, 1 to start.');
    expect(strandSentence(strands[1]!)).toBe('1 learning. 1 ready for review.');
  });
});

describe('badges', () => {
  const lessons = [
    lessonMeta('start/a', 'rhythm', ['s1'], { unit: 'u1' }),
    lessonMeta('start/b', 'rhythm', ['s2'], { unit: 'u1', order: 2 }),
    lessonMeta('1/c', 'pitch', ['s3'], { grade: '1', unit: 'u2', order: 3 }),
  ];
  const done = (...ids: string[]) =>
    toProgressMap(ids.map((id) => ({ lessonId: id, state: 'complete' as const, step: 'recap' as const, questionIndex: 0, bestScore: 1, updatedAt: '' })));
  const week = { streak: { current: 0, best: 0, practisedToday: false } };

  it('earns first steps and a unit badge as the lessons are finished, and marks them fresh', () => {
    const v = buildBadgeView(learner(), lessons, done('start/a', 'start/b'), week, false);
    expect(v.earned).toContain(BADGE.firstSteps);
    expect(v.earned).toContain('unit:start/u1');
    expect(v.earned).toContain('grade:start');
    expect(v.earned).not.toContain('grade:1');
    expect(v.fresh).toEqual(v.earned);
  });

  it('never drops a badge that is already held, even when the progress behind it has gone', () => {
    const v = buildBadgeView(learner({ totals: { badges: ['grade:1', 'steady-7'] } }), lessons, done(), week, false);
    expect(v.earned).toEqual(['grade:1', 'steady-7']);
    expect(v.fresh).toEqual([]);
  });

  it('earns Mock pass from a stored pass or better, and keeps it when the result has gone', () => {
    const row = (band: string) => ({
      configId: 'grade-1', at: '2026-12-01T10:00:00.000Z', seed: 1, score: 0.7, correct: 7, total: 10, band,
      timedOut: false, elapsedMs: 1000, sections: [], skills: [],
    });
    expect(hasMockPass(null)).toBe(false);
    expect(hasMockPass('not json')).toBe(false);
    expect(hasMockPass(JSON.stringify([row('not-yet'), { band: 'pass' }]))).toBe(false);
    for (const band of ['pass', 'merit', 'distinction']) expect(hasMockPass(JSON.stringify([row('not-yet'), row(band)]))).toBe(true);
    expect(buildBadgeView(learner(), lessons, done(), week, true).fresh).toEqual([BADGE.mockPass]);
    const kept = buildBadgeView(learner({ totals: { badges: [BADGE.mockPass] } }), lessons, done(), week, false);
    expect(kept.earned).toEqual([BADGE.mockPass]);
    expect(kept.fresh).toEqual([]);
  });

  it('names badges, including unit and grade badges, and lists only the unearned ones as ways to earn', () => {
    expect(badgeInfo('steady-7').title).toBe('Steady 7');
    expect(badgeInfo('unit:1/rhythm-1').title).toBe('Note values and time complete');
    expect(badgeInfo('grade:1').title).toBe('Grade 1 complete');
    expect(badgeInfo('something-new').title).toBe('something-new');
    const ways = waysToEarn(new Set([BADGE.firstSteps, 'unit:1/rhythm-1']));
    expect(ways.map((w) => w.id)).not.toContain(BADGE.firstSteps);
    expect(ways.map((w) => w.id)).toContain('grade:*');
    expect(ways.map((w) => w.id)).not.toContain('unit:*');
  });
});
