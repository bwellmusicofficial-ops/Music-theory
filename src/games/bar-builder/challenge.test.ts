import { describe, expect, it } from 'vitest';
import { createRng } from '@/engine/rng';
import { rhythm } from '@/engine/rhythm';
import { barOf, eventOf, findTidyCompletion, generateChallenge, lengthOf, tidyProblems, tileId, tilesFor, timeKey, type Tile } from './challenge';
import { durationOf, FAMILIES, scenesAt } from './families';

const tile = (kind: 'note' | 'rest', value: Tile['duration']['value'], extra: { dots?: 1; triplet?: true } = {}): Tile => ({
  id: tileId(kind, { value, ...extra }),
  kind,
  duration: durationOf({ value, ...extra }),
});
const T24 = { beats: 2, beatUnit: 4 as const };
const T44 = { beats: 4, beatUnit: 4 as const };

describe('tidyProblems', () => {
  it('is the engine grouping problems, plus a triplet that is not whole', () => {
    const rests = { events: [tile('rest', 'crotchet'), tile('rest', 'crotchet'), tile('note', 'minim')].map(eventOf) };
    expect(tidyProblems(rests, T44)).toEqual(rhythm.groupingProblems(rests, T44));
    expect(tidyProblems(rests, T44)).not.toEqual([]);

    const tq = tile('note', 'quaver', { triplet: true });
    // Full length (two beats) but the triplet is split by a crotchet.
    const split = { events: [tq, tq, tile('note', 'crotchet'), tq].map(eventOf) };
    expect(rhythm.checkBarLength(split, T24).status).toBe('complete');
    const problems = tidyProblems(split, T24);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatchObject({ message: expect.stringContaining('triplet') });

    const whole = { events: [tq, tq, tq, tile('note', 'crotchet')].map(eventOf) };
    expect(tidyProblems(whole, T24)).toEqual([]);
  });
});

describe('findTidyCompletion', () => {
  it('finds the fewest-looking tidy way to finish, and null when none exists', () => {
    const tiles = [tile('note', 'crotchet'), tile('note', 'minim'), tile('note', 'quaver')];
    expect(findTidyCompletion(T44, [eventOf(tile('note', 'crotchet'))], tiles)).toEqual(['note-minim', 'note-crotchet']);
    // Nothing shorter than a minim can fill half a bar from a dotted crotchet... with only minims on offer.
    expect(findTidyCompletion(T44, [eventOf(tile('note', 'crotchet'))], [tile('note', 'minim')])).toBeNull();
  });
});

describe('generateChallenge', () => {
  for (const family of FAMILIES) {
    for (let level = 1; level <= 4; level++) {
      it(`${family.id}, level ${level}: 30 seeds, every bar has events to start, room to fill, and a tidy finish`, () => {
        const seenTimes = new Set<string>();
        for (let seed = 1; seed <= 30; seed++) {
          const c = generateChallenge(family, level, createRng(seed * 31 + level));
          const times = scenesAt(family, level).map((s) => timeKey(s.time));
          expect(times).toContain(timeKey(c.time));
          seenTimes.add(timeKey(c.time));
          expect(c.fixed.length).toBeGreaterThan(0);
          const full = rhythm.barLength(c.time);
          expect(rhythm.compareFractions(lengthOf(c.fixed), full)).toBeLessThan(0);
          // Tile ids are unique and the solution only uses tiles on offer.
          const ids = c.tiles.map((t) => t.id);
          expect(new Set(ids).size).toBe(ids.length);
          const byId = new Map(c.tiles.map((t) => [t.id, t]));
          const done = barOf(c, c.solution.map((id) => byId.get(id)!));
          expect(c.solution.every((id) => byId.has(id))).toBe(true);
          expect(rhythm.checkBarLength(done, c.time).status).toBe('complete');
          expect(tidyProblems(done, c.time)).toEqual([]);
          // Tile pictures and names exist for every tile.
          for (const t of c.tiles) expect(rhythm.noteValueName(t.duration, 'uk').length).toBeGreaterThan(0);
        }
        expect(seenTimes.size).toBeGreaterThan(0);
      });
    }
  }

  it('does not repeat the time signature of the last bar when the level has a choice', () => {
    const crotchet = FAMILIES.find((f) => f.id === 'crotchet')!;
    for (let seed = 1; seed <= 25; seed++) {
      expect(timeKey(generateChallenge(crotchet, 2, createRng(seed), '3/4').time)).not.toBe('3/4');
    }
  });

  it('level 1 of triplets always leaves a triplet unfinished, so one must be tapped', () => {
    const triplets = FAMILIES.find((f) => f.id === 'triplets')!;
    for (let seed = 1; seed <= 25; seed++) {
      const c = generateChallenge(triplets, 1, createRng(seed));
      const bar = { events: c.fixed };
      expect(rhythm.tupletGroups(bar).some((g) => !g.complete)).toBe(true);
      expect(c.solution).toContain('note-quaver-triplet');
    }
  });

  it('is deterministic for a seed and varies across seeds', () => {
    const compound = FAMILIES.find((f) => f.id === 'compound')!;
    const a = generateChallenge(compound, 3, createRng(9));
    expect(generateChallenge(compound, 3, createRng(9))).toEqual(a);
    const distinct = new Set(Array.from({ length: 20 }, (_, i) => JSON.stringify(generateChallenge(compound, 3, createRng(i + 1)).fixed)));
    expect(distinct.size).toBeGreaterThan(3);
  });

  it('level 1 offers only the simplest tiles', () => {
    for (const family of FAMILIES) {
      for (const scene of scenesAt(family, 1)) expect(tilesFor(scene, 1).length).toBeLessThanOrEqual(5);
    }
  });
});
