import { describe, expect, it } from 'vitest';
import { rhythm } from '@/engine/rhythm';
import { createRng } from '@/engine/rng';
import type { Fraction, TimeSignature } from '@/engine/types';
import { GRADE_TIMES, allowedAt, buildBar, canFillBar, dur, isQuadruple, noteCandidates, tripletCandidate, tripletEvents } from './bars';
import { gradeTimeSchema } from './bars-schema';

const T = (beats: number, beatUnit: TimeSignature['beatUnit']): TimeSignature => ({ beats, beatUnit });
const at = (n: number, d: number): Fraction => ({ n, d });
const names = (time: TimeSignature, offset: Fraction, values: ReturnType<typeof dur>[], extra = [] as ReturnType<typeof noteCandidates>) =>
  allowedAt(offset, time, [...noteCandidates(values), ...extra]).map((c) => (c.kind === 'triplet' ? 'triplet' : `${c.duration.value}${'.'.repeat(c.duration.dots)}`));

describe('gradeTimeSchema', () => {
  it('accepts the ten Grade 1 to 3 signatures, with a symbol where one belongs, and nothing else', () => {
    for (const t of GRADE_TIMES) expect(gradeTimeSchema.safeParse(t).success, `${t.beats}/${t.beatUnit}`).toBe(true);
    expect(gradeTimeSchema.safeParse({ beats: 4, beatUnit: 4, symbol: 'common' }).success).toBe(true);
    expect(gradeTimeSchema.safeParse({ beats: 2, beatUnit: 2, symbol: 'cut' }).success).toBe(true);
    for (const t of [T(4, 8), T(5, 4), T(6, 4), T(2, 8), T(1, 4), T(3, 16)]) expect(gradeTimeSchema.safeParse(t).success, `${t.beats}/${t.beatUnit}`).toBe(false);
  });
});

describe('allowedAt, Grade 2 and 3 rules', () => {
  it('the middle of the bar is respected in 4/4, 4/2 and 12/8, and only there', () => {
    expect([T(4, 4), T(4, 2), T(12, 8), T(3, 4)].map(isQuadruple)).toEqual([true, true, true, false]);
    // Beat 2 of 4/4: a minim would cross the middle.
    expect(names(T(4, 4), at(1, 4), [dur('minim'), dur('crotchet')])).toEqual(['crotchet']);
    // Beat 2 of 4/2: a semibreve would cross the middle.
    expect(names(T(4, 2), at(1, 2), [dur('semibreve'), dur('minim')])).toEqual(['minim']);
    // Beat 2 of 3/4 and 3/2 have no middle: the long note is fine.
    expect(names(T(3, 4), at(1, 4), [dur('minim'), dur('crotchet')])).toEqual(['minim', 'crotchet']);
    expect(names(T(3, 2), at(1, 2), [dur('semibreve'), dur('minim')])).toEqual(['semibreve', 'minim']);
    // Beat 2 of 12/8: a dotted minim (two beats) would cross the middle.
    expect(names(T(12, 8), at(3, 8), [dur('minim', 1), dur('crotchet', 1)])).toEqual(['crotchet.']);
  });

  it('off the beat a note ends by the next felt beat: minim in x/2, quaver in 3/8, dotted crotchet in compound time', () => {
    expect(names(T(2, 2), at(1, 4), [dur('minim'), dur('crotchet'), dur('quaver')])).toEqual(['crotchet', 'quaver']);
    expect(names(T(3, 8), at(1, 16), [dur('quaver'), dur('semiquaver')])).toEqual(['semiquaver']);
    expect(names(T(6, 8), at(1, 8), [dur('crotchet', 1), dur('crotchet'), dur('quaver')])).toEqual(['crotchet', 'quaver']);
    expect(names(T(6, 8), at(2, 8), [dur('crotchet', 1), dur('crotchet'), dur('quaver')])).toEqual(['quaver']);
    expect(names(T(9, 8), at(3, 8), [dur('crotchet', 1), dur('crotchet'), dur('quaver')])).toEqual(['crotchet.', 'crotchet', 'quaver']);
  });

  it('a triplet group is offered only on a crotchet beat of 2/4, 3/4 and 4/4, and after the plain candidates', () => {
    const extra = [tripletCandidate];
    expect(names(T(2, 4), at(0, 1), [dur('crotchet')], extra)).toEqual(['crotchet', 'triplet']);
    expect(names(T(2, 4), at(1, 8), [dur('quaver')], extra)).toEqual(['quaver']);
    expect(names(T(2, 4), at(1, 4), [dur('crotchet')], extra)).toEqual(['crotchet', 'triplet']);
    // Does not fit: the last beat of the bar is taken.
    expect(names(T(2, 4), at(1, 2), [dur('crotchet')], extra)).toEqual([]);
    for (const t of [T(2, 2), T(3, 2), T(6, 8), T(3, 8), T(12, 8)]) expect(names(t, at(0, 1), [dur('quaver')], extra), `${t.beats}/${t.beatUnit}`).toEqual(['quaver']);
    // Beat 2 of 4/4: a triplet ends exactly at the middle: fine.
    expect(names(T(4, 4), at(1, 4), [dur('crotchet')], extra)).toEqual(['crotchet', 'triplet']);
  });

  it('in compound time a crotchet rest never starts on the second quaver of a beat (owner ruling 4)', () => {
    const rest = (v: 'crotchet' | 'quaver') => ({ kind: 'rest' as const, duration: dur(v) });
    const list = [rest('crotchet'), rest('quaver')];
    const offered = (offset: Fraction) => allowedAt(offset, T(6, 8), list).map((c) => c.duration.value);
    expect(offered(at(0, 1))).toEqual(['crotchet', 'quaver']);
    expect(offered(at(1, 8))).toEqual(['quaver']);
    expect(offered(at(2, 8))).toEqual(['quaver']);
    expect(offered(at(3, 8))).toEqual(['crotchet', 'quaver']);
    // Simple time keeps its crotchet rest after a quaver of a longer beat.
    expect(allowedAt(at(1, 8), T(2, 2), list).map((c) => c.duration.value)).toEqual(['crotchet', 'quaver']);
  });
});

describe('buildBar and canFillBar', () => {
  it('a triplet is one pick and three events of one crotchet together', () => {
    const events = tripletEvents();
    expect(events).toHaveLength(3);
    expect(rhythm.eventsLength(events)).toEqual(at(1, 4));
    expect(rhythm.tupletGroups({ events })).toEqual([expect.objectContaining({ from: 0, to: 2, complete: true, unit: 'quaver' })]);
    let picks = 0;
    const base = createRng(1);
    const rng = { ...base, pick: <X,>(items: readonly X[]): X => { picks += 1; return items[items.length - 1] as X; } };
    const bar = buildBar(rng, T(2, 4), [...noteCandidates([dur('crotchet')]), tripletCandidate])!;
    expect(bar.events).toHaveLength(6);
    expect(picks).toBe(2);
  });

  it('canFillBar says whether the values can make a clean bar', () => {
    expect(canFillBar(T(4, 4), [dur('crotchet'), dur('minim')])).toBe(true);
    expect(canFillBar(T(6, 8), [dur('crotchet'), dur('minim'), dur('semibreve')])).toBe(false);
    expect(canFillBar(T(6, 8), [dur('crotchet', 1), dur('crotchet'), dur('quaver')])).toBe(true);
    expect(canFillBar(T(3, 8), [dur('crotchet', 1), dur('crotchet'), dur('quaver')])).toBe(true);
    // A time the grade schema refuses is that schema's business.
    expect(canFillBar(T(5, 4), [dur('crotchet')])).toBe(true);
  });
});
