import { describe, expect, it } from 'vitest';
import { rhythm } from '@/engine/rhythm';
import { createRng } from '@/engine/rng';
import type { Bar, Duration, Passage, TimeSignature } from '@/engine/types';
import { D } from '../shared/params';
import { recordingRng, runBattery } from '../shared/test-kit';
import { rewriteValues, paramsSchema } from './index';
import { HALF_PAIRS, MAX_NOTES, pairedTime, scaleValue, sourcesFor, wrongBars } from './rewrite';

const parse = (input: object) => paramsSchema.parse(input);
const T = (beats: number, beatUnit: 2 | 4 | 8): TimeSignature => ({ beats, beatUnit });

runBattery({
  generator: rewriteValues as never,
  sets: [
    { name: 'half, rhythm (defaults)', params: {} },
    { name: 'half, rhythm, two options', params: { options: 2 } },
    { name: 'half, rhythm, four options', params: { options: 4 } },
    { name: 'double, rhythm', params: { direction: 'double' } },
    { name: 'half, time', params: { ask: 'time' } },
    { name: 'half, time, four options', params: { ask: 'time', options: 4 } },
    { name: 'double, time', params: { direction: 'double', ask: 'time' } },
    { name: 'double, time, four options', params: { direction: 'double', ask: 'time', options: 4 } },
    { name: 'half, one source, semibreves and minims', params: { times: [T(4, 2)], values: [D('semibreve'), D('minim'), D('crotchet')] } },
    { name: 'double, 3/8 only', params: { direction: 'double', times: [T(3, 8)] } },
    { name: 'half, 3/4 only, dotted values', params: { times: [T(3, 4)], values: [D('crotchet'), D('minim'), D('quaver'), D('minim', 1)] } },
  ],
});

describe('rewrite-values: the pairs (owner ruling 17)', () => {
  it('halving pairs are 2/2-2/4, 3/2-3/4, 4/2-4/4, 3/4-3/8 and nothing else', () => {
    expect(HALF_PAIRS.map((p) => `${p.from.beats}/${p.from.beatUnit}>${p.to.beats}/${p.to.beatUnit}`)).toEqual(['2/2>2/4', '3/2>3/4', '4/2>4/4', '3/4>3/8']);
    expect(sourcesFor('half').map((t) => `${t.beats}/${t.beatUnit}`)).toEqual(['2/2', '3/2', '4/2', '3/4']);
    expect(sourcesFor('double').map((t) => `${t.beats}/${t.beatUnit}`)).toEqual(['2/4', '3/4', '4/4', '3/8']);
    expect(pairedTime(T(3, 4), 'half')).toEqual(T(3, 8));
    expect(pairedTime(T(3, 4), 'double')).toEqual(T(3, 2));
    expect(pairedTime(T(3, 8), 'double')).toEqual(T(3, 4));
    expect(pairedTime(T(2, 4), 'half')).toBeNull();
    expect(pairedTime(T(6, 8), 'half')).toBeNull();
  });

  it('refuses 4/8, other sources and the wrong direction', () => {
    expect(paramsSchema.safeParse({ times: [T(2, 4)] }).success).toBe(false);
    expect(paramsSchema.safeParse({ direction: 'double', times: [T(2, 2)] }).success).toBe(false);
    expect(paramsSchema.safeParse({ direction: 'double', times: [T(4, 8)] }).success).toBe(false);
    expect(paramsSchema.safeParse({ times: [{ beats: 6, beatUnit: 8 }] }).success).toBe(false);
    expect(paramsSchema.safeParse({ times: [T(3, 4), T(3, 4)] }).success).toBe(false);
    expect(paramsSchema.safeParse({ direction: 'double', times: [T(2, 4), T(3, 4), T(4, 4), T(3, 8)] }).success).toBe(true);
  });

  it('every value must be drawable once halved or doubled', () => {
    // Nothing is shorter than a demisemiquaver or longer than a breve.
    expect(paramsSchema.safeParse({ values: [D('crotchet'), D('demisemiquaver')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ direction: 'double', values: [D('crotchet'), D('breve')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ direction: 'double', values: [D('crotchet'), D('quaver'), D('semibreve')] }).success).toBe(true);
    // Two crotchets cannot make a bar of three to six notes in 2/4.
    expect(paramsSchema.safeParse({ direction: 'double', values: [D('crotchet'), D('semibreve')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ options: 5 }).success).toBe(false);
    expect(paramsSchema.safeParse({ options: 1 }).success).toBe(false);
  });

  it('scaleValue halves and doubles exactly, keeping the dots', () => {
    // By hand: half of a dotted crotchet (3/8 of a crotchet beat... 3/8 of a semibreve) is a dotted quaver.
    expect(scaleValue(D('crotchet', 1), 'half')).toEqual(D('quaver', 1));
    expect(scaleValue(D('minim'), 'half')).toEqual(D('crotchet'));
    expect(scaleValue(D('semibreve'), 'double')).toEqual(D('breve'));
    expect(scaleValue(D('quaver', 1), 'double')).toEqual(D('crotchet', 1));
    expect(scaleValue(D('demisemiquaver'), 'half')).toBeNull();
    expect(scaleValue(D('breve'), 'double')).toBeNull();
  });
});

type Opt = { id: string; face: { kind: string; text?: string; passage?: Passage }; reason?: string };
type Payload = { options: Opt[]; correct: string; exhibit: { kind: string; hideTime?: boolean; passage: Passage } };
const tokens = (bar: Bar): string => bar.events.map((e) => `${e.duration.value}${'.'.repeat(e.duration.dots)}`).join(' ');
const timeOf = (o: Opt): string => `${o.face.passage!.time.beats}/${o.face.passage!.time.beatUnit}`;

describe('rewrite-values: ask rhythm', () => {
  it('rng: pick the source, one pick per note, final shuffle', () => {
    const { rng, calls, lists } = recordingRng([0]);
    rewriteValues.generate(parse({}), rng, 'uk');
    expect(calls.filter((c) => c === 'shuffle')).toHaveLength(1);
    expect(calls[calls.length - 1]).toBe('shuffle');
    expect(calls.slice(0, -1).every((c) => c === 'pick')).toBe(true);
    expect(lists[0]).toEqual(sourcesFor('half'));
    // 2/2 with every pick the first allowed value (crotchet): four crotchets.
    expect(calls).toEqual(['pick', 'pick', 'pick', 'pick', 'pick', 'shuffle']);
  });

  it('half of four crotchets in 2/2 is four quavers in 2/4; the wrong bars are the split and the merge', () => {
    const out = rewriteValues.generate(parse({}), recordingRng([0]).rng, 'uk');
    const p = out.payload as Payload;
    expect(out.prompt).toBe('Which [[bar|bar]] is this rhythm in notes of half the value?');
    expect(tokens(p.exhibit.passage.bars[0]!)).toBe('crotchet crotchet crotchet crotchet');
    expect(p.exhibit.passage.time).toEqual(T(2, 2));
    expect(p.options.map((o) => tokens(o.face.passage!.bars[0]!))).toEqual([
      'quaver quaver quaver quaver',
      // no two neighbouring values differ, so there is no swap: the split of the first (longest) note, then the merge
      'semiquaver semiquaver quaver quaver quaver',
      'crotchet quaver quaver',
    ]);
    expect(p.options.map(timeOf)).toEqual(['2/4', '2/4', '2/4']);
    expect(p.options[1]!.reason).toBe('That [[bar|bar]] splits the [[quaver|quaver]] into two [[semiquaver|semiquavers]]. Each note should be rewritten as one note of half its value.');
    expect(p.options[2]!.reason).toBe('That [[bar|bar]] joins two [[quaver|quavers]] into one [[crotchet|crotchet]]. Each note should be rewritten as one note of half its value.');
  });

  it('swap: the first two neighbouring different values of the right bar trade places', () => {
    let seen = 0;
    for (let seed = 0; seed < 200; seed += 1) {
      const p = rewriteValues.generate(parse({ options: 4 }), createRng(seed), 'uk').payload as Payload;
      const swap = p.options.find((o) => o.reason?.includes('wrong order'));
      if (!swap) continue;
      seen += 1;
      const right = tokens(p.options.find((o) => o.id === p.correct)!.face.passage!.bars[0]!).split(' ');
      const at = right.findIndex((t, k) => k + 1 < right.length && t !== right[k + 1]);
      const want = [...right];
      [want[at], want[at + 1]] = [want[at + 1]!, want[at]!];
      expect(tokens(swap.face.passage!.bars[0]!)).toBe(want.join(' '));
    }
    expect(seen).toBeGreaterThan(50);
  });

  it('double: four crotchets in 4/4 are four minims in 4/2', () => {
    const out = rewriteValues.generate(parse({ direction: 'double', values: [D('crotchet'), D('quaver')] }), recordingRng([2, 0]).rng, 'uk');
    const p = out.payload as Payload;
    expect(out.prompt).toBe('Which [[bar|bar]] is this rhythm in notes of twice the value?');
    expect(p.exhibit.passage.time).toEqual(T(4, 4));
    expect(tokens(p.exhibit.passage.bars[0]!)).toBe('crotchet crotchet crotchet crotchet');
    expect(tokens(p.options[0]!.face.passage!.bars[0]!)).toBe('minim minim minim minim');
    expect(p.options.every((o) => timeOf(o) === '4/2')).toBe(true);
    expect(p.options[1]!.reason).toContain('Each note should be rewritten as one note of twice its value.');
  });

  it('every rewritten note is exactly half or double the original, in the paired time, and the options are distinct and full', () => {
    for (const direction of ['half', 'double'] as const) {
      for (let seed = 0; seed < 300; seed += 1) {
        const out = rewriteValues.generate(parse({ direction, options: 4 }), createRng(seed), 'uk');
        const p = out.payload as Payload;
        const source = p.exhibit.passage;
        const right = p.options.find((o) => o.id === p.correct)!.face.passage!;
        expect(right.time).toEqual(pairedTime(source.time, direction));
        const a = source.bars[0]!.events;
        const b = right.bars[0]!.events;
        expect(b).toHaveLength(a.length);
        a.forEach((e, i) => {
          const x = rhythm.durationLength(e.duration);
          const y = rhythm.durationLength(b[i]!.duration);
          const want = direction === 'half' ? { n: x.n, d: x.d * 2 } : { n: x.n * 2, d: x.d };
          expect(rhythm.compareFractions(y, want)).toBe(0);
          expect(b[i]!.duration.dots).toBe(e.duration.dots);
        });
        expect(a.length).toBeGreaterThanOrEqual(3);
        expect(a.length).toBeLessThanOrEqual(MAX_NOTES);
        expect(new Set(p.options.map((o) => tokens(o.face.passage!.bars[0]!))).size).toBe(p.options.length);
      }
    }
  });

  it('wrongBars: swap, split and merge, each skipped when it cannot be made or is not well grouped', () => {
    const bar = (...ds: Duration[]): Bar => ({ events: ds.map((duration) => ({ kind: 'note' as const, pitches: [{ letter: 'B' as const, accidental: 0 as const, octave: 4 }], duration })) });
    // 4/4: crotchet, crotchet, minim. No swap needed for equal neighbours; the first pair differs at 2-3.
    const w = wrongBars(bar(D('crotchet'), D('crotchet'), D('minim')), T(4, 4));
    expect(w.map((x) => x.kind)).toEqual(['swap', 'split', 'merge']);
    expect(w.map((x) => tokens(x.bar))).toEqual(['crotchet minim crotchet', 'crotchet crotchet crotchet crotchet', 'minim minim']);
    // A bar of demisemiquavers cannot be split; a bar of one repeated value has no swap.
    expect(wrongBars(bar(D('demisemiquaver'), D('demisemiquaver')), T(4, 4)).map((x) => x.kind)).not.toContain('split');
    expect(wrongBars(bar(D('crotchet'), D('crotchet'), D('crotchet'), D('crotchet')), T(4, 4)).map((x) => x.kind)).toEqual(['split', 'merge']);
  });
});

describe('rewrite-values: options fit a phone card', () => {
  it('no option has more than MAX_NOTES (six) notes, and option bars are drawn without the clef (the exhibit keeps it)', () => {
    for (const direction of ['half', 'double'] as const) {
      for (let seed = 0; seed < 300; seed += 1) {
        const out = rewriteValues.generate(parse({ direction, options: 4 }), createRng(seed), 'uk');
        const p = out.payload as Payload & { options: { face: { hideClef?: boolean } }[] };
        for (const o of p.options) {
          expect(o.face.passage!.bars[0]!.events.length).toBeLessThanOrEqual(MAX_NOTES);
          expect((o.face as { hideClef?: boolean }).hideClef).toBe(true);
        }
        expect((p.exhibit as { hideClef?: boolean }).hideClef).toBeUndefined();
      }
    }
  });
});

describe('rewrite-values: ask time', () => {
  const texts = (out: { payload: unknown }) => (out.payload as Payload).options.map((o) => o.face.text);
  const reasons = (out: { payload: unknown }) => (out.payload as Payload).options.map((o) => o.reason);

  it('rng: pick the source, one pick per note, final shuffle', () => {
    const { rng, calls } = recordingRng([0]);
    rewriteValues.generate(parse({ ask: 'time' }), rng, 'uk');
    expect(calls).toEqual(['pick', 'pick', 'pick', 'pick', 'pick', 'shuffle']);
  });

  it('half of 2/2 is 2/4; the wrong times are 2/2, 2/8 and 4/8 (ruling 14: 4/8 only as a wrong answer)', () => {
    const out = rewriteValues.generate(parse({ ask: 'time', options: 4 }), recordingRng([0]).rng, 'uk');
    expect(out.prompt).toBe('This [[bar|bar]] is a 2/2 [[bar|bar]] rewritten in notes of half the value. Which [[time-signature|time signature]] does it need?');
    expect(texts(out)).toEqual(['2/4', '2/2', '2/8', '4/8']);
    expect(reasons(out)).toEqual([
      undefined,
      '2/2 is the old [[time-signature|time signature]]. Notes of half the value need a beat of half the value too: 2/4.',
      '2/8 would hold only half the new [[bar|bar]]. The top number stays 2: 2/4.',
      '4/8 does fit four [[quaver|quavers]], but halving 2/2 keeps two beats in a [[bar|bar]]: 2/4.',
    ]);
    const p = out.payload as Payload;
    expect(p.exhibit.hideTime).toBe(true);
    expect(p.exhibit.passage.time).toEqual(T(2, 4));
  });

  // Written by hand from the pairs and the rules (a) to (d) of the spec.
  const TABLE: { direction: 'half' | 'double'; pick: number; source: string; right: string; wrong: string[] }[] = [
    { direction: 'half', pick: 0, source: '2/2', right: '2/4', wrong: ['2/2', '2/8', '4/8'] },
    { direction: 'half', pick: 1, source: '3/2', right: '3/4', wrong: ['3/2', '3/8'] },
    { direction: 'half', pick: 2, source: '4/2', right: '4/4', wrong: ['4/2', '4/8'] },
    { direction: 'half', pick: 3, source: '3/4', right: '3/8', wrong: ['3/4', '3/2', '3/16'] },
    { direction: 'double', pick: 0, source: '2/4', right: '2/2', wrong: ['2/4'] },
    { direction: 'double', pick: 1, source: '3/4', right: '3/2', wrong: ['3/4', '3/8'] },
    { direction: 'double', pick: 2, source: '4/4', right: '4/2', wrong: ['4/4'] },
    { direction: 'double', pick: 3, source: '3/8', right: '3/4', wrong: ['3/8', '3/2'] },
  ];
  it.each(TABLE)('$direction $source: the right time is $right', ({ direction, pick, source, right, wrong }) => {
    // The source is fixed by listing only it; the bar is drawn with a real seed.
    const time = sourcesFor(direction)[pick]!;
    const out = rewriteValues.generate(parse({ direction, ask: 'time', options: 4, times: [time] }), createRng(pick + 7), 'uk');
    expect(out.prompt).toContain(`is a ${source} `);
    expect(`${time.beats}/${time.beatUnit}`).toBe(source);
    // Display order is shuffled; the set is right first by construction.
    const shown = texts(out) as string[];
    expect([...shown].sort()).toEqual([right, ...wrong].sort());
    // With fewer wrong times than options the question just has fewer options.
    const p = out.payload as Payload;
    expect(p.options.find((o) => o.id === p.correct)!.face.text).toBe(right);
  });

  it('the opposite-direction and wrong-bottom reasons for 3/4', () => {
    const byText = (out: { payload: unknown }) => Object.fromEntries((out.payload as Payload).options.map((o) => [o.face.text, o.reason]));
    const half = rewriteValues.generate(parse({ ask: 'time', options: 4, times: [T(3, 4)] }), createRng(1), 'uk');
    expect([byText(half)['3/4'], byText(half)['3/2'], byText(half)['3/16']]).toEqual([
      '3/4 is the old [[time-signature|time signature]]. Notes of half the value need a beat of half the value too: 3/8.',
      '3/2 doubles the beat, the opposite way. 3/8 is right.',
      '3/16 would hold only half the new [[bar|bar]]. The top number stays 3: 3/8.',
    ]);
    const double = rewriteValues.generate(parse({ direction: 'double', ask: 'time', options: 4, times: [T(3, 8)] }), createRng(1), 'uk');
    expect([byText(double)['3/8'], byText(double)['3/2']]).toEqual([
      '3/8 is the old [[time-signature|time signature]]. Notes of twice the value need a beat of twice the value too: 3/4.',
      '3/2 would hold twice the new [[bar|bar]]. The top number stays 3: 3/4.',
    ]);
    const opposite = rewriteValues.generate(parse({ direction: 'double', ask: 'time', options: 4, times: [T(3, 4)] }), createRng(1), 'uk');
    expect(byText(opposite)['3/8']).toBe('3/8 halves the beat, the opposite way. 3/2 is right.');
  });

  it('the exhibit is the rewritten bar in the new time, with the time hidden', () => {
    for (let seed = 0; seed < 100; seed += 1) {
      const p = rewriteValues.generate(parse({ ask: 'time', options: 4, direction: seed % 2 ? 'half' : 'double' }), createRng(seed), 'uk').payload as Payload;
      const right = p.options.find((o) => o.id === p.correct)!.face.text!;
      expect(`${p.exhibit.passage.time.beats}/${p.exhibit.passage.time.beatUnit}`).toBe(right);
      expect(p.exhibit.hideTime).toBe(true);
    }
  });

  it('4/8 is never the right answer and never a time signature of a drawn bar', () => {
    for (const direction of ['half', 'double'] as const) {
      for (const ask of ['rhythm', 'time'] as const) {
        for (let seed = 0; seed < 100; seed += 1) {
          const p = rewriteValues.generate(parse({ direction, ask, options: 4 }), createRng(seed), 'uk').payload as Payload;
          expect(JSON.stringify(p.exhibit.passage.time)).not.toBe(JSON.stringify(T(4, 8)));
          for (const o of p.options) {
            if (o.face.passage) expect(timeOf(o)).not.toBe('4/8');
            if (o.id === p.correct) expect(o.face.text).not.toBe('4/8');
          }
        }
      }
    }
  });

  it('US text: measure and eighth notes', () => {
    const out = rewriteValues.generate(parse({ ask: 'time', options: 4 }), recordingRng([0]).rng, 'us');
    expect(out.prompt).toBe('This [[bar|measure]] is a 2/2 [[bar|measure]] rewritten in notes of half the value. Which [[time-signature|time signature]] does it need?');
    expect(reasons(out)[3]).toBe('4/8 does fit four [[quaver|eighth notes]], but halving 2/2 keeps two beats in a [[bar|measure]]: 2/4.');
  });
});
