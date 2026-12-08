import { describe, expect, it } from 'vitest';
import { TheoryError } from '@/engine/api';
import { BAR, BAR_CAP, beatName, beats, nv, nvs, pitchName, where } from './reason-helpers';

const dur = (value: Parameters<typeof nv>[0]['value'], dots: 0 | 1 | 2 = 0) => ({ value, dots });
const frac = (n: number, d: number) => ({ n, d });
const common = { beats: 4, beatUnit: 4 as const };

describe('nv and nvs', () => {
  it('writes the note value as a glossary link', () => {
    expect(nv(dur('minim'))).toBe('[[minim|minim]]');
    expect(nvs(dur('crotchet'))).toBe('[[crotchet|crotchets]]');
  });
  it('puts the dots outside the link', () => {
    expect(nv(dur('minim', 1))).toBe('dotted [[minim|minim]]');
    expect(nv(dur('quaver', 2))).toBe('double-dotted [[quaver|quaver]]');
    expect(nvs(dur('minim', 1))).toBe('dotted [[minim|minims]]');
  });
});

describe('BAR and BAR_CAP', () => {
  it('are glossary links to bar', () => {
    expect(BAR).toBe('[[bar|bar]]');
    expect(BAR_CAP).toBe('[[bar|Bar]]');
  });
});

describe('pitchName', () => {
  it('uses the display glyphs', () => {
    expect(pitchName({ letter: 'F', accidental: 1 })).toBe('F♯');
    expect(pitchName({ letter: 'B', accidental: -1 })).toBe('B♭');
    expect(pitchName({ letter: 'G', accidental: 0 })).toBe('G');
  });
});

describe('where', () => {
  const table: [number, string][] = [
    [0, 'on the bottom line'],
    [1, 'in the bottom space'],
    [2, 'on the second line'],
    [3, 'in the second space'],
    [4, 'on the middle line'],
    [5, 'in the third space'],
    [6, 'on the fourth line'],
    [7, 'in the top space'],
    [8, 'on the top line'],
    [-1, 'just below the bottom line'],
    [9, 'just above the top line'],
    [-2, 'on the first ledger line below the [[stave|stave]]'],
    [10, 'on the first ledger line above the [[stave|stave]]'],
    [-3, 'just below the first ledger line below the [[stave|stave]]'],
    [11, 'just above the first ledger line above the [[stave|stave]]'],
    [-4, 'on the second ledger line below the [[stave|stave]]'],
    [12, 'on the second ledger line above the [[stave|stave]]'],
    [-5, 'just below the second ledger line below the [[stave|stave]]'],
    [-6, 'on the third ledger line below the [[stave|stave]]'],
    [-7, 'far below the [[stave|stave]]'],
    [-9, 'far below the [[stave|stave]]'],
    [13, 'just above the second ledger line above the [[stave|stave]]'],
    [14, 'on the third ledger line above the [[stave|stave]]'],
    [15, 'far above the [[stave|stave]]'],
    [20, 'far above the [[stave|stave]]'],
  ];
  it.each(table)('position %i is "%s"', (pos, text) => {
    expect(where(pos)).toBe(text);
  });
  it('rejects a position that is not a whole number', () => {
    expect(() => where(1.5)).toThrow(TheoryError);
  });
});

describe('beats', () => {
  const cases: [string, ReturnType<typeof frac>, Parameters<typeof beats>[1], string][] = [
    ['one crotchet in 4/4', frac(1, 4), common, '1 beat'],
    ['a minim in 4/4', frac(1, 2), common, '2 beats'],
    ['a semibreve in 4/4', frac(1, 1), common, '4 beats'],
    ['a dotted crotchet in 4/4', frac(3, 8), common, '1½ beats'],
    ['a quaver in 4/4', frac(1, 8), common, '½ beat'],
    ['a semiquaver in 4/4', frac(1, 16), common, '¼ beat'],
    ['three semiquavers in 4/4', frac(3, 16), common, '¾ beat'],
    ['seven semiquavers in 4/4', frac(7, 16), common, '1¾ beats'],
    ['a demisemiquaver in 4/4', frac(1, 32), common, '1 [[demisemiquaver|demisemiquaver]]'],
    ['five demisemiquavers in 4/4', frac(5, 32), common, '5 [[demisemiquaver|demisemiquavers]]'],
    ['a minim in 3/8 (beat = quaver)', frac(1, 2), { beats: 3, beatUnit: 8 }, '4 [[quaver|quaver]] beats'],
    ['a minim in 2/2 (beat = minim)', frac(1, 2), { beats: 2, beatUnit: 2 }, '1 [[minim|minim]] beat'],
    ['a semibreve in 2/2', frac(1, 1), { beats: 2, beatUnit: 2 }, '2 [[minim|minim]] beats'],
    ['a third of a beat', frac(1, 12), common, '⅓ beat'],
    ['one and a third beats', frac(1, 3), common, '1⅓ beats'],
    ['nothing', frac(0, 1), common, '0 beat'],
    ['two and a half beats in 3/4', frac(5, 8), { beats: 3, beatUnit: 4 }, '2½ beats'],
  ];
  it.each(cases)('%s', (_label, len, time, text) => {
    expect(beats(len, time)).toBe(text);
  });
});

describe('beats in every Grade 2 and 3 time signature (owner ruling 7)', () => {
  const t = (beats: number, beatUnit: 1 | 2 | 4 | 8 | 16, symbol?: 'common' | 'cut') => ({ beats, beatUnit, ...(symbol ? { symbol } : {}) });
  const cases: [string, ReturnType<typeof t>, ReturnType<typeof frac>, string][] = [
    ['2/4', t(2, 4), frac(1, 4), '1 beat'],
    ['3/4', t(3, 4), frac(3, 8), '1½ beats'],
    ['4/4', t(4, 4), frac(1, 1), '4 beats'],
    ['C is 4/4', t(4, 4, 'common'), frac(1, 2), '2 beats'],
    ['2/2', t(2, 2), frac(1, 2), '1 [[minim|minim]] beat'],
    ['2/2', t(2, 2), frac(3, 4), '1½ [[minim|minim]] beats'],
    ['2/2', t(2, 2), frac(1, 4), '½ [[minim|minim]] beat'],
    ['2/2', t(2, 2), frac(1, 1), '2 [[minim|minim]] beats'],
    ['cut time is 2/2', t(2, 2, 'cut'), frac(1, 1), '2 [[minim|minim]] beats'],
    ['3/2', t(3, 2), frac(3, 2), '3 [[minim|minim]] beats'],
    ['4/2', t(4, 2), frac(2, 1), '4 [[minim|minim]] beats'],
    ['4/2 breve', t(4, 2), frac(2, 1), '4 [[minim|minim]] beats'],
    ['3/8', t(3, 8), frac(3, 8), '3 [[quaver|quaver]] beats'],
    ['3/8', t(3, 8), frac(1, 8), '1 [[quaver|quaver]] beat'],
    ['3/8', t(3, 8), frac(1, 16), '½ [[quaver|quaver]] beat'],
    ['6/8 dotted crotchet', t(6, 8), frac(3, 8), '3 [[quaver|quavers]]'],
    ['6/8 bar', t(6, 8), frac(3, 4), '6 [[quaver|quavers]]'],
    ['6/8 quaver', t(6, 8), frac(1, 8), '1 [[quaver|quaver]]'],
    ['6/8 semiquaver', t(6, 8), frac(1, 16), '½ [[quaver|quaver]]'],
    ['6/8 seven quavers', t(6, 8), frac(7, 8), '7 [[quaver|quavers]]'],
    ['9/8 bar', t(9, 8), frac(9, 8), '9 [[quaver|quavers]]'],
    ['12/8 bar', t(12, 8), frac(3, 2), '12 [[quaver|quavers]]'],
    ['12/8 dotted minim', t(12, 8), frac(3, 4), '6 [[quaver|quavers]]'],
    ['4/4 demisemiquaver', t(4, 4), frac(1, 32), '1 [[demisemiquaver|demisemiquaver]]'],
  ];
  it.each(cases)('%s: %j %j', (_label, time, len, text) => {
    expect(beats(len, time)).toBe(text);
  });

  it('writes a demisemiquaver length in words wherever a beat count would need a decimal', () => {
    expect(beats(frac(3, 32), t(4, 4))).toBe('3 [[demisemiquaver|demisemiquavers]]');
    expect(beats(frac(1, 32), t(2, 2))).toBe('1 [[demisemiquaver|demisemiquaver]]');
    expect(beats(frac(1, 32), t(3, 8))).toBe('¼ [[quaver|quaver]] beat');
  });

  it('never writes a decimal for a length built from note values', () => {
    for (const time of [t(4, 4), t(2, 2), t(3, 8), t(6, 8), t(9, 8), t(12, 8)]) {
      for (const d of [1, 2, 4, 8, 16, 32]) {
        for (let n = 1; n <= 9; n += 1) expect(beats(frac(n, d), time)).not.toMatch(/\d\.\d/);
      }
    }
  });

  it('names the pulse', () => {
    expect(beatName(t(4, 4))).toBe('beat');
    expect(beatName(t(2, 2))).toBe('[[minim|minim]] beat');
    expect(beatName(t(3, 8))).toBe('[[quaver|quaver]] beat');
    expect(beatName(t(6, 8))).toBe('dotted [[crotchet|crotchet]] beat');
    expect(beatName(t(12, 8))).toBe('dotted [[crotchet|crotchet]] beat');
  });
});
