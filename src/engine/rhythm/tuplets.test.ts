import { describe, expect, it } from 'vitest';
import type { Bar, Duration } from '../types';
import { rhythm } from './index';
import { bar } from './test-helpers';

/** [from, to, unit, complete] for each group, plus the length as "n/d". */
function summary(b: Bar) {
  return rhythm.tupletGroups(b).map((g) => [g.from, g.to, g.unit ?? null, g.complete, `${g.length.n}/${g.length.d}`]);
}

function withTuplet(text: string, actual: number, normal: number): Bar {
  const b = bar(text);
  return {
    events: b.events.map((e) => ({ ...e, duration: { ...e.duration, tuplet: { actual, normal } } as Duration })),
  };
}

describe('rhythm.tupletGroups (groups by length, not by note count)', () => {
  it.each<[string, string, (string | number | boolean | null)[][]]>([
    ['three triplet quavers fill one crotchet', 'q3 q3 q3 c', [[0, 2, 'quaver', true, '1/4']]],
    ['two quaver triplets in 2/4 are two groups', 'q3 q3 q3 q3 q3 q3', [[0, 2, 'quaver', true, '1/4'], [3, 5, 'quaver', true, '1/4']]],
    // The case the stave got wrong by counting three events: a crotchet and quaver triplet is two events.
    [
      'triplet crotchet and quaver, then three triplet quavers (2/4)',
      'c3 q3 q3 q3 q3',
      [[0, 1, 'quaver', true, '1/4'], [2, 4, 'quaver', true, '1/4']],
    ],
    ['quaver then crotchet', 'q3 c3 c', [[0, 1, 'quaver', true, '1/4']]],
    ['a triplet with a rest in it', 'q3 rq3 q3 c', [[0, 2, 'quaver', true, '1/4']]],
    ['crotchet triplet in a minim beat (2/2)', 'c3 c3 c3 m', [[0, 2, 'crotchet', true, '1/2']]],
    ['minim and crotchet triplet', 'm3 c3 m', [[0, 1, 'crotchet', true, '1/2']]],
    ['semiquaver triplet in a quaver beat (3/8)', 'x3 x3 x3 q q', [[0, 2, 'semiquaver', true, '1/8']]],
    ['plain events are in no group', 'c c c c', []],
    ['an incomplete run at the bar end', 'c c q3 q3', [[2, 3, null, false, '1/6']]],
    ['an incomplete run cut by a plain note', 'q3 q3 c q3 q3 q3', [[0, 1, null, false, '1/6'], [3, 5, 'quaver', true, '1/4']]],
  ])('%s', (_name, text, want) => {
    expect(summary(bar(text))).toEqual(want);
  });

  it('a run with a different ratio starts a new group', () => {
    const b: Bar = { events: [...bar('q3 q3').events, ...withTuplet('q q', 2, 3).events] };
    expect(summary(b)).toEqual([
      [0, 1, null, false, '1/6'],
      [2, 3, 'quaver', true, '3/8'],
    ]);
  });

  it.each<[string, string, number, number, string, string]>([
    ['duplet quavers in 6/8 last a dotted crotchet', 'q q', 2, 3, 'quaver', '3/8'],
    ['quadruplet quavers in 6/8', 'q q q q', 4, 3, 'quaver', '3/8'],
    ['quintuplet semiquavers in a crotchet', 'x x x x x', 5, 4, 'semiquaver', '1/4'],
  ])('%s', (_name, text, actual, normal, unit, length) => {
    const g = rhythm.tupletGroups(withTuplet(text, actual, normal));
    expect(g).toHaveLength(1);
    expect(g[0]).toMatchObject({ from: 0, actual, normal, unit, complete: true });
    expect(`${g[0]!.length.n}/${g[0]!.length.d}`).toBe(length);
  });

  it('every complete group lasts exactly its normal number of units', () => {
    const b = bar('c3 q3 q3 c3 q3 q3 q3');
    for (const g of rhythm.tupletGroups(b)) {
      expect(rhythm.compareFractions(rhythm.eventsLength(b.events.slice(g.from, g.to + 1)), g.length)).toBe(0);
    }
  });

  it('does not change the bar', () => {
    const b = bar('c3 q3 q3 q3 q3');
    const copy = structuredClone(b);
    rhythm.tupletGroups(b);
    expect(b).toEqual(copy);
  });
});

describe('rhythm.tupletGroups: documented limits', () => {
  it('a subdivided triplet (q x x q) is split in two groups; the timing is the same either way', () => {
    const b = bar('q3 x3 x3 q3');
    expect(summary(b)).toEqual([
      [0, 1, 'semiquaver', true, '1/8'],
      [2, 3, 'semiquaver', true, '1/8'],
    ]);
    expect(rhythm.compareFractions(rhythm.eventsLength(b.events), { n: 1, d: 4 })).toBe(0);
  });

  it('a lone triplet dotted minim is not a group on its own', () => {
    expect(summary(bar('m.3'))).toEqual([[0, 0, null, false, '1/2']]);
  });
});
