import { describe, expect, it } from 'vitest';
import { rhythm } from '@/engine/rhythm';
import { createRng } from '@/engine/rng';
import type { Bar } from '@/engine/types';
import { beamGaps, eventStarts, joinsOf, standardJoins } from '@/lesson/questions/fix-beaming/beams';
import { D } from '../shared/params';
import { runBattery } from '../shared/test-kit';
import { fixBeaming, paramsSchema } from './index';

runBattery({
  generator: fixBeaming as never,
  sets: [
    { name: '4/4 defaults', params: {} },
    { name: '3/4', params: { time: { beats: 3, beatUnit: 4 } } },
    { name: '2/4', params: { time: { beats: 2, beatUnit: 4 }, faults: ['split'] } },
    { name: '6/8', params: { time: { beats: 6, beatUnit: 8 } } },
    { name: '4/4 across the middle, tune', params: { faults: ['middle'], melody: 'tune' } },
    { name: '3/4 split only', params: { time: { beats: 3, beatUnit: 4 }, faults: ['split'] } },
    { name: '2/2', params: { time: { beats: 2, beatUnit: 2 } } },
    { name: '3/2, tune', params: { time: { beats: 3, beatUnit: 2 }, melody: 'tune' } },
    { name: '4/2', params: { time: { beats: 4, beatUnit: 2 } } },
    { name: '3/8', params: { time: { beats: 3, beatUnit: 8 } } },
    { name: '3/8, semiquavers only', params: { time: { beats: 3, beatUnit: 8 }, values: [D('semiquaver'), D('quaver')] } },
    { name: '9/8', params: { time: { beats: 9, beatUnit: 8 } } },
    { name: '12/8, tune', params: { time: { beats: 12, beatUnit: 8 }, melody: 'tune' } },
    { name: '2/2 with semiquavers', params: { time: { beats: 2, beatUnit: 2 }, values: [D('semiquaver'), D('quaver'), D('crotchet'), D('minim')] } },
  ],
});

type Payload = { passage: { time: { beats: number; beatUnit: 4 | 8 }; bars: Bar[] }; barIndex: number };
const draw = (params: object, seed: number) => {
  const out = fixBeaming.generate(paramsSchema.parse(params), createRng(seed), 'uk');
  const p = out.payload as Payload;
  const bar = p.passage.bars[0]!;
  return { out, p, bar, time: p.passage.time };
};

describe('fix-beaming spec', () => {
  it('rejects unknown faults, `middle` outside 4/4, other metres', () => {
    expect(paramsSchema.safeParse({ faults: ['nope'] }).success).toBe(false);
    expect(paramsSchema.safeParse({ faults: ['middle'], time: { beats: 3, beatUnit: 4 } }).success).toBe(false);
    expect(paramsSchema.safeParse({ time: { beats: 5, beatUnit: 4 } }).success).toBe(false);
    expect(paramsSchema.safeParse({ faults: ['split', 'split'] }).success).toBe(false);
  });

  it('the bar is full, has at least four quavers and is beamed differently from the standard', () => {
    for (let seed = 0; seed < 150; seed += 1) {
      const { bar, time } = draw({}, seed);
      expect(rhythm.checkBarLength(bar, time).status).toBe('complete');
      expect(bar.events.filter((e) => e.kind === 'note' && e.duration.value === 'quaver').length).toBeGreaterThanOrEqual(4);
      expect(joinsOf(bar, bar.beams!)).not.toEqual(standardJoins(bar, time));
    }
  });

  it('`middle` joins exactly one pair across the middle of a 4/4 bar and changes nothing else', () => {
    for (let seed = 0; seed < 100; seed += 1) {
      const { bar, time } = draw({ faults: ['middle'] }, seed);
      const std = standardJoins(bar, time);
      const got = joinsOf(bar, bar.beams!);
      const changed = got.map((j, i) => (j !== std[i] ? i : -1)).filter((i) => i >= 0);
      expect(changed).toHaveLength(1);
      expect(got[changed[0]!]).toBe(true);
      const starts = eventStarts(bar);
      expect(starts[changed[0]! + 1]).toEqual({ n: 1, d: 2 });
    }
  });

  it('`split` takes one join away and `together` only adds joins', () => {
    for (let seed = 0; seed < 100; seed += 1) {
      const s = draw({ faults: ['split'] }, seed);
      const std = standardJoins(s.bar, s.time);
      const got = joinsOf(s.bar, s.bar.beams!);
      expect(got.filter((j, i) => j !== std[i])).toHaveLength(1);
      expect(got.filter(Boolean).length).toBe(std.filter(Boolean).length - 1);
      const t = draw({ faults: ['together'] }, seed);
      const tstd = standardJoins(t.bar, t.time);
      joinsOf(t.bar, t.bar.beams!).forEach((j, i) => expect(j || !tstd[i]).toBe(true));
      expect(beamGaps(t.bar).every((g) => joinsOf(t.bar, t.bar.beams!)[g])).toBe(true);
    }
  });

  it('the same seed gives the same question, and seeds differ', () => {
    expect(draw({}, 5).out).toEqual(draw({}, 5).out);
    expect(new Set([1, 2, 3, 4, 5, 6].map((s) => JSON.stringify(draw({}, s).out.payload))).size).toBeGreaterThan(2);
  });

  it('the prompt links quavers and beams in both terminologies', () => {
    expect(fixBeaming.generate(paramsSchema.parse({}), createRng(1), 'uk').prompt).toBe('Beam the [[quaver|quavers]] correctly: tap between notes to join or split.');
    expect(fixBeaming.generate(paramsSchema.parse({}), createRng(1), 'us').prompt).toBe('Beam the [[quaver|eighth notes]] correctly: tap between notes to join or split.');
  });
});

// --- Grades 2 and 3 (task C1b, docs/generators-grades-2-3.md 4.2) ------------------------------------------------

const NEW_TIMES = [
  { beats: 2, beatUnit: 2 },
  { beats: 3, beatUnit: 2 },
  { beats: 4, beatUnit: 2 },
  { beats: 3, beatUnit: 8 },
  { beats: 9, beatUnit: 8 },
  { beats: 12, beatUnit: 8 },
];

describe('fix-beaming: the Grade 2 and 3 times', () => {
  it('accepts the new times and still refuses others', () => {
    for (const time of NEW_TIMES) expect(paramsSchema.safeParse({ time }).success).toBe(true);
    expect(paramsSchema.safeParse({ time: { beats: 4, beatUnit: 8 } }).success).toBe(false);
    expect(paramsSchema.safeParse({ time: { beats: 5, beatUnit: 4 } }).success).toBe(false);
    // `middle` stays for 4/4: in 4/2 and 12/8 the middle is a beat boundary and `beat` covers it.
    expect(paramsSchema.safeParse({ time: { beats: 4, beatUnit: 2 }, faults: ['middle'] }).success).toBe(false);
    expect(paramsSchema.safeParse({ time: { beats: 12, beatUnit: 8 }, faults: ['middle'] }).success).toBe(false);
  });

  it.each(NEW_TIMES.map((t) => [`${t.beats}/${t.beatUnit}`, t] as const))('%s: a full bar, four beamable notes, beamed wrongly', (_n, time) => {
    for (let seed = 0; seed < 150; seed += 1) {
      const { bar, time: got } = draw({ time }, seed);
      expect(got).toEqual(time);
      expect(rhythm.checkBarLength(bar, got).status).toBe('complete');
      expect(rhythm.groupingProblems(bar, got)).toEqual([]);
      expect(bar.events.filter((e) => e.kind === 'note' && ['quaver', 'semiquaver'].includes(e.duration.value)).length).toBeGreaterThanOrEqual(4);
      expect(joinsOf(bar, bar.beams!)).not.toEqual(standardJoins(bar, got));
    }
  });

  it('3/8: the default values are quaver, semiquaver and crotchet; the prompt names the semiquavers when the bar has no quaver', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 200; seed += 1) {
      const { bar, out } = draw({ time: { beats: 3, beatUnit: 8 } }, seed);
      for (const e of bar.events) seen.add(e.duration.value);
      const quavers = bar.events.some((e) => e.duration.value === 'quaver');
      expect(out.prompt).toBe(
        quavers
          ? 'Beam the [[quaver|quavers]] correctly: tap between notes to join or split.'
          : 'Beam the [[semiquaver|semiquavers]] correctly: tap between notes to join or split.',
      );
    }
    // A crotchet leaves one quaver, which holds at most two beamable notes: such a bar is never accepted (spec 4.2).
    expect([...seen].sort()).toEqual(['quaver', 'semiquaver']);
  });

  it('3/8 beams the whole bar of beamable notes together, and 9/8 and 12/8 beam each dotted beat', () => {
    // Written by hand: the standard beaming of three quavers in 3/8, and of quavers in groups of three in 9/8.
    const q = (n: number): Bar => ({ events: Array.from({ length: n }, () => ({ kind: 'note' as const, pitches: [{ letter: 'B' as const, accidental: 0 as const, octave: 4 }], duration: { value: 'quaver' as const, dots: 0 as const } })) });
    expect(rhythm.beamGroups(q(3), { beats: 3, beatUnit: 8 })).toEqual([[0, 1, 2]]);
    expect(rhythm.beamGroups(q(9), { beats: 9, beatUnit: 8 })).toEqual([[0, 1, 2], [3, 4, 5], [6, 7, 8]]);
    expect(rhythm.beamGroups(q(12), { beats: 12, beatUnit: 8 })).toEqual([[0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11]]);
  });

  it('2/2 beams semiquavers one group per crotchet (ruling 3), so eight semiquavers are two groups of four', () => {
    const sq = (n: number): Bar => ({ events: Array.from({ length: n }, () => ({ kind: 'note' as const, pitches: [{ letter: 'B' as const, accidental: 0 as const, octave: 4 }], duration: { value: 'semiquaver' as const, dots: 0 as const } })) });
    expect(rhythm.beamGroups(sq(16), { beats: 2, beatUnit: 2 })).toEqual([[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11], [12, 13, 14, 15]]);
    // The generator takes its standard beaming from the engine, so a 2/2 bar with semiquavers is marked against that.
    for (let seed = 0; seed < 100; seed += 1) {
      const { bar, time } = draw({ time: { beats: 2, beatUnit: 2 }, values: [D('semiquaver'), D('quaver'), D('crotchet'), D('minim')] }, seed);
      expect(joinsOf(bar, bar.beams!)).not.toEqual(standardJoins(bar, time));
    }
  });

  it('old times keep today\'s defaults and the quaver rule', () => {
    // 6/8 still draws dotted crotchet, quaver, crotchet; 4/4 still needs four quavers.
    for (let seed = 0; seed < 60; seed += 1) {
      const { bar } = draw({ time: { beats: 6, beatUnit: 8 } }, seed);
      expect(bar.events.every((e) => ['crotchet', 'quaver'].includes(e.duration.value))).toBe(true);
    }
  });
});
