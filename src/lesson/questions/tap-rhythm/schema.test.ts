import { describe, expect, it } from 'vitest';
import { payloadSchema } from './schema';
import { bar, note, rest, triplet } from './test-helpers';

const B4 = { letter: 'B', accidental: 0, octave: 4 };
const crotchet = { kind: 'note', pitches: [B4], duration: { value: 'crotchet', dots: 0 } };
const minim = { kind: 'note', pitches: [B4], duration: { value: 'minim', dots: 0 } };
const specExample = {
  time: { beats: 4, beatUnit: 4 },
  bars: [{ events: [crotchet, crotchet, minim] }],
  bpm: 80,
  countInBars: 1,
  showNotation: true,
  listenFirst: false,
};
const base = { ...specExample, bars: [bar(note('crotchet'), note('crotchet'), note('minim'))] };
const issues = (value: unknown) => {
  const result = payloadSchema.safeParse(value);
  return result.success ? [] : result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
};

describe('tap-rhythm payloadSchema', () => {
  it('accepts the spec example and applies the defaults', () => {
    const without: Record<string, unknown> = { ...specExample };
    delete without.countInBars;
    const parsed = payloadSchema.parse(without);
    expect(parsed.countInBars).toBe(1);
    expect(parsed.toleranceMs).toBe(150);
    expect(payloadSchema.safeParse(specExample).success).toBe(true);
  });

  it('accepts two bars, two count-in bars, a custom tolerance, rests and ties', () => {
    expect(
      issues({
        ...base,
        countInBars: 2,
        toleranceMs: 60,
        bars: [bar(note('crotchet'), rest('crotchet'), note('minim', 0, true)), bar(note('minim'), note('minim'))],
      }),
    ).toEqual([]);
    expect(issues({ ...base, toleranceMs: 250 })).toEqual([]);
  });

  it('rejects unknown keys', () => {
    expect(issues({ ...base, extra: true }).length).toBeGreaterThan(0);
    expect(issues({ ...base, bars: [{ events: [crotchet], extra: 1 }] }).length).toBeGreaterThan(0);
  });

  it('rejects zero bars and more than four', () => {
    expect(issues({ ...base, bars: [] }).length).toBeGreaterThan(0);
    const full = bar(note('semibreve'));
    expect(issues({ ...base, bars: [full, full, full, full] })).toEqual([]);
    expect(issues({ ...base, bars: [full, full, full, full, full] }).length).toBeGreaterThan(0);
  });

  it('rejects a bar that is short or long', () => {
    expect(issues({ ...base, bars: [bar(note('crotchet'), note('crotchet'))] })).toContain(
      'bars.0: Bar 1 is short: every bar must be exactly full',
    );
    expect(issues({ ...base, bars: [bar(note('semibreve'), note('crotchet'))] })).toContain(
      'bars.0: Bar 1 is long: every bar must be exactly full',
    );
  });

  it('rejects a bar with no events', () => {
    expect(issues({ ...base, bars: [{ events: [] }] }).length).toBeGreaterThan(0);
  });

  it('rejects a rhythm with no note', () => {
    expect(issues({ ...base, bars: [bar(rest('semibreve'))] })).toContain('bars: The rhythm needs at least one note to tap');
  });

  it('accepts whole quaver triplets that start on a crotchet, at 72 or slower', () => {
    const bars = [bar(note('crotchet'), note('crotchet'), triplet('quaver'), triplet('quaver'), triplet('quaver', 'rest'), note('crotchet'))];
    expect(issues({ ...base, time: { beats: 2, beatUnit: 4 }, bars: [bar(triplet('quaver'), triplet('quaver'), triplet('quaver'), note('crotchet'))], bpm: 72 })).toEqual([]);
    expect(issues({ ...base, bars, bpm: 60 })).toEqual([]);
    // A quaver and a crotchet in the time of one crotchet and a quaver still make one quaver triplet.
    expect(issues({ ...base, bars: [bar(note('crotchet'), note('crotchet'), triplet('crotchet'), triplet('quaver'), note('crotchet'))], bpm: 60 })).toEqual([]);
    // Two triplets in a row, and under C.
    const six = [triplet('quaver'), triplet('quaver'), triplet('quaver'), triplet('quaver'), triplet('quaver'), triplet('quaver')];
    expect(issues({ ...base, time: { beats: 4, beatUnit: 4, symbol: 'common' }, bars: [bar(...six, note('minim'))], bpm: 72 })).toEqual([]);
  });

  it('rejects triplets above 72 beats a minute', () => {
    const bars = [bar(triplet('quaver'), triplet('quaver'), triplet('quaver'), note('crotchet'), note('minim'))];
    expect(issues({ ...base, bars, bpm: 73 })).toEqual(['bpm: Triplets are tapped at 72 beats a minute or slower']);
  });

  it('rejects a triplet group that is not whole', () => {
    const bars = [bar(note('crotchet'), note('crotchet'), triplet('quaver'), triplet('quaver'), note('minim', 0), note('crotchet'))];
    expect(issues({ ...base, bars, bpm: 60 }).some((m) => m.includes('not complete'))).toBe(true);
    const tail = [bar(note('minim'), note('crotchet'), triplet('quaver'), triplet('quaver'))];
    expect(issues({ ...base, bars: tail, bpm: 60 }).some((m) => m.includes('not complete'))).toBe(true);
  });

  it('rejects tuplets that are not quaver triplets', () => {
    const tuplet = (value: 'quaver' | 'crotchet' | 'semiquaver', actual: number, normal: number) =>
      ({ kind: 'note', pitches: [B4], duration: { value, dots: 0, tuplet: { actual, normal } } });
    const duplet = [tuplet('quaver', 2, 3), tuplet('quaver', 2, 3)];
    expect(issues({ ...base, bars: [bar(note('crotchet'), ...(duplet as never[]), note('minim', 1))], bpm: 60 }).some((m) => m.includes('Only quaver triplets'))).toBe(true);
    const crotchets = [tuplet('crotchet', 3, 2), tuplet('crotchet', 3, 2), tuplet('crotchet', 3, 2)];
    expect(issues({ ...base, bars: [bar(...(crotchets as never[]), note('crotchet'))], bpm: 60 }).some((m) => m.includes('Only quaver triplets'))).toBe(true);
    const semis = [tuplet('semiquaver', 3, 2), tuplet('semiquaver', 3, 2), tuplet('semiquaver', 3, 2)];
    expect(issues({ ...base, bars: [bar(note('minim'), note('quaver'), ...(semis as never[]), note('quaver'), note('quaver'))], bpm: 60 }).some((m) => m.includes('Only quaver triplets'))).toBe(true);
  });

  it('rejects a triplet that does not start on a crotchet', () => {
    const bars = [bar(note('minim'), note('quaver'), triplet('quaver'), triplet('quaver'), triplet('quaver'), note('quaver'))];
    expect(issues({ ...base, bars, bpm: 60 }).some((m) => m.includes('start on a crotchet'))).toBe(true);
  });

  it('rejects demisemiquavers', () => {
    const bars = [bar(note('minim'), note('crotchet'), note('quaver'), note('semiquaver'), note('demisemiquaver'), note('demisemiquaver'))];
    expect(issues({ ...base, bars })).toEqual([
      'bars.0.events.4.duration.value: Demisemiquavers are not supported in tap-rhythm: they are read, not tapped',
      'bars.0.events.5.duration.value: Demisemiquavers are not supported in tap-rhythm: they are read, not tapped',
    ]);
  });

  it('accepts compound time at 50 to 66 dotted crotchet beats a minute and refuses it outside that', () => {
    const six8 = { time: { beats: 6, beatUnit: 8 }, bars: [bar(note('crotchet'), note('quaver'), note('crotchet', 1))] };
    expect(issues({ ...base, ...six8, bpm: 50 })).toEqual([]);
    expect(issues({ ...base, ...six8, bpm: 66 })).toEqual([]);
    expect(issues({ ...base, ...six8, bpm: 67 })).toEqual(['bpm: Compound time is tapped at 50 to 66 dotted crotchet beats a minute']);
    const twelve8 = { time: { beats: 12, beatUnit: 8 }, bars: [bar(note('minim', 1), note('crotchet', 1), note('crotchet', 1))] };
    expect(issues({ ...base, ...twelve8, bpm: 60 })).toEqual([]);
    expect(issues({ ...base, time: { beats: 9, beatUnit: 8 }, bars: [bar(note('minim', 1), note('crotchet', 1))], bpm: 60 })).toEqual([]);
  });

  it('refuses a triplet in compound time', () => {
    const bars = [bar(triplet('quaver'), triplet('quaver'), triplet('quaver'), note('crotchet'), note('quaver'), note('quaver'))];
    expect(issues({ ...base, time: { beats: 6, beatUnit: 8 }, bars, bpm: 60 }).some((m) => m.includes('compound time'))).toBe(true);
  });

  it('accepts 2/2, 3/2, 3/8 and the C and cut-time symbols', () => {
    expect(issues({ ...base, time: { beats: 2, beatUnit: 2, symbol: 'cut' }, bars: [bar(note('minim'), note('crotchet'), note('crotchet'))] })).toEqual([]);
    expect(issues({ ...base, time: { beats: 3, beatUnit: 2 }, bars: [bar(note('semibreve'), note('minim'))] })).toEqual([]);
    expect(issues({ ...base, time: { beats: 3, beatUnit: 8 }, bars: [bar(note('quaver'), note('crotchet'))] })).toEqual([]);
  });

  it('rejects bpm outside 50 to 120 or not an integer', () => {
    expect(issues({ ...base, bpm: 49 }).length).toBeGreaterThan(0);
    expect(issues({ ...base, bpm: 121 }).length).toBeGreaterThan(0);
    expect(issues({ ...base, bpm: 80.5 }).length).toBeGreaterThan(0);
    expect(issues({ ...base, bpm: 50 })).toEqual([]);
    expect(issues({ ...base, bpm: 120 })).toEqual([]);
  });

  it('rejects toleranceMs outside 60 to 250', () => {
    expect(issues({ ...base, toleranceMs: 59 }).length).toBeGreaterThan(0);
    expect(issues({ ...base, toleranceMs: 251 }).length).toBeGreaterThan(0);
  });

  it('rejects countInBars other than 1 or 2', () => {
    expect(issues({ ...base, countInBars: 3 }).length).toBeGreaterThan(0);
    expect(issues({ ...base, countInBars: 0 }).length).toBeGreaterThan(0);
  });

  it('needs at least one of showNotation and listenFirst', () => {
    expect(issues({ ...base, showNotation: false, listenFirst: false })).toContain(
      'showNotation: At least one of `showNotation` and `listenFirst` must be true',
    );
    expect(issues({ ...base, showNotation: false, listenFirst: true })).toEqual([]);
    expect(issues({ ...base, showNotation: true, listenFirst: false })).toEqual([]);
  });

  it('requires both flags to be given', () => {
    const noShow: Record<string, unknown> = { ...base };
    delete noShow.showNotation;
    expect(issues(noShow).length).toBeGreaterThan(0);
    const noListen: Record<string, unknown> = { ...base };
    delete noListen.listenFirst;
    expect(issues(noListen).length).toBeGreaterThan(0);
  });

  it('checks ties and pitches (passage rules)', () => {
    expect(issues({ ...base, bars: [bar(note('minim', 0, true), note('minim'))] })).toEqual([]);
    expect(issues({ ...base, bars: [bar(note('minim'), note('minim', 0, true))] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, bars: [bar(note('minim', 0, true), rest('minim'))] }).length).toBeGreaterThan(0);
    const noPitch = { kind: 'note', pitches: [], duration: { value: 'semibreve', dots: 0 } };
    expect(issues({ ...base, bars: [{ events: [noPitch] }] }).length).toBeGreaterThan(0);
  });

  it('rejects more than two dots and unknown time signatures', () => {
    const triple = { kind: 'note', pitches: [B4], duration: { value: 'minim', dots: 3 } };
    expect(issues({ ...base, bars: [{ events: [triple] }] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, time: { beats: 4, beatUnit: 3 } }).length).toBeGreaterThan(0);
  });

  it('accepts other simple times', () => {
    expect(
      issues({ ...base, time: { beats: 3, beatUnit: 4 }, bars: [bar(note('minim', 1))] }),
    ).toEqual([]);
  });
});

describe('tap-rhythm payloadSchema: expression the scorer does not understand', () => {
  const crotchetNote = (extra: object = {}) => ({ ...crotchet, ...extra });
  const full = (events: object[], barExtra: object = {}) => ({
    ...specExample,
    bars: [{ events, ...barExtra }],
  });
  const four = [crotchetNote(), crotchetNote(), crotchetNote(), crotchetNote()];

  it('accepts plain bars and staccato or accent signs', () => {
    expect(issues(full(four))).toEqual([]);
    expect(issues(full([crotchetNote({ articulations: ['staccato'] }), crotchetNote(), crotchetNote(), crotchetNote()]))).toEqual([]);
  });

  it('rejects first- and second-time bars and 8va, saying why', () => {
    const at = { bar: 0, event: 0 };
    const withExpression = (expression: object) => ({ ...full(four), expression });
    expect(issues(withExpression({ voltas: [{ fromBar: 0, toBar: 0, endings: [1] }] }))).toContain(
      'expression.voltas: First- and second-time bars are not supported in tap-rhythm: the tap scorer expects every note at its written time at one steady tempo',
    );
    expect(issues(withExpression({ ottava: [{ kind: '8va', from: at, to: { bar: 0, event: 3 } }] }))).toEqual([
      'expression.ottava: 8va signs are not supported in tap-rhythm: the tap scorer expects every note at its written time at one steady tempo',
    ]);
  });

  it('rejects the new tempo changes', () => {
    const at = { bar: 0, event: 1 };
    expect(issues({ ...full(four), expression: { tempoChanges: [{ kind: 'allargando', from: at, to: { bar: 0, event: 3 } }] } }).length).toBe(1);
    expect(issues({ ...full(four), expression: { tempoChanges: [{ kind: 'piu-mosso', at }] } }).length).toBe(1);
  });

  it('rejects a fermata, saying why', () => {
    const got = issues(full([crotchetNote({ fermata: true }), crotchetNote(), crotchetNote(), crotchetNote()]));
    expect(got).toEqual([
      'bars.0.events.0.fermata: Fermatas are not supported in tap-rhythm: the tap scorer expects every note at its written time at one steady tempo, and a pause would hold the music back',
    ]);
  });

  it('rejects a fermata on a rest', () => {
    const pause = { kind: 'rest', duration: { value: 'crotchet', dots: 0 }, fermata: true };
    expect(issues(full([crotchetNote(), pause, crotchetNote(), crotchetNote()])).length).toBe(1);
  });

  it.each([
    ['repeatStart', { repeatStart: true }],
    ['endBarline', { endBarline: 'repeat-end' }],
    ['marker', { marker: 'dc' }],
  ])('rejects %s on a bar, saying why', (key, extra) => {
    const got = issues(full(four, extra));
    expect(got).toEqual([
      `bars.0.${key}: Repeat signs and markers (${key}) are not supported in tap-rhythm: the tap scorer expects every note at its written time at one steady tempo and plays the bars once, in order`,
    ]);
  });

  it('rejects tempo changes, saying why', () => {
    const got = issues({
      ...full(four),
      expression: { tempoChanges: [{ kind: 'rit', from: { bar: 0, event: 0 }, to: { bar: 0, event: 3 } }] },
    });
    expect(got).toEqual([
      'expression.tempoChanges: Tempo changes are not supported in tap-rhythm: the tap scorer expects every note at its written time at one steady tempo',
    ]);
  });

  it('rejects the words rit., rall. and accel., which change the tempo', () => {
    for (const text of ['rit.', 'rall.', 'accel.', 'Accelerando']) {
      const got = issues({ ...full(four), expression: { words: [{ at: { bar: 0, event: 0 }, text }] } });
      expect(got).toHaveLength(1);
      expect(got[0]).toContain('change the tempo');
    }
  });

  it('accepts words and dynamics that change nothing the scorer hears', () => {
    expect(
      issues({
        ...full(four),
        expression: { words: [{ at: { bar: 0, event: 0 }, text: 'dolce' }], dynamics: [{ at: { bar: 0, event: 0 }, level: 'p' }] },
      }),
    ).toEqual([]);
  });
});
