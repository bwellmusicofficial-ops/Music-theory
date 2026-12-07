import { describe, expect, it } from 'vitest';
import { createRng } from '../engine/rng';
import {
  applyEvidence,
  dueAt,
  isDue,
  mockEvidence,
  recallAt,
  runQuality,
  runsOf,
  sessionsOf,
  statusOf,
  strengthAt,
} from './model';
import { MAX_HALF_LIFE_DAYS, MIN_HALF_LIFE_DAYS } from './params';
import type { Evidence, SkillState } from './types';
import { attempt, DAY, ev, fresh, MIN, OPTS, randomAttempts, T0 } from './test-util';

const QUALITIES = [0, 0.2, 0.4, 0.5, 0.65, 0.8, 0.85, 0.9, 1];

/** A random but valid skill state, built by folding random sessions. */
function randomState(rng: ReturnType<typeof createRng>): { state: SkillState; end: number } {
  let state: SkillState | undefined;
  let t = T0;
  const n = rng.int(1, 12);
  for (let i = 0; i < n; i++) {
    t += rng.int(0, 40 * 24 * 60) * MIN;
    state = applyEvidence(state, ev('s', t, rng.pick(QUALITIES), rng.int(1, 4)));
  }
  return { state: state as SkillState, end: t };
}

describe('hint detection and runs', () => {
  it('wrong then right on the same practice question is one run of quality 0.4', () => {
    const runs = runsOf([
      attempt({ correct: false, score: 0, atMs: T0 }),
      attempt({ correct: true, atMs: T0 + 8000 }),
    ]);
    expect(runs).toHaveLength(1);
    expect(runQuality(runs[0], OPTS)).toBe(0.4);
  });

  it('a pair more than 10 minutes apart is two runs', () => {
    const runs = runsOf([
      attempt({ correct: false, score: 0, atMs: T0 }),
      attempt({ correct: true, atMs: T0 + 10 * MIN }),
    ]);
    expect(runs).toHaveLength(2);
    expect(runs.map((r) => runQuality(r, OPTS))).toEqual([0, 1]);
    const just = runsOf([
      attempt({ correct: false, score: 0, atMs: T0 }),
      attempt({ correct: true, atMs: T0 + 10 * MIN - 1 }),
    ]);
    expect(just).toHaveLength(1);
  });

  it('wrong twice is quality 0; different seed or question is a different run', () => {
    const twice = runsOf([
      attempt({ correct: false, score: 0, atMs: T0, seed: 4 }),
      attempt({ correct: false, score: 0, atMs: T0 + 5000, seed: 4 }),
    ]);
    expect(twice).toHaveLength(1);
    expect(runQuality(twice[0], OPTS)).toBe(0);
    expect(
      runsOf([
        attempt({ correct: false, score: 0, atMs: T0, seed: 4 }),
        attempt({ correct: true, atMs: T0 + 5000, seed: 5 }),
        attempt({ correct: true, atMs: T0 + 6000, questionId: 'q2', seed: 4 }),
      ]),
    ).toHaveLength(3);
  });

  it('challenge answers never pair (no hint there); a right answer is never followed by a "second"', () => {
    expect(
      runsOf([
        attempt({ step: 'challenge', correct: false, score: 0, atMs: T0 }),
        attempt({ step: 'challenge', correct: true, atMs: T0 + 5000 }),
      ]),
    ).toHaveLength(2);
    expect(
      runsOf([attempt({ correct: true, atMs: T0 }), attempt({ correct: true, atMs: T0 + 5000 })]),
    ).toHaveLength(2);
  });

  it('duplicate rows (same database key) do not pose as a retry', () => {
    const wrong = attempt({ correct: false, score: 0, atMs: T0 });
    const runs = runsOf([wrong, { ...wrong }, attempt({ correct: true, atMs: T0 + 4000 })]);
    expect(runs).toHaveLength(1);
    expect(runQuality(runs[0], OPTS)).toBe(0.4);
  });

  it('ignores answers with an unreadable time', () => {
    expect(runsOf([attempt({ at: 'not a date' })])).toEqual([]);
  });
});

describe('run quality and speed', () => {
  const slow = (type: 'multiple-choice' | 'note-on-stave' | 'tap-rhythm', ms: number, untimed = false) =>
    runQuality(runsOf([attempt({ type, msTaken: ms })])[0], { untimed });

  it('slow right answers are 0.85 only on multiple-choice (over 8 s) and note-on-stave (over 10 s)', () => {
    expect(slow('multiple-choice', 8000)).toBe(1);
    expect(slow('multiple-choice', 8001)).toBe(0.85);
    expect(slow('note-on-stave', 10000)).toBe(1);
    expect(slow('note-on-stave', 10001)).toBe(0.85);
    expect(slow('tap-rhythm', 60000)).toBe(1);
  });

  it('untimed ignores speed everywhere', () => {
    expect(slow('multiple-choice', 60000, true)).toBe(1);
    expect(slow('note-on-stave', 60000, true)).toBe(1);
  });

  it('a slow wrong answer is not penalised further', () => {
    const run = runsOf([attempt({ type: 'multiple-choice', msTaken: 99999, correct: false, score: 0 })])[0];
    expect(runQuality(run, OPTS)).toBe(0);
  });
});

describe('sessions and mock evidence', () => {
  it('groups runs on one skill with gaps under 30 minutes; the mean quality is the session quality', () => {
    const a = [
      attempt({ questionId: 'q1', atMs: T0 }),
      attempt({ questionId: 'q2', atMs: T0 + 29 * MIN, correct: false, score: 0 }),
      attempt({ questionId: 'q3', atMs: T0 + 29 * MIN + 29 * MIN }),
    ];
    const s = sessionsOf(runsOf(a), OPTS);
    expect(s).toEqual([{ skill: 'skill.a', at: T0 + 58 * MIN, quality: 2 / 3, runs: 3 }]);
  });

  it('splits at a gap of 30 minutes or more and keeps skills apart', () => {
    const a = [
      attempt({ questionId: 'q1', atMs: T0 }),
      attempt({ questionId: 'q2', atMs: T0 + 30 * MIN }),
      attempt({ questionId: 'q3', atMs: T0 + 31 * MIN, skill: 'skill.b', lessonId: 'l2' }),
    ];
    expect(sessionsOf(runsOf(a), OPTS).map((e) => [e.skill, e.runs])).toEqual([
      ['skill.a', 1],
      ['skill.a', 1],
      ['skill.b', 1],
    ]);
  });

  it('a retry counts inside its run, and the session ends at the retry', () => {
    const a = [
      attempt({ correct: false, score: 0, atMs: T0 }),
      attempt({ correct: true, atMs: T0 + 9000 }),
    ];
    expect(sessionsOf(runsOf(a), OPTS)).toEqual([{ skill: 'skill.a', at: T0 + 9000, quality: 0.4, runs: 1 }]);
  });

  it('a lesson practice and challenge on one skill is one session, not several pieces of evidence', () => {
    const a = Array.from({ length: 10 }, (_, i) =>
      attempt({ questionId: `q${i}`, step: i < 6 ? 'practice' : 'challenge', atMs: T0 + i * 20_000 }),
    );
    expect(sessionsOf(runsOf(a), OPTS)).toHaveLength(1);
  });

  it('mock tests give one session per skill with q = correct / total', () => {
    const e = mockEvidence({
      at: T0,
      skills: [
        { skill: 'b', correct: 3, total: 4 },
        { skill: 'a', correct: 0, total: 2 },
        { skill: 'skipped', correct: 0, total: 0 },
        { skill: 'over', correct: 9, total: 4 },
      ],
    });
    expect(e).toEqual([
      { skill: 'a', at: T0, quality: 0, runs: 2 },
      { skill: 'b', at: T0, quality: 0.75, runs: 4 },
      { skill: 'over', at: T0, quality: 1, runs: 4 },
    ]);
  });
});

describe('worked examples (arithmetic checkable by hand)', () => {
  it('lesson to mastered in a week: half-life 2, 4, 8, 16 (section 2.6)', () => {
    let s = applyEvidence(undefined, ev('s', T0, 1, 6)); // the lesson
    expect(s).toMatchObject({ halfLifeDays: 2, accuracy: 1, sessions: 1, masteredAt: null });
    expect(dueAt(s)).toBe(T0 + 1 * DAY);

    s = applyEvidence(s, ev('s', T0 + 1 * DAY, 1, 2)); // review a day later: gap 1 = halfLife/2, spacing 1
    expect(s.halfLifeDays).toBe(4);
    s = applyEvidence(s, ev('s', T0 + 3 * DAY, 1, 2)); // two days later
    expect(s.halfLifeDays).toBe(8);
    expect(statusOf(s)).toBe('strong');
    expect(s.masteredAt).toBeNull();
    s = applyEvidence(s, ev('s', T0 + 7 * DAY, 1, 2)); // four days later
    expect(s.halfLifeDays).toBe(16);
    expect(s.sessions).toBe(4);
    expect(s.masteredAt).toBe(T0 + 7 * DAY);
    expect(statusOf(s)).toBe('mastered');
  });

  it('the same week with a one-run final review reaches half-life 16 but is not mastered', () => {
    let s = applyEvidence(undefined, ev('s', T0, 1, 6));
    s = applyEvidence(s, ev('s', T0 + 1 * DAY, 1, 2));
    s = applyEvidence(s, ev('s', T0 + 3 * DAY, 1, 2));
    s = applyEvidence(s, ev('s', T0 + 7 * DAY, 1, 1));
    expect(s.halfLifeDays).toBe(16);
    expect(s.masteredAt).toBeNull();
    s = applyEvidence(s, ev('s', T0 + 8 * DAY, 1, 2)); // a confirming session, even crammed
    expect(s.masteredAt).toBe(T0 + 8 * DAY);
  });

  it('a lapse and recovery: 8 -> 4 -> 4 (shaky) -> 8, accuracy averaged half and half', () => {
    let s = fresh({ halfLifeDays: 8, accuracy: 1, lastAt: T0, sessions: 3 });
    s = applyEvidence(s, ev('s', T0 + 4 * DAY, 0.2, 3)); // lapse
    expect(s).toMatchObject({ halfLifeDays: 4, accuracy: 0.6, lapses: 1, sessions: 4 });
    expect(statusOf(s)).toBe('getting-there');
    s = applyEvidence(s, ev('s', T0 + 6 * DAY, 0.6, 2)); // shaky: half-life unchanged
    expect(s).toMatchObject({ halfLifeDays: 4, accuracy: 0.6 });
    s = applyEvidence(s, ev('s', T0 + 8 * DAY, 1, 2)); // success after 2 days = halfLife/2
    expect(s).toMatchObject({ halfLifeDays: 8, accuracy: 0.8 });
  });

  it('a placed skill (half-life 8, accuracy 0.9) is confirmed to mastered by one two-question review', () => {
    const placed = fresh({ halfLifeDays: 8, accuracy: 0.9, source: 'placement', sessions: 0 });
    const s = applyEvidence(placed, ev('s', T0 + 4 * DAY, 1, 2));
    expect(s.halfLifeDays).toBe(16);
    expect(s.accuracy).toBeCloseTo(0.95, 12);
    expect(s.masteredAt).toBe(T0 + 4 * DAY);
    expect(s.source).toBe('placement');
  });

  it('first sessions: success 2 days, shaky 1, lapse 0.5; a first lapse is not counted as forgetting', () => {
    expect(applyEvidence(undefined, ev('s', T0, 0.8)).halfLifeDays).toBe(2);
    expect(applyEvidence(undefined, ev('s', T0, 0.79)).halfLifeDays).toBe(1);
    expect(applyEvidence(undefined, ev('s', T0, 0.5)).halfLifeDays).toBe(1);
    const lapse = applyEvidence(undefined, ev('s', T0, 0.49));
    expect(lapse).toMatchObject({ halfLifeDays: 0.5, lapses: 0, accuracy: 0.49 });
    expect(statusOf(lapse)).toBe('learning');
  });

  it('predicted recall is 71% at the due time and 50% after one half-life', () => {
    const s = fresh({ halfLifeDays: 4 });
    expect(recallAt(s, dueAt(s))).toBeCloseTo(Math.SQRT1_2, 12);
    expect(recallAt(s, T0 + 4 * DAY)).toBeCloseTo(0.5, 12);
    expect(isDue(s, dueAt(s) - 1)).toBe(false);
    expect(isDue(s, dueAt(s))).toBe(true);
  });

  it('status words follow the bands', () => {
    expect(statusOf(undefined)).toBe('not-started');
    expect(statusOf(fresh({ halfLifeDays: 3.9 }))).toBe('learning');
    expect(statusOf(fresh({ halfLifeDays: 10, accuracy: 0.59 }))).toBe('learning');
    expect(statusOf(fresh({ halfLifeDays: 4 }))).toBe('getting-there');
    expect(statusOf(fresh({ halfLifeDays: 7.9 }))).toBe('getting-there');
    expect(statusOf(fresh({ halfLifeDays: 8 }))).toBe('strong');
    expect(statusOf(fresh({ halfLifeDays: 1, accuracy: 0.1, masteredAt: T0 }))).toBe('mastered');
  });
});

describe('properties (seeded random, thousands of cases)', () => {
  it('strength and recall stay within 0..1; recall is 1 at lastAt; neither rises as time passes', () => {
    const rng = createRng(11);
    for (let i = 0; i < 3000; i++) {
      const { state } = randomState(rng);
      expect(recallAt(state, state.lastAt)).toBe(1);
      expect(recallAt(state, state.lastAt - 5 * DAY)).toBe(1);
      for (let k = 0; k < 8; k++) {
        const t = state.lastAt + rng.int(0, 400 * 24 * 60) * MIN;
        for (const v of [recallAt(state, t), strengthAt(state, t)]) {
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(1);
        }
      }
      // monotone over an increasing sequence of times
      let t = state.lastAt;
      let r0 = recallAt(state, t);
      let s0 = strengthAt(state, t);
      for (let k = 0; k < 20; k++) {
        t += rng.int(0, 10 * 24 * 60) * MIN;
        const r1 = recallAt(state, t);
        const s1 = strengthAt(state, t);
        expect(r1).toBeLessThanOrEqual(r0);
        expect(s1).toBeLessThanOrEqual(s0);
        r0 = r1;
        s0 = s1;
      }
    }
  });

  it('a success never lowers the half-life, a lapse never raises it, and it stays within 0.5..180', () => {
    const rng = createRng(12);
    for (let i = 0; i < 3000; i++) {
      let s: SkillState | undefined;
      let t = T0;
      for (let k = 0; k < 25; k++) {
        t += rng.int(0, 200 * 24 * 60) * MIN;
        const q = rng.pick(QUALITIES);
        const next = applyEvidence(s, ev('s', t, q, rng.int(1, 3)));
        if (s) {
          if (q >= 0.8) expect(next.halfLifeDays).toBeGreaterThanOrEqual(s.halfLifeDays);
          if (q < 0.5) expect(next.halfLifeDays).toBeLessThanOrEqual(s.halfLifeDays);
          if (q >= 0.5 && q < 0.8) expect(next.halfLifeDays).toBe(s.halfLifeDays);
          expect(next.halfLifeDays).toBeLessThanOrEqual(2 * s.halfLifeDays);
        }
        expect(next.halfLifeDays).toBeGreaterThanOrEqual(MIN_HALF_LIFE_DAYS);
        expect(next.halfLifeDays).toBeLessThanOrEqual(MAX_HALF_LIFE_DAYS);
        expect(next.accuracy).toBeGreaterThanOrEqual(0);
        expect(next.accuracy).toBeLessThanOrEqual(1);
        s = next;
      }
    }
  });

  it('reviewing straight after a success barely moves the half-life; reviewing on time doubles it', () => {
    const rng = createRng(13);
    for (let i = 0; i < 2000; i++) {
      const h = [0.5, 1, 2, 4, 8, 16, 32, 90][rng.int(0, 7)];
      const base = fresh({ halfLifeDays: h });
      const crammed = applyEvidence(base, ev('skill.a', T0 + 1 * MIN, 1, 2));
      expect(crammed.halfLifeDays).toBeGreaterThanOrEqual(h);
      expect(crammed.halfLifeDays).toBeLessThan(h * 1.01);
      const late = rng.int(0, 5) * DAY;
      const onTime = applyEvidence(base, ev('skill.a', dueAt(base) + late, 1, 2));
      expect(onTime.halfLifeDays).toBe(h * 2);
    }
  });

  it('half-life is capped at 180 days', () => {
    expect(applyEvidence(fresh({ halfLifeDays: 150 }), ev('skill.a', T0 + 400 * DAY, 1, 2)).halfLifeDays).toBe(180);
  });

  it('masteredAt, once set, is never cleared or moved later, whatever follows', () => {
    const rng = createRng(14);
    for (let i = 0; i < 2000; i++) {
      let s: SkillState | undefined;
      let t = T0;
      let mastered: number | null = null;
      for (let k = 0; k < 30; k++) {
        t += rng.int(0, 30 * 24 * 60) * MIN;
        // good early sessions so mastery happens often
        const q = k < 6 ? rng.pick([0.9, 1, 1]) : rng.pick(QUALITIES);
        s = applyEvidence(s, ev('s', t, q, rng.int(1, 3)));
        if (mastered !== null) expect(s.masteredAt).toBe(mastered);
        else if (s.masteredAt !== null) mastered = s.masteredAt;
      }
    }
  });

  it('no sequence of single-run sessions can master a skill', () => {
    const rng = createRng(15);
    for (let i = 0; i < 3000; i++) {
      let s: SkillState | undefined;
      let t = T0;
      for (let k = 0; k < 30; k++) {
        t += rng.int(0, 60 * 24 * 60) * MIN;
        s = applyEvidence(s, ev('s', t, rng.pick([0.85, 1, 1, 1, 0.4]), 1));
        expect(s.masteredAt).toBeNull();
      }
    }
    // even the placed (8 days, 0.9) skill needs a confirming session
    const placed = fresh({ halfLifeDays: 8, accuracy: 0.9, source: 'placement' });
    expect(applyEvidence(placed, ev('skill.a', T0 + 4 * DAY, 1, 1)).masteredAt).toBeNull();
  });

  it('mastering needs q >= 0.9 in the confirming session and accuracy >= 0.8', () => {
    const near = fresh({ halfLifeDays: 8, accuracy: 1 });
    expect(applyEvidence(near, ev('skill.a', T0 + 4 * DAY, 0.85, 2)).masteredAt).toBeNull();
    const poor = fresh({ halfLifeDays: 8, accuracy: 0.5 });
    expect(applyEvidence(poor, ev('skill.a', T0 + 4 * DAY, 1, 2)).masteredAt).toBeNull(); // accuracy 0.75
  });

  it('applyEvidence does not change its input', () => {
    const s = fresh();
    const copy = structuredClone(s);
    applyEvidence(s, ev('skill.a', T0 + DAY, 1, 2));
    expect(s).toEqual(copy);
  });
});

describe('determinism and order independence', () => {
  it('runs and sessions do not depend on the order answers arrive in', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const attempts = randomAttempts(seed, 10, 40);
      const rng = createRng(seed);
      const shuffled = rng.shuffle(attempts);
      const a = runsOf(attempts);
      const b = runsOf(shuffled);
      expect(b).toEqual(a);
      expect(sessionsOf(b, OPTS)).toEqual(sessionsOf(a, OPTS));
    }
  });

  it('same input, same output, and inputs are not mutated', () => {
    const attempts = randomAttempts(5, 8, 30);
    const snapshot = structuredClone(attempts);
    const a = sessionsOf(runsOf(attempts), OPTS);
    const b = sessionsOf(runsOf(attempts), OPTS);
    expect(b).toEqual(a);
    expect(attempts).toEqual(snapshot);
    const e: Evidence = ev('s', T0, 0.7, 2);
    expect(applyEvidence(undefined, e)).toEqual(applyEvidence(undefined, e));
  });
});
