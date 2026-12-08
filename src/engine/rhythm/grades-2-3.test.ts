import { describe, expect, it } from 'vitest';
import { TheoryError } from '../api';
import type { Duration, Fraction, TimeSignature } from '../types';
import { rhythm } from './index';
import { bar, T } from './test-helpers';

const C: TimeSignature = { beats: 4, beatUnit: 4, symbol: 'common' };
const CUT: TimeSignature = { beats: 2, beatUnit: 2, symbol: 'cut' };
const f = (n: number, d: number): Fraction => ({ n, d });
const rep = (token: string, n: number): string => Array(n).fill(token).join(' ');
const range = (a: number, b: number): number[] => Array.from({ length: b - a }, (_, i) => a + i);
const name = (d: Duration) => `${d.dots ? 'dotted ' : ''}${d.value}`;
const names = (ds: Duration[]) => ds.map(name);
const fr = (x: Fraction) => `${x.n}/${x.d}`;

// ---------------------------------------------------------------------------
// Time symbols (docs/grades-2-3-platform.md 2.1)
// ---------------------------------------------------------------------------

describe('time signature symbols', () => {
  it('accept C on 4/4 and alla breve on 2/2', () => {
    expect(() => rhythm.barLength(C)).not.toThrow();
    expect(() => rhythm.barLength(CUT)).not.toThrow();
  });

  it.each<[string, TimeSignature]>([
    ['common on 3/4', { beats: 3, beatUnit: 4, symbol: 'common' }],
    ['common on 2/2', { beats: 2, beatUnit: 2, symbol: 'common' }],
    ['common on 4/2', { beats: 4, beatUnit: 2, symbol: 'common' }],
    ['cut on 4/4', { beats: 4, beatUnit: 4, symbol: 'cut' }],
    ['cut on 4/2', { beats: 4, beatUnit: 2, symbol: 'cut' }],
    ['cut on 6/8', { beats: 6, beatUnit: 8, symbol: 'cut' }],
    ['an unknown symbol', { beats: 4, beatUnit: 4, symbol: 'fancy' as never }],
  ])('reject %s', (_n, time) => {
    expect(() => rhythm.barLength(time)).toThrow(TheoryError);
    expect(() => rhythm.beamGroups(bar('c c c c'), time)).toThrow(TheoryError);
    expect(() => rhythm.groupingProblems(bar('c c c c'), time)).toThrow(TheoryError);
  });

  it('name the problem', () => {
    expect(() => rhythm.barLength({ beats: 3, beatUnit: 4, symbol: 'common' })).toThrow(/4\/4 only/);
    expect(() => rhythm.barLength({ beats: 4, beatUnit: 4, symbol: 'cut' })).toThrow(/2\/2 only/);
    expect(() => rhythm.barLength({ beats: 4, beatUnit: 4, symbol: 'x' as never })).toThrow(/Unknown time signature symbol/);
  });

  it.each<[TimeSignature, TimeSignature, string]>([
    [C, T(4, 4), 'q q q q q q q q'],
    [C, T(4, 4), 'c rc rc c'],
    [CUT, T(2, 2), 'x x x x x x x x m'],
    [CUT, T(2, 2), 'rm m'],
  ])('the symbol changes nothing: %o as %o, bar %s', (withSymbol, plain, text) => {
    const b = bar(text);
    expect(rhythm.barLength(withSymbol)).toEqual(rhythm.barLength(plain));
    expect(rhythm.beatsPerBar(withSymbol)).toBe(rhythm.beatsPerBar(plain));
    expect(rhythm.beatLength(withSymbol)).toEqual(rhythm.beatLength(plain));
    expect(rhythm.metreName(withSymbol)).toBe(rhythm.metreName(plain));
    expect(rhythm.metreKind(withSymbol)).toBe(rhythm.metreKind(plain));
    expect(rhythm.beatInfo(withSymbol)).toEqual(rhythm.beatInfo(plain));
    expect(rhythm.describeBeat(withSymbol, 'uk')).toBe(rhythm.describeBeat(plain, 'uk'));
    expect(rhythm.checkBarLength(b, withSymbol)).toEqual(rhythm.checkBarLength(b, plain));
    expect(rhythm.beamGroups(b, withSymbol)).toEqual(rhythm.beamGroups(b, plain));
    expect(rhythm.groupingProblems(b, withSymbol)).toEqual(rhythm.groupingProblems(b, plain));
    expect(rhythm.onsetTimes([b], withSymbol, 60)).toEqual(rhythm.onsetTimes([b], plain, 60));
    for (const [o, l] of [[f(0, 1), f(1, 4)], [f(1, 4), f(1, 2)], [f(0, 1), rhythm.barLength(plain)]] as [Fraction, Fraction][]) {
      expect(rhythm.restsToFill(o, l, withSymbol)).toEqual(rhythm.restsToFill(o, l, plain));
    }
  });
});

// ---------------------------------------------------------------------------
// Table tests: every Grade 1 to 3 time signature
// ---------------------------------------------------------------------------

interface Row {
  label: string;
  time: TimeSignature;
  beats: number;
  beatLen: string;
  metre: string;
  kind: 'simple' | 'compound';
  beat: string; // beatInfo beat
  division: string;
  perBeat: number;
  countUnit: string;
  barLen: string;
  /** Rests for a gap on each beat, in order. */
  beatRests: string[][];
  /** Rests for the first and second half of the bar. */
  halfRests: [string[], string[]];
  /** Beam groups for a bar of the shortest note value (demisemiquavers). */
  demiBeams: number[][];
  /** How many demisemiquavers fill the bar. */
  demiCount: number;
}

const rows: Row[] = [
  {
    label: '2/4', time: T(2, 4), beats: 2, beatLen: '1/4', metre: 'simple duple', kind: 'simple',
    beat: 'crotchet', division: 'quaver', perBeat: 2, countUnit: 'crotchet', barLen: '1/2',
    beatRests: [['crotchet'], ['crotchet']], halfRests: [['crotchet'], ['crotchet']],
    demiCount: 16, demiBeams: [range(0, 8), range(8, 16)],
  },
  {
    label: '3/4', time: T(3, 4), beats: 3, beatLen: '1/4', metre: 'simple triple', kind: 'simple',
    beat: 'crotchet', division: 'quaver', perBeat: 2, countUnit: 'crotchet', barLen: '3/4',
    beatRests: [['crotchet'], ['crotchet'], ['crotchet']],
    halfRests: [['crotchet', 'quaver'], ['quaver', 'crotchet']],
    demiCount: 24, demiBeams: [range(0, 8), range(8, 16), range(16, 24)],
  },
  {
    label: '4/4', time: T(4, 4), beats: 4, beatLen: '1/4', metre: 'simple quadruple', kind: 'simple',
    beat: 'crotchet', division: 'quaver', perBeat: 2, countUnit: 'crotchet', barLen: '1/1',
    beatRests: [['crotchet'], ['crotchet'], ['crotchet'], ['crotchet']], halfRests: [['minim'], ['minim']],
    demiCount: 32, demiBeams: [range(0, 8), range(8, 16), range(16, 24), range(24, 32)],
  },
  {
    label: 'C (common time)', time: C, beats: 4, beatLen: '1/4', metre: 'simple quadruple', kind: 'simple',
    beat: 'crotchet', division: 'quaver', perBeat: 2, countUnit: 'crotchet', barLen: '1/1',
    beatRests: [['crotchet'], ['crotchet'], ['crotchet'], ['crotchet']], halfRests: [['minim'], ['minim']],
    demiCount: 32, demiBeams: [range(0, 8), range(8, 16), range(16, 24), range(24, 32)],
  },
  {
    label: '2/2', time: T(2, 2), beats: 2, beatLen: '1/2', metre: 'simple duple', kind: 'simple',
    beat: 'minim', division: 'crotchet', perBeat: 2, countUnit: 'minim', barLen: '1/1',
    beatRests: [['minim'], ['minim']], halfRests: [['minim'], ['minim']],
    demiCount: 32, demiBeams: [range(0, 8), range(8, 16), range(16, 24), range(24, 32)],
  },
  {
    label: '¢ (alla breve)', time: CUT, beats: 2, beatLen: '1/2', metre: 'simple duple', kind: 'simple',
    beat: 'minim', division: 'crotchet', perBeat: 2, countUnit: 'minim', barLen: '1/1',
    beatRests: [['minim'], ['minim']], halfRests: [['minim'], ['minim']],
    demiCount: 32, demiBeams: [range(0, 8), range(8, 16), range(16, 24), range(24, 32)],
  },
  {
    label: '3/2', time: T(3, 2), beats: 3, beatLen: '1/2', metre: 'simple triple', kind: 'simple',
    beat: 'minim', division: 'crotchet', perBeat: 2, countUnit: 'minim', barLen: '3/2',
    beatRests: [['minim'], ['minim'], ['minim']],
    halfRests: [['minim', 'crotchet'], ['crotchet', 'minim']],
    demiCount: 48, demiBeams: [range(0, 8), range(8, 16), range(16, 24), range(24, 32), range(32, 40), range(40, 48)],
  },
  {
    label: '4/2', time: T(4, 2), beats: 4, beatLen: '1/2', metre: 'simple quadruple', kind: 'simple',
    beat: 'minim', division: 'crotchet', perBeat: 2, countUnit: 'minim', barLen: '2/1',
    beatRests: [['minim'], ['minim'], ['minim'], ['minim']], halfRests: [['semibreve'], ['semibreve']],
    demiCount: 64, demiBeams: range(0, 8).map((k) => range(8 * k, 8 * k + 8)),
  },
  {
    label: '3/8', time: T(3, 8), beats: 3, beatLen: '1/8', metre: 'simple triple', kind: 'simple',
    beat: 'quaver', division: 'semiquaver', perBeat: 2, countUnit: 'quaver', barLen: '3/8',
    beatRests: [['quaver'], ['quaver'], ['quaver']],
    halfRests: [['quaver', 'semiquaver'], ['semiquaver', 'quaver']],
    demiCount: 12, demiBeams: [range(0, 12)],
  },
  {
    label: '6/8', time: T(6, 8), beats: 2, beatLen: '3/8', metre: 'compound duple', kind: 'compound',
    beat: 'dotted crotchet', division: 'quaver', perBeat: 3, countUnit: 'quaver', barLen: '3/4',
    beatRests: [['dotted crotchet'], ['dotted crotchet']], halfRests: [['dotted crotchet'], ['dotted crotchet']],
    demiCount: 24, demiBeams: [range(0, 12), range(12, 24)],
  },
  {
    label: '9/8', time: T(9, 8), beats: 3, beatLen: '3/8', metre: 'compound triple', kind: 'compound',
    beat: 'dotted crotchet', division: 'quaver', perBeat: 3, countUnit: 'quaver', barLen: '9/8',
    beatRests: [['dotted crotchet'], ['dotted crotchet'], ['dotted crotchet']],
    halfRests: [['dotted crotchet', 'quaver', 'semiquaver'], ['semiquaver', 'quaver', 'dotted crotchet']],
    demiCount: 36, demiBeams: [range(0, 12), range(12, 24), range(24, 36)],
  },
  {
    label: '12/8', time: T(12, 8), beats: 4, beatLen: '3/8', metre: 'compound quadruple', kind: 'compound',
    beat: 'dotted crotchet', division: 'quaver', perBeat: 3, countUnit: 'quaver', barLen: '3/2',
    beatRests: [['dotted crotchet'], ['dotted crotchet'], ['dotted crotchet'], ['dotted crotchet']],
    halfRests: [['dotted minim'], ['dotted minim']],
    demiCount: 48, demiBeams: [range(0, 12), range(12, 24), range(24, 36), range(36, 48)],
  },
];

describe.each(rows)('time signature table: $label', (row) => {
  it('beats per bar, beat length, bar length, metre name', () => {
    expect(rhythm.beatsPerBar(row.time)).toBe(row.beats);
    expect(fr(rhythm.beatLength(row.time))).toBe(row.beatLen);
    expect(fr(rhythm.barLength(row.time))).toBe(row.barLen);
    expect(rhythm.metreName(row.time)).toBe(row.metre);
    expect(rhythm.metreKind(row.time)).toBe(row.kind);
  });

  it('beatInfo', () => {
    const info = rhythm.beatInfo(row.time);
    expect([info.kind, info.beatsPerBar, name(info.beat), name(info.division), info.divisionsPerBeat, name(info.countUnit)]).toEqual([
      row.kind, row.beats, row.beat, row.division, row.perBeat, row.countUnit,
    ]);
  });

  it('rests for a gap on each beat', () => {
    const beat = rhythm.beatLength(row.time);
    row.beatRests.forEach((want, k) => {
      expect(names(rhythm.restsToFill(f(beat.n * k, beat.d), beat, row.time))).toEqual(want);
    });
  });

  it('rests for the first and second half bar', () => {
    const bar2 = rhythm.barLength(row.time);
    const half = f(bar2.n, bar2.d * 2);
    expect(names(rhythm.restsToFill(f(0, 1), half, row.time))).toEqual(row.halfRests[0]);
    expect(names(rhythm.restsToFill(half, half, row.time))).toEqual(row.halfRests[1]);
  });

  it('a whole-bar gap is one rest', () => {
    const want = row.time.beats === 4 && row.time.beatUnit === 2 ? ['breve'] : ['semibreve'];
    expect(names(rhythm.restsToFill(f(0, 1), rhythm.barLength(row.time), row.time))).toEqual(want);
  });

  it('beam groups for a bar of demisemiquavers', () => {
    const b = bar(rep('d', row.demiCount));
    expect(rhythm.checkBarLength(b, row.time).status).toBe('complete');
    expect(rhythm.beamGroups(b, row.time)).toEqual(row.demiBeams);
  });

  it('describeBeat names the beat in both terminologies', () => {
    expect(rhythm.describeBeat(row.time, 'uk')).toContain(row.beat);
    expect(rhythm.describeBeat(row.time, 'uk')).toContain(' in a bar');
    expect(rhythm.describeBeat(row.time, 'us')).toContain(' in a measure');
  });
});

describe('describeBeat wording (owner ruling 7)', () => {
  it.each<[TimeSignature, string]>([
    [C, 'four crotchet beats in a bar'],
    [CUT, 'two minim beats in a bar'],
    [T(2, 2), 'two minim beats in a bar'],
    [T(3, 2), 'three minim beats in a bar'],
    [T(4, 2), 'four minim beats in a bar'],
    [T(3, 8), 'three quaver beats in a bar'],
    [T(6, 8), 'two dotted crotchet beats in a bar, with three quavers in each beat'],
    [T(12, 8), 'four dotted crotchet beats in a bar, with three quavers in each beat'],
  ])('%o', (time, want) => {
    expect(rhythm.describeBeat(time, 'uk')).toBe(want);
  });

  it('compound time is counted in quavers, 2/2 in minims', () => {
    expect(fr(rhythm.countLength(f(3, 8), T(6, 8)))).toBe('3/1');
    expect(fr(rhythm.countLength(f(3, 4), T(6, 8)))).toBe('6/1');
    expect(fr(rhythm.countLength(f(1, 1), CUT))).toBe('2/1');
    expect(fr(rhythm.countLength(f(1, 4), CUT))).toBe('1/2');
  });
});

// ---------------------------------------------------------------------------
// Owner ruling 3: beaming in minim beats
// ---------------------------------------------------------------------------

describe('beamGroups in minim beats (ruling 3)', () => {
  it.each<[string, TimeSignature, string, number[][]]>([
    ['2/2 eight quavers: two groups of four', T(2, 2), 'q q q q q q q q', [[0, 1, 2, 3], [4, 5, 6, 7]]],
    ['2/2 eight semiquavers in one minim beat: two groups of four', T(2, 2), 'x x x x x x x x m', [[0, 1, 2, 3], [4, 5, 6, 7]]],
    ['2/2 sixteen semiquavers: four groups of four', T(2, 2), rep('x', 16), [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11], [12, 13, 14, 15]]],
    ['2/2 quaver, two semiquavers, two quavers: [q x x] [q q]', T(2, 2), 'q x x q q m', [[0, 1, 2], [3, 4]]],
    ['¢ quaver, two semiquavers, two quavers', CUT, 'q x x q q m', [[0, 1, 2], [3, 4]]],
    ['2/2 four quavers then eight semiquavers', T(2, 2), 'q q q q x x x x x x x x', [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11]]],
    ['2/2 dotted quaver and semiquaver pairs: per crotchet', T(2, 2), 'q. x q. x m', [[0, 1], [2, 3]]],
    ['2/2 demisemiquavers: per crotchet', T(2, 2), rep('d', 16) + ' m', [range(0, 8), range(8, 16)]],
    ['2/2 crotchet then four semiquavers and a crotchet', T(2, 2), 'c x x x x c', [[1, 2, 3, 4]]],
    ['3/2 eight quavers then a minim', T(3, 2), 'q q q q q q q q m', [[0, 1, 2, 3], [4, 5, 6, 7]]],
    ['3/2 semiquavers in the second beat only', T(3, 2), 'q q q q x x x x x x x x m', [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11]]],
    ['3/2 quaver, two semiquavers, two quavers in beat 3', T(3, 2), 'm m q x x q q', [[2, 3, 4], [5, 6]]],
    ['4/2 eight semiquavers then minims', T(4, 2), 'x x x x x x x x m m m', [[0, 1, 2, 3], [4, 5, 6, 7]]],
    ['4/2 quaver, two semiquavers, two quavers in beat 4', T(4, 2), 'm m m q x x q q', [[3, 4, 5], [6, 7]]],
    ['4/2 plain quavers stay four to a minim beat', T(4, 2), 'q q q q q q q q m m', [[0, 1, 2, 3], [4, 5, 6, 7]]],
    ['2/2 six triplet quavers: two groups of three', T(2, 2), 'q3 q3 q3 q3 q3 q3 m', [[0, 1, 2], [3, 4, 5]]],
    ['¢ six triplet quavers: two groups of three', CUT, 'q3 q3 q3 q3 q3 q3 m', [[0, 1, 2], [3, 4, 5]]],
    ['3/2 triplet quavers in beat 2', T(3, 2), 'm q3 q3 q3 q3 q3 q3 m', [[1, 2, 3], [4, 5, 6]]],
    ['4/2 triplet quavers in beat 4', T(4, 2), 'm m m q3 q3 q3 q3 q3 q3', [[3, 4, 5], [6, 7, 8]]],
    ['2/2 triplet with a rest, then a second triplet', T(2, 2), 'q3 rq3 q3 q3 q3 q3 m', [[3, 4, 5]]],
    ['2/2 a rest breaks the crotchet group', T(2, 2), 'x x rx x x x x x m', [[0, 1], [4, 5, 6, 7]]],
  ])('%s', (_n, time, text, want) => {
    expect(rhythm.beamGroups(bar(text), time)).toEqual(want);
  });

  // Snapshot of metres the ruling must not touch.
  it.each<[string, TimeSignature, string, number[][]]>([
    ['2/4 eight semiquavers', T(2, 4), rep('x', 8), [[0, 1, 2, 3], [4, 5, 6, 7]]],
    ['2/4 four quavers', T(2, 4), 'q q q q', [[0, 1, 2, 3]]],
    ['3/4 six quavers', T(3, 4), rep('q', 6), [[0, 1, 2, 3, 4, 5]]],
    ['4/4 eight quavers', T(4, 4), rep('q', 8), [[0, 1, 2, 3], [4, 5, 6, 7]]],
    ['4/4 quaver two semiquavers quaver quaver', T(4, 4), 'q x x q q c c', [[0, 1, 2], [3, 4]]],
    ['3/8 six semiquavers: one group', T(3, 8), rep('x', 6), [[0, 1, 2, 3, 4, 5]]],
    ['6/8 six quavers', T(6, 8), rep('q', 6), [[0, 1, 2], [3, 4, 5]]],
    ['6/8 twelve semiquavers', T(6, 8), rep('x', 12), [range(0, 6), range(6, 12)]],
    ['12/8 twelve quavers', T(12, 8), rep('q', 12), [[0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11]]],
  ])('unchanged: %s', (_n, time, text, want) => {
    expect(rhythm.beamGroups(bar(text), time)).toEqual(want);
  });
});

// ---------------------------------------------------------------------------
// Owner rulings 4 to 6: rests
// ---------------------------------------------------------------------------

describe('rests in a dotted beat (ruling 4)', () => {
  it.each<[string, TimeSignature, string, number | null]>([
    ['6/8 quaver then crotchet rest: flagged', T(6, 8), 'q rc c.', 1],
    ['6/8 crotchet rest then quaver: ok', T(6, 8), 'rc q c.', null],
    ['6/8 quaver, quaver rest, quaver rest: ok', T(6, 8), 'q rq rq c.', null],
    ['6/8 crotchet rest then quaver on beat 2: ok', T(6, 8), 'c. rc q', null],
    ['6/8 quaver then crotchet rest on beat 2: flagged', T(6, 8), 'c. q rc', 2],
    ['9/8 beat 1 flagged', T(9, 8), 'q rc c. c.', 1],
    ['9/8 beat 3 flagged', T(9, 8), 'c. c. q rc', 3],
    ['9/8 beat 2 first two ok', T(9, 8), 'c. rc q c.', null],
    ['12/8 beat 1 flagged', T(12, 8), 'q rc c. c. c.', 1],
    ['12/8 beat 2 flagged', T(12, 8), 'c. q rc c. c.', 2],
    ['12/8 beat 4 flagged', T(12, 8), 'c. c. c. q rc', 4],
    ['12/8 beat 4 ok', T(12, 8), 'c. c. c. rc q', null],
    ['12/8 beat 3 quaver, quaver rest, quaver rest: ok', T(12, 8), 'c. c. q rq rq c.', null],
    ['6/8 a semiquaver pair does not count', T(6, 8), 'q rx rx rq c.', null],
  ])('%s', (_n, time, text, index) => {
    const problems = rhythm.groupingProblems(bar(text), time);
    expect(problems.map((p) => p.eventIndex)).toEqual(index === null ? [] : [index]);
  });

  it('words the advice', () => {
    expect(rhythm.groupingProblems(bar('q rc c.'), T(6, 8))[0].message).toBe(
      'This crotchet rest covers the last two quavers of beat 1. In compound time it may cover the first two, not the last two: write two quaver rests.',
    );
    expect(rhythm.groupingProblems(bar('c. c. c. q rc'), T(12, 8))[0].message).toContain('of beat 4.');
  });

  it('a silent beat of quaver rest then crotchet rest is judged by the silent-beat rule, once', () => {
    expect(rhythm.groupingProblems(bar('rq rc c.'), T(6, 8)).map((p) => p.eventIndex)).toEqual([0]);
  });
});

describe('dotted rests in simple time (ruling 5)', () => {
  it.each<[string, TimeSignature, string, number | null]>([
    ['2/4 dotted crotchet rest on beat 1: flagged', T(2, 4), 'rc. q', 0],
    ['4/4 dotted minim rest: flagged', T(4, 4), 'rm. c', 0],
    ['4/4 dotted crotchet rest on beat 1: flagged', T(4, 4), 'rc. q m', 0],
    ['3/4 dotted quaver rest: flagged', T(3, 4), 'rq. x c c', 0],
    ['2/2 dotted minim rest: flagged', T(2, 2), 'rm. c', 0],
    ['3/8 dotted quaver rest: flagged', T(3, 8), 'rq. x q', 0],
    ['6/8 dotted crotchet rest: ok', T(6, 8), 'rc. c.', null],
    ['9/8 dotted crotchet rest: ok', T(9, 8), 'c. rc. c.', null],
    ['12/8 dotted minim rest filling half the bar: ok', T(12, 8), 'rm. c. c.', null],
    ['12/8 dotted minim rest on beats 3-4: ok', T(12, 8), 'c. c. rm.', null],
    ['4/4 plain rests: ok', T(4, 4), 'rc c m', null],
  ])('%s', (_n, time, text, index) => {
    const problems = rhythm.groupingProblems(bar(text), time);
    expect(problems.map((p) => p.eventIndex)).toEqual(index === null ? [] : [index]);
  });

  it('words the advice with the rests restsToFill gives', () => {
    expect(rhythm.groupingProblems(bar('rc. q'), T(2, 4))[0].message).toBe(
      'Dotted rests are not used in simple time. Write this dotted crotchet rest as a crotchet rest and a quaver rest.',
    );
    expect(rhythm.groupingProblems(bar('rm. c'), T(4, 4))[0].message).toBe(
      'Dotted rests are not used in simple time. Write this dotted minim rest as a minim rest and a crotchet rest.',
    );
    expect(rhythm.groupingProblems(bar('c rm.'), T(4, 4))[0].message).toBe(
      'Dotted rests are not used in simple time. Write this dotted minim rest as a crotchet rest and a minim rest.',
    );
  });

  it('a dotted rest is never accepted, but the suggested rests are', () => {
    // restsToFill's answer for the same gap passes.
    const rests = rhythm.restsToFill(f(0, 1), f(3, 8), T(2, 4));
    const fixed = { events: [...rests.map((d) => ({ kind: 'rest' as const, duration: d })), ...bar('q').events] };
    expect(rhythm.groupingProblems(fixed, T(2, 4))).toEqual([]);
  });
});

describe('one rest per beat in triple time (ruling 6)', () => {
  it.each<[string, TimeSignature, string, number | null]>([
    ['3/2 minim rests on beats 1 and 2: ok', T(3, 2), 'rm rm m', null],
    ['3/2 minim rests on beats 2 and 3: ok', T(3, 2), 'm rm rm', null],
    ['3/2 one semibreve rest over beats 1-2: flagged', T(3, 2), 'rs m', 0],
    ['3/2 one semibreve rest over beats 2-3: flagged', T(3, 2), 'm rs', 1],
    ['3/8 one rest per beat: ok', T(3, 8), 'rq rq q', null],
    ['3/8 crotchet rest over beats 1-2: flagged', T(3, 8), 'rc q', 0],
    ['3/8 two quaver rests then note: ok', T(3, 8), 'q rq rq', null],
    ['9/8 dotted crotchet rests on beats 1 and 2: ok', T(9, 8), 'rc. rc. c.', null],
    ['9/8 dotted minim rest over beats 1-2: flagged', T(9, 8), 'rm. c.', 0],
    ['9/8 dotted minim rest over beats 2-3: flagged', T(9, 8), 'c. rm.', 1],
  ])('%s', (_n, time, text, index) => {
    const problems = rhythm.groupingProblems(bar(text), time);
    expect(problems.map((p) => p.eventIndex)).toEqual(index === null ? [] : [index]);
  });
});

describe('rests and tuplets in grouping (no problems)', () => {
  it.each<[string, TimeSignature, string]>([
    ['2/4 triplet with a quaver rest in it', T(2, 4), 'q3 rq3 q3 c'],
    ['2/4 triplet with the first quaver silent', T(2, 4), 'rq3 q3 q3 c'],
    ['2/4 crotchet-and-quaver triplet', T(2, 4), 'c3 q3 c'],
    ['2/4 quaver-and-crotchet triplet', T(2, 4), 'q3 c3 c'],
    ['2/2 triplet with a quaver rest in it', T(2, 2), 'q3 rq3 q3 c m'],
    ['2/2 crotchet triplet with a rest', T(2, 2), 'c3 rc3 c3 m'],
    ['2/2 minim-and-crotchet triplet', T(2, 2), 'm3 c3 m'],
    ['6/8 duplet crotchets are not a rest problem', T(6, 8), 'c. c.'],
  ])('%s', (_n, time, text) => {
    expect(rhythm.groupingProblems(bar(text), time)).toEqual([]);
  });
});

describe('tuplet groups for Grade 2 rhythms stay as specified', () => {
  it('a crotchet-and-quaver triplet is one group, then three quavers another', () => {
    const groups = rhythm.tupletGroups(bar('c3 q3 q3 q3 q3 c'));
    expect(groups.map((g) => [g.from, g.to, g.unit, g.complete])).toEqual([
      [0, 1, 'quaver', true],
      [2, 4, 'quaver', true],
    ]);
  });
});
