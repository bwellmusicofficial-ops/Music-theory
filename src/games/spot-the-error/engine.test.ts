import { describe, expect, it } from 'vitest';
import { createRng } from '@/engine/rng';
import { createGame, giveUp, isHit, multiplierForStreak, next, passageMs, tap, tick, MAX_WRONG_TAPS, type GameState, type Tap } from './engine';

const hitFor = (s: GameState): Tap => {
  const t = s.item.target;
  return t.type === 'key-signature' ? { type: 'key-signature' } : { type: 'event', bar: t.bar, event: t.type === 'event' ? t.event : 0 };
};
const missFor = (s: GameState): Tap => {
  for (let bar = 0; bar < s.item.passage.bars.length; bar += 1) {
    const e: Tap = { type: 'event', bar, event: 0 };
    if (!isHit(s.item, e)) return e;
  }
  return { type: 'key-signature' };
};
const newGame = (extra = {}) => createGame({ deck: 'grade-2', ...extra }, createRng(4));

describe('spot the error engine', () => {
  it('a find scores (10 + 5 first try + speed) times the multiplier, and the speed bonus follows the bar', () => {
    let s = newGame();
    expect(passageMs(1)).toBe(30000);
    s = tick(s, 15000).state;
    const step = tap(s, hitFor(s));
    // 10 + 5 + floor(10 * 15000 / 30000) = 20
    expect(step.state.points).toBe(20);
    expect(step.state.score).toBe(20);
    expect(step.state.phase).toBe('reveal');
  });

  it('a wrong tap loses the first-try bonus and the streak; the second wrong tap gives the passage up', () => {
    let s = newGame({ untimed: true });
    const a = tap(s, missFor(s));
    expect(a.events[0]).toMatchObject({ type: 'wrong', triesLeft: MAX_WRONG_TAPS - 1 });
    expect(a.state.phase).toBe('asking');
    const b = tap(a.state, hitFor(a.state));
    // untimed: no speed bonus; 10 without the first-try 5
    expect(b.state.points).toBe(10);
    s = newGame({ untimed: true });
    s = tap(s, missFor(s)).state;
    const out = tap(s, missFor(s));
    expect(out.state.phase).toBe('reveal');
    expect(out.state.outcome).toBe('missed');
    expect(out.state.missed).toBe(1);
    expect(out.state.stats[out.state.item.kind]).toMatchObject({ found: 0, missed: 1 });
  });

  it('the bar running out gives a timeout and the explanation waits for Next', () => {
    let s = newGame({ passageMs: 3000 });
    s = tick(s, 2999).state;
    expect(s.phase).toBe('asking');
    const out = tick(s, 2);
    expect(out.events[0]).toEqual({ type: 'timeout' });
    expect(out.state.outcome).toBe('timeout');
    expect(tick(out.state, 100000).state.phase).toBe('reveal');
    expect(next(out.state).state.number).toBe(2);
  });

  it('a timed find moves on by itself after the reveal; untimed has no clock and waits', () => {
    let s = newGame();
    s = tap(s, hitFor(s)).state;
    expect(tick(s, 4000).state.phase).toBe('reveal');
    expect(tick(s, 4500).state.number).toBe(2);
    let u = newGame({ untimed: true });
    expect(u.leftMs).toBeNull();
    expect(tick(u, 60000).state).toBe(u);
    u = tap(u, hitFor(u)).state;
    expect(tick(u, 60000).state.phase).toBe('reveal');
  });

  it('multiplier rises every three finds and level every three finds, never past the top', () => {
    expect([0, 2, 3, 5, 6, 20].map(multiplierForStreak)).toEqual([1, 1, 2, 2, 3, 3]);
    let s = newGame({ untimed: true, passages: 12 });
    const levels: number[] = [];
    for (let i = 0; i < 12; i += 1) {
      s = tap(s, hitFor(s)).state;
      levels.push(s.level);
      s = next(s).state;
    }
    expect(levels).toEqual([1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5].slice(0, 12));
    expect(s.phase).toBe('finished');
  });

  it('a round ends after its passages with a result that lists the kinds missed', () => {
    let s = newGame({ untimed: true, passages: 3 });
    s = tap(s, hitFor(s)).state;
    s = next(s).state;
    s = tap(s, missFor(s)).state;
    s = tap(s, missFor(s)).state;
    const missedKind = s.item.kind;
    s = next(s).state;
    s = tap(s, hitFor(s)).state;
    const end = next(s);
    expect(end.state.phase).toBe('finished');
    const result = end.state.result!;
    expect(result).toMatchObject({ found: 2, missed: 1, timedOut: 0, untimed: true, deck: 'grade-2' });
    expect(result.accuracy).toBeCloseTo(2 / 3);
    expect(result.slips).toEqual([{ kind: missedKind, found: 0, missed: 1 }]);
  });

  it('showing the answer counts as missed and resets the streak', () => {
    let s = newGame({ untimed: true });
    s = next(tap(s, hitFor(s)).state).state;
    const out = giveUp(s);
    expect(out.state).toMatchObject({ phase: 'reveal', outcome: 'missed', missed: 1, streak: 0 });
    expect(giveUp(out.state).state).toBe(out.state);
  });

  it('never repeats a kind twice running', () => {
    let s = newGame({ untimed: true, passages: 30 });
    let last = s.item.kind;
    for (let i = 1; i < 30; i += 1) {
      s = next(tap(s, hitFor(s)).state).state;
      if (s.phase === 'finished') break;
      expect(s.item.kind).not.toBe(last);
      last = s.item.kind;
    }
  });
});
