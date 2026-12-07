/** Helpers shared by the mastery tests: a UTC day clock, attempt builders, seeded random answers. */

import { createRng } from '../engine/rng';
import type { Rng } from '../engine/types';
import type { QuestionTypeId, StepId } from '../lesson/schema';
import { DAY_MS } from './params';
import type { AttemptEvent, DayClock, Evidence, SkillState } from './types';

export const MIN = 60_000;
export const DAY = DAY_MS;
/** A Monday, 00:00 UTC. */
export const T0 = Date.UTC(2026, 10, 2);

/** Local days and Monday-start weeks in UTC (1 Jan 1970 was a Thursday). */
export const utcClock: DayClock = {
  dayIndex: (ms) => Math.floor(ms / DAY_MS),
  weekIndex: (ms) => Math.floor((Math.floor(ms / DAY_MS) + 3) / 7),
};

export const OPTS = { untimed: false } as const;

export function attempt(over: Partial<AttemptEvent> & { atMs?: number } = {}): AttemptEvent {
  const { atMs, ...rest } = over;
  return {
    lessonId: 'l1',
    step: 'practice',
    questionId: 'q1',
    skill: 'skill.a',
    type: 'tap-rhythm',
    correct: true,
    score: 1,
    msTaken: 3000,
    at: new Date(atMs ?? T0).toISOString(),
    ...rest,
  };
}

export function ev(skill: string, at: number, quality: number, runs = 1): Evidence {
  return { skill, at, quality, runs };
}

export function fresh(over: Partial<SkillState> = {}): SkillState {
  return {
    skill: 'skill.a',
    halfLifeDays: 2,
    accuracy: 1,
    lastAt: T0,
    sessions: 1,
    lapses: 0,
    masteredAt: null,
    source: 'practice',
    ...over,
  };
}

const SKILLS = ['skill.a', 'skill.b', 'skill.c', 'skill.d'];
const TYPES: QuestionTypeId[] = ['multiple-choice', 'note-on-stave', 'tap-rhythm', 'by-ear'];

/**
 * Random answers over `days` days: bursts of 1 to 6 questions on one skill, some starting
 * just before midnight, some retries after a wrong first answer, some bursts 20 to 40 minutes
 * apart (around the 30 minute session gap). Deterministic for a seed.
 */
export function randomAttempts(seed: number, days: number, bursts: number, rng: Rng = createRng(seed)): AttemptEvent[] {
  const out: AttemptEvent[] = [];
  for (let b = 0; b < bursts; b++) {
    const skillIdx = rng.int(0, SKILLS.length - 1);
    const lessonId = `lesson-${skillIdx}`;
    const day = rng.int(0, days - 1);
    const nearMidnight = rng.int(0, 5) === 0;
    let t = T0 + day * DAY + (nearMidnight ? DAY - rng.int(0, 20) * MIN : rng.int(0, DAY / MIN - 1) * MIN);
    const n = rng.int(1, 6);
    const goodness = rng.next();
    for (let i = 0; i < n; i++) {
      const type = TYPES[rng.int(0, TYPES.length - 1)];
      const base = {
        lessonId,
        skill: SKILLS[skillIdx],
        questionId: `q${rng.int(1, 4)}`,
        type,
        step: (rng.int(0, 4) === 0 ? 'challenge' : 'practice') as StepId,
        seed: rng.int(0, 3) === 0 ? undefined : rng.int(1, 3),
        msTaken: rng.int(500, 14000),
      };
      const correct = rng.next() < goodness;
      out.push(attempt({ ...base, atMs: t, correct, score: correct ? 1 : 0 }));
      if (!correct && base.step === 'practice' && rng.int(0, 1) === 0) {
        t += rng.int(3, 20) * 1000;
        const second = rng.next() < 0.6;
        out.push(attempt({ ...base, atMs: t, correct: second, score: second ? 1 : 0 }));
      }
      t += rng.int(0, 3) === 0 ? rng.int(20, 40) * MIN : rng.int(5, 90) * 1000;
    }
  }
  return out;
}
