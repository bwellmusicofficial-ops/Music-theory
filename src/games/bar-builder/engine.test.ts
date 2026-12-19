import { describe, expect, it } from 'vitest';
import { createRng } from '@/engine/rng';
import { rhythm } from '@/engine/rhythm';
import type { Bar } from '@/engine/types';
import { barOf, eventOf, tileId, tilesFor, type Challenge, type Tile } from './challenge';
import {
  add,
  BASE_POINTS,
  check,
  clear,
  createGame,
  FIRST_TRY_BONUS,
  LEVEL_UP_BARS,
  MAX_ADDED,
  multiplierForStreak,
  next,
  REVEAL_MS,
  resolveConfig,
  skip,
  tick,
  TIDY_BONUS,
  undo,
  type GameEvent,
  type GameState,
  type Step,
} from './engine';
import { durationOf, FAMILIES, familyOf, scenesAt, type FamilyId } from './families';

const T44 = { beats: 4, beatUnit: 4 as const };
const T68 = { beats: 6, beatUnit: 8 as const };

const tile = (kind: 'note' | 'rest', value: Tile['duration']['value'], extra: { dots?: 1; triplet?: true } = {}): Tile => ({
  id: tileId(kind, { value, ...extra }),
  kind,
  duration: durationOf({ value, ...extra }),
});

const CROTCHET = tile('note', 'crotchet');
const MINIM = tile('note', 'minim');
const QUAVER = tile('note', 'quaver');
const CROTCHET_REST = tile('rest', 'crotchet');
const MINIM_REST = tile('rest', 'minim');
const DOTTED_CROTCHET = tile('note', 'crotchet', { dots: 1 });

/** A game whose first bar is the one given (the rest of the game is the real one). */
function gameWith(challenge: Challenge, config: Parameters<typeof createGame>[0] = {}): GameState {
  return { ...createGame({ untimed: true, ...config }, createRng(1)), challenge };
}
const fourFour = (fixed: Tile[], tiles: Tile[] = [CROTCHET, MINIM, QUAVER, CROTCHET_REST, MINIM_REST]): Challenge => ({
  time: T44,
  fixed: fixed.map(eventOf),
  tiles,
  solution: [],
});

function run(state: GameState, ...steps: ((s: GameState) => Step)[]): { state: GameState; events: GameEvent[] } {
  let s = state;
  const events: GameEvent[] = [];
  for (const step of steps) {
    const r = step(s);
    s = r.state;
    events.push(...r.events);
  }
  return { state: s, events };
}
const addAll = (...tiles: Tile[]) => tiles.map((t) => (s: GameState) => add(s, t.id));

describe('multiplierForStreak', () => {
  it('is 1 for streaks 0-2, 2 for 3-5, 3 from 6, never more', () => {
    expect([0, 1, 2, 3, 5, 6, 9, 30].map(multiplierForStreak)).toEqual([1, 1, 1, 2, 2, 3, 3, 3]);
  });
});

describe('resolveConfig', () => {
  it('fills in defaults, ignores undefined and falls back from an unknown family', () => {
    expect(resolveConfig()).toMatchObject({ family: 'crotchet', roundSeconds: 90, untimed: false, untimedBars: 8, startLevel: 1 });
    expect(resolveConfig({ roundSeconds: undefined, startLevel: 9, untimedBars: 0 })).toMatchObject({ roundSeconds: 90, startLevel: 4, untimedBars: 8 });
    expect(resolveConfig({ family: 'nonsense' as FamilyId }).family).toBe('crotchet');
  });
});

describe('building a bar', () => {
  it('adds tiles in order, undoes the last, clears all', () => {
    const g = gameWith(fourFour([CROTCHET]));
    const { state, events } = run(g, ...addAll(MINIM, QUAVER), (s) => undo(s));
    expect(state.added.map((t) => t.id)).toEqual([MINIM.id]);
    expect(events.map((e) => e.type)).toEqual(['added', 'added', 'undone']);
    const cleared = run(state, (s) => add(s, CROTCHET.id), clear);
    expect(cleared.state.added).toEqual([]);
    expect(cleared.events.at(-1)).toEqual({ type: 'cleared' });
  });
  it('ignores a tile that is not on offer, an undo with nothing to undo, and more than MAX_ADDED tiles', () => {
    const g = gameWith(fourFour([CROTCHET]));
    expect(add(g, 'note-semibreve').events).toEqual([]);
    expect(undo(g).events).toEqual([]);
    expect(clear(g).events).toEqual([]);
    let s = g;
    for (let i = 0; i < MAX_ADDED + 3; i++) s = add(s, QUAVER.id).state;
    expect(s.added).toHaveLength(MAX_ADDED);
  });
  it('the bar is the fixed events then the added tiles', () => {
    const g = run(gameWith(fourFour([CROTCHET])), ...addAll(MINIM)).state;
    const bar: Bar = barOf(g.challenge, g.added);
    expect(bar.events.map((e) => e.duration.value)).toEqual(['crotchet', 'minim']);
  });
});

describe('check: length', () => {
  it('reports a short bar with the exact length missing, keeps the bar, resets the streak', () => {
    const g = { ...gameWith(fourFour([CROTCHET])), streak: 4 };
    const { state, events } = run(g, ...addAll(CROTCHET), check);
    expect(events.at(-1)).toEqual({ type: 'short', difference: { n: 1, d: 2 } });
    expect(state.feedback).toEqual({ kind: 'short', difference: { n: 1, d: 2 } });
    expect(state.phase).toBe('building');
    expect(state.added).toHaveLength(1);
    expect(state.streak).toBe(0);
    expect(state.wrongChecks).toBe(1);
  });
  it('reports a long bar with the exact extra', () => {
    const { events } = run(gameWith(fourFour([CROTCHET])), ...addAll(MINIM, MINIM), check);
    expect(events.at(-1)).toEqual({ type: 'long', difference: { n: 1, d: 4 } });
  });
  it('compound time: the difference is a whole number of quavers', () => {
    const challenge: Challenge = { time: T68, fixed: [eventOf(DOTTED_CROTCHET)], tiles: [QUAVER, DOTTED_CROTCHET], solution: [] };
    const { events } = run(gameWith(challenge), ...addAll(QUAVER), check);
    expect(events.at(-1)).toEqual({ type: 'short', difference: { n: 1, d: 4 } });
  });
  it('changing the bar clears the message', () => {
    const wrong = run(gameWith(fourFour([CROTCHET])), ...addAll(CROTCHET), check).state;
    expect(add(wrong, CROTCHET.id).state.feedback).toBeNull();
    expect(undo(wrong).state.feedback).toBeNull();
  });
  it('does nothing with an empty addition', () => {
    expect(check(gameWith(fourFour([CROTCHET]))).events).toEqual([]);
  });
});

describe('check: scoring', () => {
  it('a full, tidy bar first time scores (60 + 20 + 40) x 1', () => {
    const { state, events } = run(gameWith(fourFour([CROTCHET])), ...addAll(MINIM, CROTCHET), check);
    const solved = events.find((e) => e.type === 'solved');
    expect(solved).toMatchObject({ type: 'solved', info: { base: BASE_POINTS, firstTry: FIRST_TRY_BONUS, tidy: TIDY_BONUS, multiplier: 1, points: 120, problems: [] }, streak: 1 });
    expect(state).toMatchObject({ phase: 'solved', score: 120, streak: 1, barsSolved: 1, barsTidy: 1, barsFirstTry: 1 });
  });
  it('mending a wrong bar loses the first-try bonus but keeps the rest', () => {
    const { state } = run(gameWith(fourFour([CROTCHET])), ...addAll(MINIM), check, ...addAll(CROTCHET), check);
    expect(state.score).toBe(BASE_POINTS + TIDY_BONUS);
    expect(state.barsFirstTry).toBe(0);
    expect(state.streak).toBe(1);
  });
  it('a full bar that the rhythm engine calls untidy is solved with no tidy bonus and the engine message', () => {
    // Two crotchet rests where one minim rest is the convention.
    const g = gameWith(fourFour([CROTCHET_REST]));
    const { state, events } = run(g, ...addAll(CROTCHET_REST, MINIM), check);
    const bar = barOf(g.challenge, [CROTCHET_REST, MINIM]);
    expect(rhythm.groupingProblems(bar, T44)).not.toEqual([]);
    const solved = events.find((e) => e.type === 'solved');
    expect(solved).toMatchObject({ info: { tidy: 0, firstTry: FIRST_TRY_BONUS, points: BASE_POINTS + FIRST_TRY_BONUS } });
    expect(state.solved?.problems[0]?.message).toBe(rhythm.groupingProblems(bar, T44)[0]?.message);
    expect(state.barsTidy).toBe(0);
  });
  it('an unfinished triplet is never tidy', () => {
    const TRIPLET = tile('note', 'quaver', { triplet: true });
    const challenge: Challenge = { time: T44, fixed: [eventOf(TRIPLET), eventOf(TRIPLET)], tiles: [TRIPLET, CROTCHET, MINIM, QUAVER], solution: [] };
    // Two triplet quavers + a quaver + crotchet + minim = 4 beats, but the triplet is not whole.
    const { events } = run(gameWith(challenge), ...addAll(QUAVER, CROTCHET, MINIM), check);
    // 2/3 + 1/2 + 1 + 2 is not a whole bar: see the length first.
    expect(events.at(-1)?.type).not.toBe('solved');
    const whole = run(gameWith(challenge), ...addAll(TRIPLET, CROTCHET, MINIM), check);
    expect(whole.events.find((e) => e.type === 'solved')).toMatchObject({ info: { tidy: TIDY_BONUS } });
  });
  it('the multiplier follows the streak before the bar: bars 1-3 x1, bar 4 x2', () => {
    let g = gameWith(fourFour([CROTCHET]));
    const points: number[] = [];
    for (let i = 0; i < 4; i++) {
      const r = run({ ...g, challenge: fourFour([CROTCHET]) }, ...addAll(MINIM, CROTCHET), check);
      points.push(r.state.solved?.points ?? 0);
      g = { ...next(r.state).state };
    }
    expect(points).toEqual([120, 120, 120, 240]);
  });
  it('a wrong check, then a skip, reset the streak', () => {
    const g = { ...gameWith(fourFour([CROTCHET])), streak: 5 };
    expect(skip(g).state.streak).toBe(0);
    expect(skip(g).state).toMatchObject({ barsSkipped: 1, barNumber: 2 });
  });
  it('level rises after LEVEL_UP_BARS solved bars and never falls', () => {
    let g = gameWith(fourFour([CROTCHET]));
    const levels: number[] = [];
    for (let i = 0; i < LEVEL_UP_BARS * 2; i++) {
      const r = run({ ...g, challenge: fourFour([CROTCHET]) }, ...addAll(MINIM, CROTCHET), check);
      g = next(r.state).state;
      levels.push(g.level);
    }
    expect(levels).toEqual([1, 1, 2, 2, 2, 3]);
    expect(run({ ...g, challenge: fourFour([CROTCHET]) }, ...addAll(CROTCHET), check).state.level).toBe(3);
  });
});

describe('rounds', () => {
  it('an untimed round ends after untimedBars bars solved or skipped, and says what slipped', () => {
    let g = gameWith(fourFour([CROTCHET]), { untimedBars: 3 });
    g = run(g, ...addAll(CROTCHET), check).state; // short on a 4/4 bar
    g = run(g, ...addAll(MINIM), check).state; // mended
    g = next(g).state;
    g = skip({ ...g, challenge: fourFour([CROTCHET]) }).state;
    const last = run({ ...g, challenge: fourFour([CROTCHET]) }, ...addAll(MINIM, CROTCHET), check);
    const done = next(last.state);
    expect(done.state.phase).toBe('finished');
    const result = done.events.find((e) => e.type === 'finished');
    expect(result).toMatchObject({ result: { solved: 2, skipped: 1, wrongChecks: 1, untimed: true } });
    if (result?.type === 'finished') expect(result.result.slips).toEqual([{ name: '4/4', time: T44, short: 1, long: 0, skipped: 1, total: 2 }]);
  });
  it('a timed round runs the clock, moves on after a solved bar, and ends at zero', () => {
    const g = gameWith(fourFour([CROTCHET]), { untimed: false, roundSeconds: 10 });
    expect(g.roundLeftMs).toBe(10_000);
    const solved = run(g, ...addAll(MINIM, CROTCHET), check).state;
    expect(solved.revealLeftMs).toBe(REVEAL_MS);
    const part = tick(solved, REVEAL_MS - 100);
    expect(part.state.phase).toBe('solved');
    const moved = tick(part.state, 200);
    expect(moved.state).toMatchObject({ phase: 'building', barNumber: 2 });
    expect(moved.events.map((e) => e.type)).toEqual(['bar']);
    const over = tick(moved.state, 20_000);
    expect(over.state.phase).toBe('finished');
    expect(over.events.map((e) => e.type)).toEqual(['finished']);
    expect(tick(over.state, 1000).events).toEqual([]);
  });
  it('untimed rounds ignore the clock and wait for Next', () => {
    const solved = run(gameWith(fourFour([CROTCHET])), ...addAll(MINIM, CROTCHET), check).state;
    expect(tick(solved, 60_000).state).toBe(solved);
    expect(solved.revealLeftMs).toBeNull();
  });
  it('cannot add, check or skip once the bar is solved or the round over', () => {
    const solved = run(gameWith(fourFour([CROTCHET])), ...addAll(MINIM, CROTCHET), check).state;
    expect(add(solved, CROTCHET.id).events).toEqual([]);
    expect(check(solved).events).toEqual([]);
    expect(skip(solved).events).toEqual([]);
    expect(next(gameWith(fourFour([CROTCHET]))).events).toEqual([]);
  });
  it('the same seed gives the same bars', () => {
    const a = createGame({ family: 'compound' }, createRng(5));
    const b = createGame({ family: 'compound' }, createRng(5));
    expect(a.challenge).toEqual(b.challenge);
  });
});

describe('a perfect round, played from the stored solutions', () => {
  for (const family of FAMILIES) {
    it(`${family.id}: ten bars, every one solved first time and tidy, and the level rises`, () => {
      let g = createGame({ family: family.id, untimed: true, untimedBars: 10 }, createRng(11));
      const times = new Set<string>();
      for (let i = 0; i < 10; i++) {
        times.add(`${g.challenge.time.beats}/${g.challenge.time.beatUnit}`);
        const ids = g.challenge.solution;
        const r = run(g, ...ids.map((id) => (s: GameState) => add(s, id)), check);
        expect(r.events.find((e) => e.type === 'solved'), `bar ${i + 1}`).toMatchObject({ info: { tidy: TIDY_BONUS, firstTry: FIRST_TRY_BONUS } });
        g = next(r.state).state;
      }
      expect(g.phase).toBe('finished');
      expect(g.result).toMatchObject({ solved: 10, tidy: 10, firstTry: 10, wrongChecks: 0, skipped: 0, slips: [] });
      expect(g.result?.maxLevel).toBe(4);
      expect(times.size).toBeGreaterThan(1);
    });
  }
});

describe('families data', () => {
  it('has no breve tile, no 4/8, triplets only as quavers over a crotchet beat, and sorted-by-level scenes', () => {
    for (const family of FAMILIES) {
      for (const scene of family.scenes) {
        expect(`${scene.time.beats}/${scene.time.beatUnit}`).not.toBe('4/8');
        for (const spec of [...scene.notes, ...scene.rests]) {
          expect(spec.value).not.toBe('breve');
          if (spec.triplet) {
            expect(spec.value).toBe('quaver');
            expect(scene.time.beatUnit).toBe(4);
          }
        }
      }
      expect(scenesAt(family, 1).length).toBeGreaterThan(0);
      expect(tilesFor(scenesAt(familyOf(family.id), 1)[0]!, 1).length).toBeGreaterThanOrEqual(3);
    }
  });
});
