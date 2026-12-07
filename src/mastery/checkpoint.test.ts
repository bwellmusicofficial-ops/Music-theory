import { describe, expect, it } from 'vitest';
import { createRng } from '../engine/rng';
import { currentModel, emptyCheckpoint, emptyTotals, mergeCheckpoints, settle } from './checkpoint';
import { strengthAt } from './model';
import type { AttemptEvent, Checkpoint, LearnerModel, MockEvidenceInput, Side } from './types';
import { attempt, DAY, MIN, OPTS, randomAttempts, T0, utcClock } from './test-util';

const FAR = T0 + 400 * DAY;

function randomMocks(seed: number, days: number): MockEvidenceInput[] {
  const rng = createRng(seed * 7 + 1);
  return Array.from({ length: rng.int(0, 3) }, () => ({
    at: T0 + rng.int(0, days * 24 * 60) * MIN,
    skills: ['skill.a', 'skill.b', 'skill.e'].slice(0, rng.int(1, 3)).map((skill) => {
      const total = rng.int(1, 6);
      return { skill, correct: rng.int(0, total), total };
    }),
  }));
}

function fold(cp: Checkpoint, a: readonly AttemptEvent[], m: readonly MockEvidenceInput[], now = FAR): LearnerModel {
  return currentModel(cp, a, m, OPTS, utcClock, now);
}

describe('currentModel', () => {
  it('an empty checkpoint and no answers gives an empty model', () => {
    expect(fold(emptyCheckpoint(), [], [])).toEqual({ skills: {}, totals: emptyTotals(), settledThrough: 0 });
  });

  it('ignores answers after `now` and answers before the settled point', () => {
    const cp: Checkpoint = { ...emptyCheckpoint(), settledThrough: T0 + DAY };
    const model = fold(cp, [attempt({ atMs: T0 }), attempt({ atMs: T0 + 2 * DAY })], [], T0 + DAY + 1);
    expect(model.skills).toEqual({});
    expect(model.totals.xp).toBe(0);
  });

  it('is deterministic and does not change its inputs', () => {
    const attempts = randomAttempts(3, 10, 30);
    const snapshot = structuredClone(attempts);
    const cp = emptyCheckpoint();
    const cpCopy = structuredClone(cp);
    expect(fold(cp, attempts, [])).toEqual(fold(cp, attempts, []));
    expect(attempts).toEqual(snapshot);
    expect(cp).toEqual(cpCopy);
  });
});

describe('XP from runs (worked)', () => {
  it('right first time 10, right after the hint 6, wrong 3', () => {
    const a = [
      attempt({ questionId: 'q1', atMs: T0, correct: true }),
      attempt({ questionId: 'q2', atMs: T0 + 20_000, correct: false, score: 0 }),
      attempt({ questionId: 'q2', atMs: T0 + 30_000, correct: true }),
      attempt({ questionId: 'q3', atMs: T0 + 50_000, correct: false, score: 0 }),
      attempt({ questionId: 'q3', atMs: T0 + 60_000, correct: false, score: 0 }),
    ];
    const m = fold(emptyCheckpoint(), a, [], T0 + DAY);
    expect(m.totals.xp).toBe(19);
    // one session of 3 runs: q = (1 + 0.4 + 0) / 3 = 0.467, a lapse, so half-life 0.5
    expect(m.skills['skill.a']).toMatchObject({ halfLifeDays: 0.5, sessions: 1 });
  });

  it('after 20 runs on one skill in one local day, further runs earn 1 XP; a new day resets the count', () => {
    const day = (d: number) =>
      Array.from({ length: 22 }, (_, i) => attempt({ questionId: `q${i}`, atMs: T0 + d * DAY + i * 10_000 }));
    expect(fold(emptyCheckpoint(), day(0), [], T0 + DAY).totals.xp).toBe(20 * 10 + 2 * 1 + 50 * 0);
    const two = fold(emptyCheckpoint(), [...day(0), ...day(1)], [], T0 + 3 * DAY);
    // each day: 20*10 + 2; no mastery in these sessions (half-life 2 then 4)
    expect(two.totals.xp).toBe(2 * 202);
  });

  it('adds 50 XP the first time a skill becomes mastered, once', () => {
    // the lesson-to-mastered week: sessions of two right answers on days 0, 1, 3, 7
    const a = [0, 1, 3, 7, 8].flatMap((d, i) => [
      attempt({ questionId: `a${i}`, atMs: T0 + d * DAY }),
      attempt({ questionId: `b${i}`, atMs: T0 + d * DAY + 10_000 }),
    ]);
    const m = fold(emptyCheckpoint(), a, [], T0 + 10 * DAY);
    expect(m.skills['skill.a'].masteredAt).toBe(T0 + 7 * DAY + 10_000);
    expect(m.totals.xp).toBe(5 * 2 * 10 + 50);
  });
});

describe('settle', () => {
  it('moves settledThrough forward, never back, and returns the same object when nothing can settle', () => {
    const attempts = [attempt({ atMs: T0 + 2 * DAY + 5 * MIN })];
    const cp = settle(emptyCheckpoint(), attempts, [], T0 + 5 * DAY, OPTS, utcClock);
    expect(cp.settledThrough).toBe(T0 + 5 * DAY);
    expect(settle(cp, attempts, [], T0 + 3 * DAY, OPTS, utcClock)).toBe(cp);
    expect(settle(cp, attempts, [], cp.settledThrough, OPTS, utcClock)).toBe(cp);
  });

  it('never cuts through a session: a session across midnight keeps its whole day unsettled', () => {
    // 23:50 on day 1 to 00:20 on day 2, one session on skill.a
    const start = T0 + 2 * DAY - 10 * MIN;
    const attempts = [
      attempt({ questionId: 'q1', atMs: start }),
      attempt({ questionId: 'q2', atMs: start + 15 * MIN }),
      attempt({ questionId: 'q3', atMs: start + 30 * MIN - 1 }),
    ];
    const before = T0 + 2 * DAY + 5 * MIN;
    const cp = settle(emptyCheckpoint(), attempts, [], before, OPTS, utcClock);
    expect(cp.settledThrough).toBe(T0 + 1 * DAY); // start of the day the session began
    expect(cp.skills).toEqual({});
    const later = settle(cp, attempts, [], T0 + 5 * DAY, OPTS, utcClock);
    expect(later.skills['skill.a'].sessions).toBe(1);
  });

  it('does not cut through a local day (so the daily XP cap stays exact)', () => {
    const attempts = Array.from({ length: 30 }, (_, i) =>
      attempt({ questionId: `q${i}`, atMs: T0 + DAY + 10 * 60 * MIN + i * 90_000 }),
    );
    const cp = settle(emptyCheckpoint(), attempts, [], T0 + DAY + 12 * 60 * MIN, OPTS, utcClock);
    expect(cp.settledThrough).toBe(T0 + DAY);
    expect(cp.totals.xp).toBe(0);
    const whole = fold(emptyCheckpoint(), attempts, []);
    expect(fold(cp, attempts, [])).toEqual({ ...whole, settledThrough: cp.settledThrough });
  });

  it('answers older than the settled point that turn up later are ignored by the model', () => {
    const cp = settle(emptyCheckpoint(), [attempt({ atMs: T0 })], [], T0 + 3 * DAY, OPTS, utcClock);
    const late = attempt({ questionId: 'late', atMs: T0 + DAY });
    expect(fold(cp, [late], [])).toEqual(fold(cp, [], []));
  });

  it('is deterministic and does not change its inputs', () => {
    const attempts = randomAttempts(9, 12, 40);
    const mocks = randomMocks(9, 12);
    const snap = structuredClone([attempts, mocks]);
    const a = settle(emptyCheckpoint(), attempts, mocks, T0 + 8 * DAY, OPTS, utcClock);
    const b = settle(emptyCheckpoint(), attempts, mocks, T0 + 8 * DAY, OPTS, utcClock);
    expect(b).toEqual(a);
    expect([attempts, mocks]).toEqual(snap);
  });

  it('property: settle then fold the rest equals folding everything at once, at any cut, in any number of steps', () => {
    const rng = createRng(2026);
    for (let seed = 1; seed <= 150; seed++) {
      const attempts = randomAttempts(seed, 14, 45);
      const mocks = randomMocks(seed, 14);
      const whole = fold(emptyCheckpoint(), attempts, mocks);

      // one cut
      const before = T0 + rng.int(0, 15 * 24 * 60) * MIN;
      const cp = settle(emptyCheckpoint(), attempts, mocks, before, OPTS, utcClock);
      expect(cp.settledThrough).toBeLessThanOrEqual(before);
      const split = fold(cp, attempts, mocks);
      expect({ skills: split.skills, totals: split.totals }).toEqual({ skills: whole.skills, totals: whole.totals });

      // several cuts in a row, then drop the settled answers as the device does when trimming
      let chain = emptyCheckpoint();
      let t = T0;
      for (let k = 0; k < 4; k++) {
        t += rng.int(1, 6 * 24 * 60) * MIN;
        const next = settle(chain, attempts, mocks, t, OPTS, utcClock);
        expect(next.settledThrough).toBeGreaterThanOrEqual(chain.settledThrough);
        chain = next;
      }
      const kept = attempts.filter((a) => Date.parse(a.at) >= chain.settledThrough);
      const keptMocks = mocks.filter((m) => m.at >= chain.settledThrough);
      const trimmed = fold(chain, kept, keptMocks);
      expect({ skills: trimmed.skills, totals: trimmed.totals }).toEqual({ skills: whole.skills, totals: whole.totals });
    }
  });

  it('property: answers arriving in any order give the same checkpoint', () => {
    const rng = createRng(77);
    for (let seed = 1; seed <= 40; seed++) {
      const attempts = randomAttempts(seed, 10, 30);
      const a = settle(emptyCheckpoint(), attempts, [], T0 + 6 * DAY, OPTS, utcClock);
      const b = settle(emptyCheckpoint(), rng.shuffle(attempts), [], T0 + 6 * DAY, OPTS, utcClock);
      expect(b).toEqual(a);
    }
  });
});

// ---- merge -------------------------------------------------------------------------

function sideOf(attempts: AttemptEvent[], mocks: MockEvidenceInput[], settleBefore: number | null): Side {
  const checkpoint =
    settleBefore === null ? emptyCheckpoint() : settle(emptyCheckpoint(), attempts, mocks, settleBefore, OPTS, utcClock);
  return { checkpoint, attempts, mocks };
}

/** A second answer set that cannot collide with the first one's database keys. */
function otherAttempts(seed: number, days: number, bursts: number): AttemptEvent[] {
  return randomAttempts(seed + 1000, days, bursts).map((a) => ({ ...a, lessonId: `g-${a.lessonId}` }));
}

describe('mergeCheckpoints', () => {
  const sides = (seed: number): [Side, Side] => {
    const rng = createRng(seed);
    const a = sideOf(randomAttempts(seed, 14, 40), randomMocks(seed, 14), rng.int(2, 12) * DAY + T0);
    const b = sideOf(otherAttempts(seed, 14, 40), randomMocks(seed + 50, 14), rng.int(0, 1) ? rng.int(2, 12) * DAY + T0 : null);
    return [a, b];
  };

  it('property: commutative', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const [a, b] = sides(seed);
      expect(mergeCheckpoints(a, b, OPTS, utcClock)).toEqual(mergeCheckpoints(b, a, OPTS, utcClock));
    }
  });

  it('property: never lowers a skill below either side at the merged point, never loses a mastered time, adds XP', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const [a, b] = sides(seed);
      const merged = mergeCheckpoints(a, b, OPTS, utcClock);
      const T = Math.max(a.checkpoint.settledThrough, b.checkpoint.settledThrough);
      expect(merged.settledThrough).toBe(T);
      // each side brought up to T on its own
      const left = fold(a.checkpoint, a.attempts, a.mocks, T - 1);
      const right = fold(b.checkpoint, b.attempts, b.mocks, T - 1);
      for (const skill of new Set([...Object.keys(left.skills), ...Object.keys(right.skills)])) {
        const m = merged.skills[skill];
        expect(m).toBeDefined();
        for (const side of [left, right]) {
          const s = side.skills[skill];
          if (!s) continue;
          expect(strengthAt(m, T)).toBeGreaterThanOrEqual(strengthAt(s, T));
          if (s.masteredAt !== null) expect(m.masteredAt).not.toBeNull();
          if (s.masteredAt !== null) expect(m.masteredAt as number).toBeLessThanOrEqual(s.masteredAt);
          expect(m.sessions).toBeGreaterThanOrEqual(s.sessions);
          expect(m.lapses).toBeGreaterThanOrEqual(s.lapses);
        }
      }
      expect(merged.totals.xp).toBe(left.totals.xp + right.totals.xp);
    }
  });

  it('earliest masteredAt wins and the merged skill keeps a mastered time from either side', () => {
    const mk = (masteredAt: number | null, halfLifeDays: number): Side => ({
      checkpoint: {
        ...emptyCheckpoint(),
        settledThrough: T0 + DAY,
        skills: {
          s: { skill: 's', halfLifeDays, accuracy: 0.9, lastAt: T0, sessions: 4, lapses: 0, masteredAt, source: 'practice' },
        },
      },
      attempts: [],
      mocks: [],
    });
    const m1 = mergeCheckpoints(mk(T0 - 5 * DAY, 16), mk(T0 - 9 * DAY, 8), OPTS, utcClock);
    expect(m1.skills.s.masteredAt).toBe(T0 - 9 * DAY);
    expect(m1.skills.s.halfLifeDays).toBe(16); // the stronger state is kept
    const m2 = mergeCheckpoints(mk(null, 32), mk(T0 - DAY, 4), OPTS, utcClock);
    expect(m2.skills.s.masteredAt).toBe(T0 - DAY);
    expect(m2.skills.s.halfLifeDays).toBe(32);
  });

  it('totals: XP added, best streak and weeks met take the larger, badges joined, earliest placement, goal choice kept', () => {
    const base = emptyCheckpoint();
    const a: Side = {
      checkpoint: {
        ...base,
        totals: { ...base.totals, xp: 120, bestStreakDays: 9, streakDays: 3, streakLastDay: 100, goalWeeksMet: 2,
          goalRunWeeks: 2, goalLastWeek: 50, badges: ['first-steps', 'goal-met'], placementAt: T0 + 5, weeklyGoalDays: 3 },
      },
      attempts: [],
      mocks: [],
    };
    const b: Side = {
      checkpoint: {
        ...base,
        totals: { ...base.totals, xp: 30, bestStreakDays: 12, streakDays: 1, streakLastDay: 90, goalWeeksMet: 1,
          goalRunWeeks: 1, goalLastWeek: 60, badges: ['first-mix', 'goal-met'], placementAt: T0, weeklyGoalDays: 5 },
      },
      attempts: [],
      mocks: [],
    };
    const t = mergeCheckpoints(a, b, OPTS, utcClock).totals;
    expect(t).toMatchObject({
      xp: 150,
      bestStreakDays: 12,
      goalWeeksMet: 2,
      badges: ['first-mix', 'first-steps', 'goal-met'],
      placementAt: T0,
      weeklyGoalDays: 5,
      streakDays: 3,
      streakLastDay: 100,
      goalRunWeeks: 1,
      goalLastWeek: 60,
    });
    expect(mergeCheckpoints(b, a, OPTS, utcClock).totals).toEqual(t);
  });

  it('merging with an empty side changes nothing', () => {
    const a = sideOf(randomAttempts(4, 14, 40), [], T0 + 9 * DAY);
    const empty: Side = { checkpoint: emptyCheckpoint(), attempts: [], mocks: [] };
    const merged = mergeCheckpoints(a, empty, OPTS, utcClock);
    expect(merged).toEqual(a.checkpoint);
    expect(mergeCheckpoints(empty, a, OPTS, utcClock)).toEqual(a.checkpoint);
  });

  it('does not count an answer twice: a side that holds the same answers adds nothing', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const attempts = randomAttempts(seed, 14, 40);
      const mocks = randomMocks(seed, 14);
      const a = sideOf(attempts, mocks, T0 + 9 * DAY);
      const b: Side = { checkpoint: emptyCheckpoint(), attempts, mocks };
      const merged = mergeCheckpoints(a, b, OPTS, utcClock);
      expect(merged).toEqual(a.checkpoint);
      // and folding the rest of the answers on top still equals one fold of everything
      const whole = fold(emptyCheckpoint(), attempts, mocks);
      const after = fold(merged, attempts, mocks);
      expect({ skills: after.skills, totals: after.totals }).toEqual({ skills: whole.skills, totals: whole.totals });
    }
  });

  it('never counts an answer twice within one side either (exact duplicate rows)', () => {
    const attempts = randomAttempts(8, 10, 25);
    const dup = [...attempts, ...attempts.map((a) => ({ ...a }))];
    expect(fold(emptyCheckpoint(), dup, [])).toEqual(fold(emptyCheckpoint(), attempts, []));
  });

  it('is deterministic and does not change its inputs', () => {
    const [a, b] = sides(5);
    const snap = structuredClone([a, b]);
    expect(mergeCheckpoints(a, b, OPTS, utcClock)).toEqual(mergeCheckpoints(a, b, OPTS, utcClock));
    expect([a, b]).toEqual(snap);
  });
});

describe('skill ids that look like object keys', () => {
  it('"__proto__" and "constructor" are ordinary skills', () => {
    const attempts = [
      attempt({ skill: '__proto__', questionId: 'a', atMs: T0 }),
      attempt({ skill: 'constructor', questionId: 'b', atMs: T0 + MIN * 40 }),
    ];
    const m = fold(emptyCheckpoint(), attempts, []);
    expect(Object.keys(m.skills).sort()).toEqual(['__proto__', 'constructor']);
    expect(Object.getPrototypeOf(m.skills)).toBe(Object.prototype);
  });
});
