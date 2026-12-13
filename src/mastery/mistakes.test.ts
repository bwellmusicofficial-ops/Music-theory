import { describe, expect, it } from 'vitest';
import { createRng } from '../engine/rng';
import { fixupReady, mistakeBank } from './mistakes';
import { MISTAKES_MAX_OPEN } from './params';
import { attempt, DAY, MIN, T0, utcClock } from './test-util';

const wrong = (over: Parameters<typeof attempt>[0]) => attempt({ correct: false, score: 0, ...over });

describe('mistakeBank', () => {
  it('keeps a wrong first answer, including one put right after the hint', () => {
    const now = T0 + 2 * DAY;
    const bank = mistakeBank(
      [
        wrong({ questionId: 'q1', atMs: T0 }),
        attempt({ questionId: 'q1', atMs: T0 + 5000 }), // right after the hint
        attempt({ questionId: 'q2', atMs: T0 + MIN }), // right first time: not a mistake
      ],
      utcClock,
      now,
    );
    expect(bank.map((m) => m.questionId)).toEqual(['q1']);
    expect(bank[0]).toMatchObject({ lessonId: 'l1', skill: 'skill.a', step: 'practice', at: T0, missedAgain: false });
  });

  it('is cleared by the same question (same seed) answered right first time later, not by another seed', () => {
    const now = T0 + 3 * DAY;
    const a = [wrong({ questionId: 'q1', seed: 5, atMs: T0 })];
    expect(mistakeBank([...a, attempt({ questionId: 'q1', seed: 6, atMs: T0 + DAY })], utcClock, now)).toHaveLength(1);
    expect(mistakeBank([...a, attempt({ questionId: 'q1', seed: 5, atMs: T0 + DAY })], utcClock, now)).toHaveLength(0);
    // Right only after the hint does not clear it.
    const hinted = [wrong({ questionId: 'q1', seed: 5, atMs: T0 + DAY }), attempt({ questionId: 'q1', seed: 5, atMs: T0 + DAY + 4000 })];
    expect(mistakeBank([...a, ...hinted], utcClock, now)).toHaveLength(1);
  });

  it('is cleared by two later successful sessions on the skill on different days', () => {
    const now = T0 + 5 * DAY;
    const m = [wrong({ questionId: 'q1', atMs: T0 })];
    const good = (day: number, q = 'q9') => attempt({ questionId: q, atMs: T0 + day * DAY + 3 * MIN * day });
    expect(mistakeBank([...m, good(1)], utcClock, now)).toHaveLength(1);
    expect(mistakeBank([...m, good(1), good(2)], utcClock, now)).toHaveLength(0);
    // Two sessions on the same day count once.
    const sameDay = [attempt({ questionId: 'q9', atMs: T0 + DAY }), attempt({ questionId: 'q8', atMs: T0 + DAY + 3 * 60 * MIN })];
    expect(mistakeBank([...m, ...sameDay], utcClock, now)).toHaveLength(1);
    // A failed session on another day does not count; sessions on another skill do not count.
    expect(mistakeBank([...m, good(1), wrong({ questionId: 'q7', atMs: T0 + 2 * DAY })], utcClock, now)).toHaveLength(2);
    expect(mistakeBank([...m, good(1), attempt({ skill: 'skill.b', questionId: 'x', atMs: T0 + 2 * DAY })], utcClock, now)).toHaveLength(1);
  });

  it('drops mistakes after 30 days and ignores answers from the future', () => {
    const a = [wrong({ atMs: T0 })];
    expect(mistakeBank(a, utcClock, T0 + 29 * DAY)).toHaveLength(1);
    expect(mistakeBank(a, utcClock, T0 + 30 * DAY)).toHaveLength(0);
    expect(mistakeBank(a, utcClock, T0 - DAY)).toHaveLength(0);
  });

  it('keeps one entry per question and flags it when missed on two different days', () => {
    const bank = mistakeBank(
      [wrong({ questionId: 'q1', seed: 3, atMs: T0 }), wrong({ questionId: 'q1', seed: 3, atMs: T0 + DAY })],
      utcClock,
      T0 + 2 * DAY,
    );
    expect(bank).toHaveLength(1);
    expect(bank[0]).toMatchObject({ at: T0 + DAY, firstAt: T0, missedAgain: true, seed: 3 });
  });

  it('holds at most 30, the oldest dropping out', () => {
    const a = Array.from({ length: 40 }, (_, i) => wrong({ questionId: `q${i}`, atMs: T0 + i * 5 * MIN * 10 }));
    const bank = mistakeBank(a, utcClock, T0 + 3 * DAY);
    expect(bank).toHaveLength(MISTAKES_MAX_OPEN);
    expect(bank[0]!.questionId).toBe('q10');
    expect(bank[bank.length - 1]!.questionId).toBe('q39');
  });

  it('is ready as a fix-up only from the next day', () => {
    const [m] = mistakeBank([wrong({ atMs: T0 + 23 * 60 * MIN })], utcClock, T0 + 23.5 * 60 * MIN);
    expect(fixupReady(m!, utcClock, T0 + 23.9 * 60 * MIN)).toBe(false);
    expect(fixupReady(m!, utcClock, T0 + DAY)).toBe(true);
  });

  it('is deterministic and independent of input order', () => {
    const rng = createRng(11);
    const a = Array.from({ length: 60 }, (_, i) =>
      attempt({ questionId: `q${rng.int(1, 6)}`, seed: rng.int(1, 2), correct: rng.next() < 0.5, atMs: T0 + i * 7 * MIN * rng.int(1, 40) }),
    );
    const now = T0 + 6 * DAY;
    const base = mistakeBank(a, utcClock, now);
    expect(mistakeBank(a, utcClock, now)).toEqual(base);
    expect(mistakeBank(rng.shuffle(a), utcClock, now)).toEqual(base);
  });
});
