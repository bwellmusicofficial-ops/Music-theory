import { describe, expect, it } from 'vitest';
import { TheoryError } from '../api';
import type { TimeSignature } from '../types';
import { rhythm } from './index';
import { T } from './test-helpers';

const name = (d: { value: string; dots: number }) => `${d.dots ? 'dotted ' : ''}${d.value}`;

describe('rhythm.beatInfo', () => {
  it.each<[TimeSignature, string, number, string, string, number, string]>([
    // time, kind, beats, beat, division, per beat, count unit
    [T(2, 4), 'simple', 2, 'crotchet', 'quaver', 2, 'crotchet'],
    [T(3, 4), 'simple', 3, 'crotchet', 'quaver', 2, 'crotchet'],
    [T(4, 4), 'simple', 4, 'crotchet', 'quaver', 2, 'crotchet'],
    [T(2, 2), 'simple', 2, 'minim', 'crotchet', 2, 'minim'],
    [T(3, 2), 'simple', 3, 'minim', 'crotchet', 2, 'minim'],
    [T(4, 2), 'simple', 4, 'minim', 'crotchet', 2, 'minim'],
    [T(3, 8), 'simple', 3, 'quaver', 'semiquaver', 2, 'quaver'],
    [T(6, 8), 'compound', 2, 'dotted crotchet', 'quaver', 3, 'quaver'],
    [T(9, 8), 'compound', 3, 'dotted crotchet', 'quaver', 3, 'quaver'],
    [T(12, 8), 'compound', 4, 'dotted crotchet', 'quaver', 3, 'quaver'],
    [T(6, 4), 'compound', 2, 'dotted minim', 'crotchet', 3, 'crotchet'],
    [T(6, 16), 'compound', 2, 'dotted quaver', 'semiquaver', 3, 'semiquaver'],
  ])('%o', (time, kind, beats, beat, division, per, unit) => {
    const info = rhythm.beatInfo(time);
    expect([info.kind, info.beatsPerBar, name(info.beat), name(info.division), info.divisionsPerBeat, name(info.countUnit)]).toEqual([
      kind,
      beats,
      beat,
      division,
      per,
      unit,
    ]);
  });

  it('C and alla breve are 4/4 and 2/2', () => {
    expect(rhythm.beatInfo({ beats: 4, beatUnit: 4, symbol: 'common' })).toEqual(rhythm.beatInfo(T(4, 4)));
    expect(rhythm.beatInfo({ beats: 2, beatUnit: 2, symbol: 'cut' })).toEqual(rhythm.beatInfo(T(2, 2)));
  });

  it('irregular metres throw', () => {
    expect(() => rhythm.beatInfo(T(5, 4))).toThrow(TheoryError);
    expect(() => rhythm.countLength({ n: 1, d: 4 }, T(7, 8))).toThrow(TheoryError);
  });
});

describe('rhythm.countLength', () => {
  it.each<[string, { n: number; d: number }, TimeSignature, string]>([
    ['a dotted crotchet in 6/8 is 3 quavers', { n: 3, d: 8 }, T(6, 8), '3/1'],
    ['a full bar of 6/8 is 6 quavers', { n: 3, d: 4 }, T(6, 8), '6/1'],
    ['seven quavers in 6/8', { n: 7, d: 8 }, T(6, 8), '7/1'],
    ['a semibreve in 2/2 is 2 minim beats', { n: 1, d: 1 }, T(2, 2), '2/1'],
    ['a crotchet in 2/2 is half a minim beat', { n: 1, d: 4 }, T(2, 2), '1/2'],
    ['a quaver in 3/4 is half a beat', { n: 1, d: 8 }, T(3, 4), '1/2'],
    ['a crotchet in 3/8 is 2 quaver beats', { n: 1, d: 4 }, T(3, 8), '2/1'],
    ['a breve in 4/2 is 4 minim beats', { n: 2, d: 1 }, T(4, 2), '4/1'],
  ])('%s', (_name, length, time, want) => {
    const f = rhythm.countLength(length, time);
    expect(`${f.n}/${f.d}`).toBe(want);
  });
});

describe('rhythm.describeBeat', () => {
  it.each<[TimeSignature, 'uk' | 'us', string]>([
    [T(6, 8), 'uk', 'two dotted crotchet beats in a bar, with three quavers in each beat'],
    [T(9, 8), 'uk', 'three dotted crotchet beats in a bar, with three quavers in each beat'],
    [T(12, 8), 'uk', 'four dotted crotchet beats in a bar, with three quavers in each beat'],
    [T(6, 8), 'us', 'two dotted quarter note beats in a measure, with three eighth notes in each beat'],
    [T(2, 2), 'uk', 'two minim beats in a bar'],
    [T(3, 2), 'uk', 'three minim beats in a bar'],
    [T(4, 2), 'us', 'four half note beats in a measure'],
    [T(3, 8), 'uk', 'three quaver beats in a bar'],
    [T(3, 4), 'uk', 'three crotchet beats in a bar'],
    [T(3, 4), 'us', 'three quarter note beats in a measure'],
  ])('%o %s', (time, terminology, want) => {
    expect(rhythm.describeBeat(time, terminology)).toBe(want);
  });
});
