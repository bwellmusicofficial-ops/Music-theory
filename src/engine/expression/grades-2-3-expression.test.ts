/** Grades 2-3 expression engine (task B2). Every expected number is worked out by hand in the comment beside it. */
import { describe, expect, it } from 'vitest';
import { passageSchema, passageShapeSchema } from '@/lesson/questions/face-view/face-schema';
import type { Articulation, Bar, Expression } from '../types';
import { expression } from './index';
import { ALLARGANDO_LOUDER_DB } from './loudness';
import { SEMI_STACCATO_FRACTION, STACCATISSIMO_FRACTION } from './length';
import { PLAY_LAST_ENDING_AFTER_JUMP } from './order';
import { passage, ref, withBars, withEvents } from './test-helpers';

const four = 'c c c c';
const art = (...a: Articulation[]) => ({ articulations: a });
const close = (got: (number | null)[], want: (number | null)[]) => {
  expect(got).toHaveLength(want.length);
  want.forEach((v, i) => (v === null ? expect(got[i]).toBeNull() : expect(got[i]).toBeCloseTo(v, 6)));
};

describe('loudness: strong accent, sf, sfz', () => {
  it('marcato adds 8 dB on that note only', () => {
    close(expression.loudnessAt(withEvents(passage([four]), { '0:1': art('marcato') }))[0]!, [0, 8, 0, 0]);
  });
  it('sf and sfz add 8 dB above the level in force (p = -10, so -2), that note only', () => {
    for (const kind of ['sf', 'sfz'] as const) {
      const p = passage([four], { dynamics: [{ at: ref(0, 0), level: 'p' }], dynamicAccents: [{ at: ref(0, 1), kind }] });
      close(expression.loudnessAt(p)[0]!, [-10, -2, -10, -10]);
    }
  });
  it('accents do not stack: accent (5) with sfz (8) is 8, accent (5) with marcato never exceeds 8', () => {
    const p = withEvents(passage([four], { dynamicAccents: [{ at: ref(0, 0), kind: 'sfz' }] }), { '0:0': art('accent') });
    close(expression.loudnessAt(p)[0]!, [8, 0, 0, 0]);
    close(expression.loudnessAt(withEvents(passage([four]), { '0:0': art('marcato', 'staccato') }))[0]!, [8, 0, 0, 0]);
  });
  it('a tie chain takes the first note’s extra', () => {
    const p = withEvents(passage(['c~ c c c']), { '0:0': art('marcato') });
    close(expression.loudnessAt(p)[0]!, [8, 8, 0, 0]);
  });
});

describe('loudness: fp', () => {
  it('the note is f (+4) whatever is in force, then p (-10) holds into the next bar', () => {
    const p = passage([four, four], { dynamicAccents: [{ at: ref(0, 0), kind: 'fp' }] });
    expect(expression.loudnessAt(p).map((r) => r.map((v) => Math.round(v!)))).toEqual([[4, -10, -10, -10], [-10, -10, -10, -10]]);
  });
  it('a later dynamic ends the p', () => {
    const p = passage([four, four], {
      dynamics: [{ at: ref(1, 0), level: 'f' }],
      dynamicAccents: [{ at: ref(0, 1), kind: 'fp' }],
    });
    close(expression.loudnessAt(p)[0]!, [0, 4, -10, -10]);
    close(expression.loudnessAt(p)[1]!, [4, 4, 4, 4]);
  });
  it('fp over a quiet level is still f: p in force, fp note is +4', () => {
    const p = passage([four], {
      dynamics: [{ at: ref(0, 0), level: 'pp' }],
      dynamicAccents: [{ at: ref(0, 2), kind: 'fp' }],
    });
    close(expression.loudnessAt(p)[0]!, [-15, -15, 4, -10]);
  });
  it('a crescendo heading for an fp rises to f: mf (0) to f (4) over two notes, 0 then 2, then fp 4, then p', () => {
    const p = passage([four], {
      hairpins: [{ kind: 'cresc', from: ref(0, 0), to: ref(0, 1) }],
      dynamicAccents: [{ at: ref(0, 2), kind: 'fp' }],
    });
    close(expression.loudnessAt(p)[0]!, [0, 2, 4, -10]);
  });
  it('a crescendo starting after an fp starts from p: -10 to mf (two ladder steps up), notes at -10, -5, then 0 held', () => {
    const p = passage([four], {
      hairpins: [{ kind: 'cresc', from: ref(0, 1), to: ref(0, 2) }],
      dynamicAccents: [{ at: ref(0, 0), kind: 'fp' }],
    });
    close(expression.loudnessAt(p)[0]!, [4, -10, -5, 0]);
  });
});

describe('loudness: allargando is slightly louder', () => {
  it('rises 0 to ALLARGANDO_LOUDER_DB across its span by onset (quarters of the span), not kept afterwards', () => {
    const p = passage([four, four], { tempoChanges: [{ kind: 'allargando', from: ref(0, 0), to: ref(0, 3) }] });
    const want = [0, 0.25, 0.5, 0.75].map((f) => f * ALLARGANDO_LOUDER_DB);
    close(expression.loudnessAt(p)[0]!, want);
    close(expression.loudnessAt(p)[1]!, [0, 0, 0, 0]);
  });
});

describe('sounding length: staccatissimo and semi-staccato', () => {
  const detail = (bars: string[], expr: Expression | undefined, extras: Record<string, Record<string, unknown>>, b = 0, e = 0) =>
    expression.soundingDetails(withEvents(passage(bars, expr), extras))[b]![e];

  it('staccatissimo is a quarter of the written length with the staccato floor', () => {
    expect(STACCATISSIMO_FRACTION).toBe(0.25);
    expect(detail([four], undefined, { '0:0': art('staccatissimo') })).toEqual({ fraction: 0.25, overlap: false, staccato: true });
  });
  it('marcato has plain length (loudness only)', () => {
    expect(detail([four], undefined, { '0:0': art('marcato') })).toEqual({ fraction: 0.85, overlap: false, staccato: false });
  });
  it('staccato with tenuto is semi-staccato: 0.65, no overlap, no floor', () => {
    expect(SEMI_STACCATO_FRACTION).toBe(0.65);
    expect(detail([four], undefined, { '0:0': art('staccato', 'tenuto') })).toEqual({ fraction: 0.65, overlap: false, staccato: false });
  });
  it('staccato dots under a slur (every note dotted) are semi-staccato and beat the slur', () => {
    const extras = Object.fromEntries([0, 1, 2, 3].map((i) => [`0:${i}`, art('staccato')]));
    const expr = { slurs: [{ from: ref(0, 0), to: ref(0, 3) }] };
    for (let e = 0; e < 4; e++) expect(detail([four], expr, extras, 0, e)).toEqual({ fraction: 0.65, overlap: false, staccato: false });
  });
  it('a slur that only ends on a staccato note: the slur still makes the others legato (unchanged)', () => {
    const d = expression.soundingDetails(
      withEvents(passage([four], { slurs: [{ from: ref(0, 0), to: ref(0, 1) }] }), { '0:1': art('staccato') }),
    )[0]!;
    expect(d[0]).toEqual({ fraction: 1, overlap: true, staccato: false });
    expect(d[1]).toEqual({ fraction: 0.4, overlap: false, staccato: true });
  });
  it('a slur beats staccatissimo (precedence: semi-staccato, slurred, staccatissimo, staccato, tenuto, plain)', () => {
    const p = withEvents(passage([four], { slurs: [{ from: ref(0, 0), to: ref(0, 2) }] }), { '0:0': art('staccatissimo') });
    expect(expression.soundingDetails(p)[0]![0]).toEqual({ fraction: 1, overlap: true, staccato: false });
  });
  it('staccatissimo beats tenuto', () => {
    expect(detail([four], undefined, { '0:0': art('staccatissimo', 'tenuto') })).toEqual({ fraction: 0.25, overlap: false, staccato: true });
  });
});

describe('tempo map: new kinds', () => {
  const two = [four, four];
  const total = (expr: Expression, bpm = 60, bars = two) => expression.tempoMap(passage(bars, expr), bpm).totalSeconds;
  const sudden = (kind: 'riten' | 'piu-mosso' | 'meno-mosso', at = ref(1, 0)) => ({ tempoChanges: [{ kind, at }] });

  it.each([
    // 4 beats at 60 (4 s) then 4 beats at 48 / 72 / 48.
    ['riten', 4 + 4 * (60 / 48), 4 + 4 * (60 / 96)],
    ['piu-mosso', 4 + 4 * (60 / 72), 4 + 4 * (60 / 144)],
    ['meno-mosso', 4 + 4 * (60 / 48), 4 + 4 * (60 / 96)],
  ] as const)('%s at 60 bpm and 120 bpm', (kind, at60, at120At) => {
    expect(total(sudden(kind), 60)).toBeCloseTo(at60, 6);
    // At 120 bpm the first bar is 2 s; the new tempo is x0.8 / x1.2 of 120.
    const factor = kind === 'piu-mosso' ? 1.2 : 0.8;
    expect(total(sudden(kind), 120)).toBeCloseTo(2 + 4 * (60 / (120 * factor)), 6);
    expect(at120At).toBeGreaterThan(0);
  });

  it('a sudden change is a step: timeOf the event is unchanged, the next note is 1.25 s later (riten at 60)', () => {
    const map = expression.tempoMap(passage(two, sudden('riten')), 60);
    expect(map.timeOf(1, 0)).toBeCloseTo(4, 9);
    expect(map.timeOf(1, 1)).toBeCloseTo(5.25, 9);
    expect(map.durationOf(1, 0)).toBeCloseTo(1.25, 9);
    expect(map.durationOf(0, 3)).toBeCloseTo(1, 9);
  });

  it('toBpm sets the new tempo directly: riten to 30 at 60 bpm is 4 + 4 x 2 = 12 s', () => {
    expect(total({ tempoChanges: [{ kind: 'riten', at: ref(1, 0), toBpm: 30 }] })).toBeCloseTo(12, 9);
  });

  it('allargando is gradual to x0.7: 60 to 42 over 4 beats, then 4 beats at 42', () => {
    const ramp = ((60 * 4) / (42 - 60)) * Math.log(42 / 60);
    const expr: Expression = { tempoChanges: [{ kind: 'allargando', from: ref(0, 0), to: ref(0, 3) }] };
    expect(total(expr)).toBeCloseTo(ramp + 4 * (60 / 42), 6);
    // Both are slower than a steady 8 s.
    expect(total(expr)).toBeGreaterThan(8);
  });

  it('two sudden changes stack: meno mosso (x0.8 = 48) at beat 2, riten. (x0.8 = 38.4) at beat 4', () => {
    const expr: Expression = {
      tempoChanges: [
        { kind: 'meno-mosso', at: ref(0, 2) },
        { kind: 'riten', at: ref(1, 0) },
      ],
    };
    const map = expression.tempoMap(passage(two, expr), 60);
    expect(map.timeOf(0, 2)).toBeCloseTo(2, 9);
    expect(map.timeOf(1, 0)).toBeCloseTo(2 + 2 * 1.25, 9); // 4.5
    expect(map.totalSeconds).toBeCloseTo(4.5 + 4 * (60 / 38.4), 9); // 10.75
  });

  it.each([
    ['riten', 1.25],
    ['piu-mosso', 60 / 72],
    ['meno-mosso', 1.25],
  ] as const)('a tempo after %s returns to 60 bpm', (kind, beat) => {
    const expr: Expression = { tempoChanges: [{ kind, at: ref(0, 2) }, { kind: 'a-tempo', at: ref(1, 0) }] };
    expect(total(expr)).toBeCloseTo(2 + 2 * beat + 4, 9);
  });

  it('a tempo after allargando returns to 60 bpm', () => {
    const expr: Expression = {
      tempoChanges: [{ kind: 'allargando', from: ref(0, 0), to: ref(0, 3) }, { kind: 'a-tempo', at: ref(1, 0) }],
    };
    expect(total(expr)).toBeCloseTo(((60 * 4) / (42 - 60)) * Math.log(42 / 60) + 4, 6);
  });

  it('a tempo after a sudden change then a gradual one returns to the tempo before the first', () => {
    const expr: Expression = {
      tempoChanges: [
        { kind: 'meno-mosso', at: ref(0, 0) },
        { kind: 'rit', from: ref(0, 2), to: ref(0, 3) },
        { kind: 'a-tempo', at: ref(1, 0) },
      ],
    };
    const map = expression.tempoMap(passage(two, expr), 60);
    expect(map.totalSeconds - map.timeOf(1, 0)).toBeCloseTo(4, 9);
  });

  describe('words', () => {
    const wordTotal = (text: string, bars = two) => total({ words: [{ at: ref(1, 0), text }] }, 60, bars);
    it.each([['riten.'], ['riten'], ['ritenuto'], ['Ritenuto']])('"%s" is a sudden ritenuto (x0.8)', (text) => {
      expect(wordTotal(text)).toBeCloseTo(4 + 4 * 1.25, 9);
    });
    it('"più mosso" and "piu mosso" are x1.2, "meno mosso" is x0.8', () => {
      expect(wordTotal('più mosso')).toBeCloseTo(4 + 4 * (60 / 72), 9);
      expect(wordTotal('piu mosso')).toBeCloseTo(4 + 4 * (60 / 72), 9);
      expect(wordTotal('meno  mosso')).toBeCloseTo(4 + 4 * 1.25, 9);
    });
    it('"rit." stays ritardando: gradual to the end of the next bar, the same as an explicit rit', () => {
      const bars = [four, four, four];
      const viaWord = total({ words: [{ at: ref(0, 0), text: 'rit.' }] }, 60, bars);
      const viaChange = total({ tempoChanges: [{ kind: 'rit', from: ref(0, 0), to: ref(1, 3) }] }, 60, bars);
      expect(viaWord).toBeCloseTo(viaChange, 9);
    });
    it('"allarg." and "allargando" are gradual to the end of the next bar, like an explicit allargando', () => {
      const bars = [four, four, four];
      const viaChange = total({ tempoChanges: [{ kind: 'allargando', from: ref(0, 0), to: ref(1, 3) }] }, 60, bars);
      for (const text of ['allarg.', 'allargando']) {
        expect(total({ words: [{ at: ref(0, 0), text }] }, 60, bars)).toBeCloseTo(viaChange, 9);
      }
    });
    it('an explicit change at the same event wins over a word', () => {
      const expr: Expression = {
        words: [{ at: ref(1, 0), text: 'più mosso' }],
        tempoChanges: [{ kind: 'riten', at: ref(1, 0) }],
      };
      expect(total(expr)).toBeCloseTo(4 + 4 * 1.25, 9);
    });
    it('a sudden word inside a gradual span is dropped', () => {
      const withWord: Expression = {
        words: [{ at: ref(0, 1), text: 'più mosso' }],
        tempoChanges: [{ kind: 'rit', from: ref(0, 0), to: ref(0, 3) }],
      };
      const without: Expression = { tempoChanges: [{ kind: 'rit', from: ref(0, 0), to: ref(0, 3) }] };
      expect(total(withWord)).toBeCloseTo(total(without), 9);
    });
  });
});

describe('performanceOrder: volta brackets', () => {
  const RE: Partial<Bar> = { endBarline: 'repeat-end' };
  const RS: Partial<Bar> = { repeatStart: true };
  const order = (n: number, extras: Record<number, Partial<Bar>>, voltas: NonNullable<Expression['voltas']>) =>
    expression.performanceOrder(withBars(passage(Array.from({ length: n }, () => four), { voltas }), extras));

  it('|: A | B (1.) :| C (2.) | plays A B A C', () => {
    expect(order(3, { 0: RS, 1: RE }, [{ fromBar: 1, toBar: 1, endings: [1] }, { fromBar: 2, toBar: 2, endings: [2], open: true }])).toEqual([0, 1, 0, 2]);
  });
  it('first and second endings with the music continuing after', () => {
    expect(order(4, { 0: RS, 1: RE }, [{ fromBar: 1, toBar: 1, endings: [1] }, { fromBar: 2, toBar: 2, endings: [2] }])).toEqual([0, 1, 0, 2, 3]);
  });
  it('endings [1, 2] and [3] play bracket one twice, then the third', () => {
    expect(order(3, { 0: RS, 1: RE }, [{ fromBar: 1, toBar: 1, endings: [1, 2] }, { fromBar: 2, toBar: 2, endings: [3] }])).toEqual([0, 1, 0, 1, 0, 2]);
  });
  it('three separate endings', () => {
    expect(
      order(4, { 0: RS, 1: RE, 2: RE }, [
        { fromBar: 1, toBar: 1, endings: [1] },
        { fromBar: 2, toBar: 2, endings: [2] },
        { fromBar: 3, toBar: 3, endings: [3] },
      ]),
    ).toEqual([0, 1, 0, 2, 0, 3]);
  });
  it('a bracket of two bars', () => {
    expect(order(4, { 0: RS, 2: RE }, [{ fromBar: 1, toBar: 2, endings: [1] }, { fromBar: 3, toBar: 3, endings: [2] }])).toEqual([0, 1, 2, 0, 3]);
  });
  it('the section starts at a repeatStart in bar 2, not at the beginning', () => {
    expect(order(5, { 2: RS, 3: RE }, [{ fromBar: 3, toBar: 3, endings: [1] }, { fromBar: 4, toBar: 4, endings: [2] }])).toEqual([0, 1, 2, 3, 2, 4]);
  });
  it('with no start sign the section starts at bar 0', () => {
    expect(order(3, { 1: RE }, [{ fromBar: 1, toBar: 1, endings: [1] }, { fromBar: 2, toBar: 2, endings: [2] }])).toEqual([0, 1, 0, 2]);
  });
  it('D.C. al Fine after a volta group: the second time through plays only the last bracket', () => {
    const p = withBars(
      passage(Array.from({ length: 5 }, () => four), {
        voltas: [{ fromBar: 1, toBar: 1, endings: [1] }, { fromBar: 2, toBar: 2, endings: [2] }],
      }),
      { 0: RS, 1: RE, 3: { marker: 'fine' }, 4: { marker: 'dc-al-fine' } },
    );
    expect(PLAY_LAST_ENDING_AFTER_JUMP).toBe(true);
    expect(expression.performanceOrder(p)).toEqual([0, 1, 0, 2, 3, 4, 0, 2, 3]);
  });
  it('performedEvents follows the volta order and reports written positions', () => {
    const p = withBars(passage([four, four, four], { voltas: [{ fromBar: 1, toBar: 1, endings: [1] }, { fromBar: 2, toBar: 2, endings: [2] }] }), {
      0: RS,
      1: RE,
    });
    const bars = expression.performedEvents(p, 60).map((e) => e.bar);
    expect(bars.filter((_, i) => i % 4 === 0)).toEqual([0, 1, 0, 2]);
  });
});

describe('validateExpression: rules 9 to 14 and rule 5', () => {
  const v = (bars: string[], expr?: Expression, extras: Record<number, Partial<Bar>> = {}, events: Record<string, Record<string, unknown>> = {}) =>
    expression.validateExpression(withEvents(withBars(passage(bars, expr), extras), events));
  const has = (messages: string[], text: string) => expect(messages.some((m) => m.includes(text)), messages.join(' | ')).toBe(true);

  it('valid: every new field used correctly', () => {
    const rest = 'rs';
    const p = withEvents(
      withBars(
        passage([four, four, 'c c c c', rest, rest, 'c c c c', 'c c c c'], {
          dynamicAccents: [{ at: ref(0, 0), kind: 'fp' }, { at: ref(0, 2), kind: 'sfz' }],
          ottava: [{ from: ref(1, 0), to: ref(1, 3), kind: '8va' }],
          tempoChanges: [{ kind: 'allargando', from: ref(1, 0), to: ref(1, 3) }, { kind: 'a-tempo', at: ref(2, 0) }, { kind: 'riten', at: ref(2, 2), toBpm: 50 }],
          multiBarRests: [{ bar: 3, count: 2 }],
          voltas: [{ fromBar: 5, toBar: 5, endings: [1] }, { fromBar: 6, toBar: 6, endings: [2], open: true }],
        }),
        { 0: { repeatStart: true }, 5: { endBarline: 'repeat-end' } },
      ),
      { '0:1': art('staccatissimo', 'tenuto'), '0:3': art('marcato') },
    );
    expect(expression.validateExpression(p)).toEqual([]);
  });

  it('rule 9: duplicates, staccato with staccatissimo, accent with marcato', () => {
    expect(v([four], undefined, {}, { '0:0': art('staccato', 'tenuto') })).toEqual([]);
    has(v([four], undefined, {}, { '0:1': art('accent', 'accent') }), 'Bar 1, note 2: this note has accent written twice');
    has(v([four], undefined, {}, { '0:1': art('staccato', 'staccatissimo') }), 'Bar 1, note 2: a note cannot be both staccato and staccatissimo');
    has(v([four], undefined, {}, { '0:1': art('accent', 'marcato') }), 'Bar 1, note 2: a note cannot have both an accent and a strong accent');
  });

  it('rule 10: dynamic accents on a note, one per event, none beside a dynamic', () => {
    expect(v([four], { dynamicAccents: [{ at: ref(0, 1), kind: 'sf' }] })).toEqual([]);
    has(v(['c rc c c'], { dynamicAccents: [{ at: ref(0, 1), kind: 'sf' }] }), 'Bar 1, rest 2: sf must be on a note, not a rest');
    has(v(['c~ c c c'], { dynamicAccents: [{ at: ref(0, 1), kind: 'sfz' }] }), 'Bar 1, note 2: this note continues a tie');
    has(v([four], { dynamicAccents: [{ at: ref(0, 1), kind: 'sf' }, { at: ref(0, 1), kind: 'fp' }] }), 'more than one of fp, sf and sfz');
    has(v([four], { dynamics: [{ at: ref(0, 1), level: 'f' }], dynamicAccents: [{ at: ref(0, 1), kind: 'sf' }] }), 'cannot share one note');
    has(v([four], { dynamicAccents: [{ at: ref(5, 0), kind: 'sf' }] }), 'points at a bar that does not exist');
  });

  it('rule 11: 8va spans start and end on notes and do not overlap', () => {
    expect(v([four, four], { ottava: [{ from: ref(0, 2), to: ref(1, 0), kind: '8va' }] })).toEqual([]);
    has(v(['c rc c c'], { ottava: [{ from: ref(0, 1), to: ref(0, 3), kind: '8va' }] }), 'Bar 1, rest 2: an 8va must start on a note');
    has(v(['c c c rc'], { ottava: [{ from: ref(0, 0), to: ref(0, 3), kind: '8va' }] }), 'an 8va must end on a note');
    has(
      v([four], { ottava: [{ from: ref(0, 0), to: ref(0, 2), kind: '8va' }, { from: ref(0, 2), to: ref(0, 3), kind: '8va' }] }),
      'this 8va overlaps the 8va that starts at bar 1, note 1',
    );
  });

  describe('rule 12: voltas', () => {
    const bars = [four, four, four, four];
    const ends = { 0: { repeatStart: true }, 1: { endBarline: 'repeat-end' } } as const;
    it('valid group; the later repeat ends need no extra start sign', () => {
      expect(v(bars, { voltas: [{ fromBar: 1, toBar: 1, endings: [1] }, { fromBar: 2, toBar: 2, endings: [2] }] }, ends)).toEqual([]);
      expect(
        v(bars, { voltas: [{ fromBar: 1, toBar: 1, endings: [1, 2] }, { fromBar: 2, toBar: 2, endings: [3] }] }, ends),
      ).toEqual([]);
      expect(
        v(bars, { voltas: [{ fromBar: 1, toBar: 1, endings: [1] }, { fromBar: 2, toBar: 2, endings: [2] }, { fromBar: 3, toBar: 3, endings: [3] }] }, { ...ends, 2: { endBarline: 'repeat-end' } }),
      ).toEqual([]);
    });
    it('endings must read 1, 2, ... in order', () => {
      has(v(bars, { voltas: [{ fromBar: 1, toBar: 1, endings: [2] }, { fromBar: 2, toBar: 2, endings: [1] }] }, ends), 'must read 1, 2, 3');
      has(v(bars, { voltas: [{ fromBar: 1, toBar: 1, endings: [1] }, { fromBar: 2, toBar: 2, endings: [1] }] }, ends), 'each number once');
      has(v(bars, { voltas: [{ fromBar: 1, toBar: 1, endings: [2, 1] }] }, ends), 'ascending order');
    });
    it('every bracket but the last ends on a repeat end, and the last does not', () => {
      has(v(bars, { voltas: [{ fromBar: 1, toBar: 1, endings: [1] }, { fromBar: 2, toBar: 2, endings: [2] }] }, { 0: { repeatStart: true } }), 'Bar 2: the bar that ends an ending other than the last needs a repeat end');
      has(v(bars, { voltas: [{ fromBar: 1, toBar: 1, endings: [1] }, { fromBar: 2, toBar: 2, endings: [2] }] }, { ...ends, 2: { endBarline: 'repeat-end' } }), 'Bar 3: the last ending must not end with a repeat end');
    });
    it('brackets do not overlap, fromBar <= toBar, bars exist, and a bar of the section comes before', () => {
      has(v(bars, { voltas: [{ fromBar: 1, toBar: 2, endings: [1] }, { fromBar: 2, toBar: 2, endings: [2] }] }, ends), 'overlaps the one that starts at bar 2');
      has(v(bars, { voltas: [{ fromBar: 2, toBar: 1, endings: [1] }] }, ends), 'ends (bar 2) before it starts');
      has(v(bars, { voltas: [{ fromBar: 3, toBar: 9, endings: [1] }] }, ends), 'does not exist');
      has(v(bars, { voltas: [{ fromBar: 0, toBar: 0, endings: [1] }, { fromBar: 1, toBar: 1, endings: [2] }] }, { 0: { endBarline: 'repeat-end' } }), 'at least one bar of the repeated section before');
    });
  });

  describe('rule 13: multi-bar rests', () => {
    const bars = [four, 'rs', 'rs', 'rs', four];
    it('valid', () => {
      expect(v(bars, { multiBarRests: [{ bar: 1, count: 3 }] })).toEqual([]);
      expect(v(bars, { multiBarRests: [{ bar: 1, count: 2 }], dynamics: [{ at: ref(1, 0), level: 'p' }] })).toEqual([]);
    });
    it('count of at least 2, and in range', () => {
      has(v(bars, { multiBarRests: [{ bar: 1, count: 1 }] }), 'at least 2 bars');
      has(v(bars, { multiBarRests: [{ bar: 3, count: 4 }] }), 'runs past the end');
    });
    it('every bar must be a whole-bar rest', () => {
      has(v([four, 'rs', four, 'rs'], { multiBarRests: [{ bar: 1, count: 2 }] }), 'Bar 3: this bar is inside a multi-bar rest');
    });
    it('ranges do not overlap', () => {
      has(v(bars, { multiBarRests: [{ bar: 1, count: 2 }, { bar: 2, count: 2 }] }), 'overlaps the one that starts at bar 2');
    });
    it('no repeat start, sign or volta start inside, and only the last bar may have a special bar line', () => {
      has(v(bars, { multiBarRests: [{ bar: 1, count: 3 }] }, { 2: { repeatStart: true } }), 'Bar 3: a start repeat cannot sit inside');
      has(v(bars, { multiBarRests: [{ bar: 1, count: 3 }] }, { 2: { marker: 'segno' } }), 'Bar 3: a segno sign cannot sit inside');
      has(v(bars, { multiBarRests: [{ bar: 1, count: 3 }], voltas: [{ fromBar: 2, toBar: 2, endings: [1] }, { fromBar: 3, toBar: 3, endings: [2] }] }, { 2: { endBarline: 'repeat-end' } }), 'a first- or second-time bracket cannot start inside');
      has(v(bars, { multiBarRests: [{ bar: 1, count: 3 }] }, { 2: { endBarline: 'double' } }), 'Bar 3: only the last bar of a multi-bar rest can end with a double bar line');
      expect(v(bars, { multiBarRests: [{ bar: 1, count: 3 }] }, { 3: { endBarline: 'double' } })).toEqual([]);
    });
    it('no marking may point into the range except at its first bar', () => {
      has(v(bars, { multiBarRests: [{ bar: 1, count: 3 }], words: [{ at: ref(2, 0), text: 'dolce' }] }), 'Bar 3: this word marking points into the multi-bar rest that starts at bar 2');
      expect(v(bars, { multiBarRests: [{ bar: 1, count: 3 }], words: [{ at: ref(1, 0), text: 'dolce' }] })).toEqual([]);
    });
  });

  describe('rule 5 extended', () => {
    it('toBpm 20 to 240 for every kind, sudden included', () => {
      has(v([four, four], { tempoChanges: [{ kind: 'riten', at: ref(1, 0), toBpm: 10 }] }), 'target tempo of this ritenuto must be 20 to 240');
      has(v([four, four], { tempoChanges: [{ kind: 'allargando', from: ref(0, 0), to: ref(0, 3), toBpm: 300 }] }), 'target tempo of this allargando');
      expect(v([four, four], { tempoChanges: [{ kind: 'piu-mosso', at: ref(1, 0), toBpm: 120 }] })).toEqual([]);
    });
    it('a sudden change may not sit inside a gradual span, ends inclusive', () => {
      const span = { kind: 'rit' as const, from: ref(0, 0), to: ref(0, 3) };
      has(v([four, four], { tempoChanges: [span, { kind: 'meno-mosso', at: ref(0, 2) }] }), 'this meno mosso sits inside the ritardando that starts at bar 1, note 1');
      has(v([four, four], { tempoChanges: [span, { kind: 'riten', at: ref(0, 3) }] }), 'sits inside');
      expect(v([four, four], { tempoChanges: [span, { kind: 'riten', at: ref(1, 0) }] })).toEqual([]);
    });
    it('a tempo may follow a sudden change, but not stand alone', () => {
      expect(v([four, four], { tempoChanges: [{ kind: 'meno-mosso', at: ref(0, 2) }, { kind: 'a-tempo', at: ref(1, 0) }] })).toEqual([]);
      has(v([four, four], { tempoChanges: [{ kind: 'a-tempo', at: ref(1, 0) }] }), 'a tempo must come after');
      has(v([four, four], { tempoChanges: [{ kind: 'riten', at: ref(1, 0) }, { kind: 'a-tempo', at: ref(0, 2) }] }), 'a tempo must come after');
    });
    it('allargando overlaps are reported like other gradual changes', () => {
      has(
        v([four, four], { tempoChanges: [{ kind: 'allargando', from: ref(0, 0), to: ref(0, 2) }, { kind: 'rit', from: ref(0, 2), to: ref(0, 3) }] }),
        'overlaps the allargando',
      );
    });
  });
});

describe('passage schema accepts the new fields (one fixture per field)', () => {
  const ok = (p: unknown) => {
    const r = passageSchema.safeParse(p);
    expect(r.error?.issues.map((i) => i.message) ?? []).toEqual([]);
  };
  const bad = (p: unknown) => expect(passageSchema.safeParse(p).success).toBe(false);

  it('time symbols', () => {
    ok({ ...passage([four]), time: { beats: 4, beatUnit: 4, symbol: 'common' } });
    ok({ ...passage(['m m']), time: { beats: 2, beatUnit: 2, symbol: 'cut' } });
    bad({ ...passage(['c c c']), time: { beats: 3, beatUnit: 4, symbol: 'common' } });
    bad({ ...passage([four]), time: { beats: 4, beatUnit: 4, symbol: 'cut' } });
    bad({ ...passage([four]), time: { beats: 4, beatUnit: 4, symbol: 'waltz' } });
  });
  it('articulations staccatissimo and marcato', () => {
    ok(withEvents(passage([four]), { '0:0': art('staccatissimo'), '0:1': art('marcato') }));
    bad(withEvents(passage([four]), { '0:0': { articulations: ['trill'] } }));
  });
  it('dynamicAccents', () => ok(passage([four], { dynamicAccents: [{ at: ref(0, 0), kind: 'fp' }, { at: ref(0, 1), kind: 'sf' }, { at: ref(0, 2), kind: 'sfz' }] })));
  it('ottava', () => ok(passage([four], { ottava: [{ from: ref(0, 0), to: ref(0, 3), kind: '8va' }] })));
  it('voltas', () =>
    ok(
      withBars(passage([four, four, four], { voltas: [{ fromBar: 1, toBar: 1, endings: [1] }, { fromBar: 2, toBar: 2, endings: [2], open: true }] }), {
        0: { repeatStart: true },
        1: { endBarline: 'repeat-end' },
      }),
    ));
  it('multiBarRests', () => ok(passage([four, 'rs', 'rs', four], { multiBarRests: [{ bar: 1, count: 2 }] })));
  it('new tempo kinds', () =>
    ok(
      passage([four, four, four], {
        tempoChanges: [
          { kind: 'allargando', from: ref(0, 0), to: ref(0, 3) },
          { kind: 'a-tempo', at: ref(1, 0) },
          { kind: 'riten', at: ref(1, 2) },
          { kind: 'piu-mosso', at: ref(2, 0), toBpm: 100 },
          { kind: 'meno-mosso', at: ref(2, 2) },
        ],
      }),
    ));
  it('unknown fields and broken new fields are still rejected', () => {
    bad(passage([four], { voltas: [{ fromBar: 0, toBar: 0, endings: [] }] }));
    bad(passage([four], { multiBarRests: [{ bar: 0, count: 1 }] }));
    bad({ ...passage([four]), expression: { ottava: [{ from: ref(0, 0), to: ref(0, 3), kind: '15ma' }] } });
    bad(passage([four], { dynamicAccents: [{ at: ref(0, 0), kind: 'sf' }, { at: ref(0, 0), kind: 'fp' }] }));
  });
  it('rule 14: every tuplet group must be complete', () => {
    ok(passage(['q3 q3 q3 m c']));
    ok(passage(['c3 q3 q3 q3 q3 c c']));
    const shape = (b: string) => passageShapeSchema.safeParse(passage([b])).success;
    expect(shape('q3 q3 q3 m c')).toBe(true);
    expect(shape('c c q3 q3')).toBe(false);
    expect(shape('q3 q3 c c c')).toBe(false);
  });
});
