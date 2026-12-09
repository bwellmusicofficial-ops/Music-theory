import { describe, expect, it } from 'vitest';
import { rhythm } from '@/engine/rhythm';
import { createRng } from '@/engine/rng';
import { D } from '../shared/params';
import { recordingRng, runBattery } from '../shared/test-kit';
import { completeTheBar, paramsSchema } from './index';

const parse = (input: object) => paramsSchema.parse(input);
const four = [D('semibreve'), D('minim'), D('crotchet'), D('quaver')];

runBattery({
  generator: completeTheBar as never,
  sets: [
    { name: '4/4 notes, defaults', params: {} },
    { name: '4/4 notes with quavers, four-symbol palette', params: { values: four, paletteSize: 4 } },
    { name: '3/4 notes', params: { time: { beats: 3, beatUnit: 4 }, values: [D('minim'), D('crotchet'), D('quaver')], bars: 3 } },
    { name: '2/4 notes', params: { time: { beats: 2, beatUnit: 4 }, values: [D('minim'), D('crotchet'), D('quaver')], bars: 1, paletteSize: 2 } },
    { name: '4/4 rests', params: { missing: 'rest', values: [D('minim'), D('crotchet'), D('quaver')] } },
    { name: '3/4 rests', params: { missing: 'rest', time: { beats: 3, beatUnit: 4 }, values: [D('minim'), D('crotchet'), D('quaver')] } },
    { name: '2/2 notes', params: { time: { beats: 2, beatUnit: 2 }, values: [D('minim'), D('crotchet'), D('semibreve'), D('quaver')], paletteSize: 4 } },
    { name: '3/2 notes (the quick-reference example)', params: { time: { beats: 3, beatUnit: 2 }, values: [D('minim'), D('crotchet'), D('semibreve')] } },
    { name: '3/2 rests', params: { time: { beats: 3, beatUnit: 2 }, missing: 'rest', values: [D('minim'), D('crotchet'), D('semibreve')] } },
    { name: '4/2 notes with the breve', params: { time: { beats: 4, beatUnit: 2 }, values: [D('breve'), D('semibreve'), D('minim'), D('crotchet')], paletteSize: 4 } },
    { name: '4/2 rests', params: { time: { beats: 4, beatUnit: 2 }, missing: 'rest', values: [D('semibreve'), D('minim'), D('crotchet')] } },
    { name: '3/8 notes', params: { time: { beats: 3, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver'), D('semiquaver')], paletteSize: 4 } },
    { name: '3/8 rests', params: { time: { beats: 3, beatUnit: 8 }, missing: 'rest', values: [D('crotchet'), D('quaver'), D('semiquaver')] } },
    { name: '6/8 notes', params: { time: { beats: 6, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver')] } },
    { name: '6/8 rests (the quick-reference example)', params: { time: { beats: 6, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver')], missing: 'rest' } },
    { name: '9/8 notes, three bars', params: { time: { beats: 9, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver')], bars: 3 } },
    { name: '9/8 rests', params: { time: { beats: 9, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver')], missing: 'rest' } },
    { name: '12/8 notes', params: { time: { beats: 12, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver')] } },
    { name: '12/8 rests', params: { time: { beats: 12, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver')], missing: 'rest' } },
    { name: '4/4 dotted notes', params: { values: [D('minim', 1), D('minim'), D('crotchet'), D('crotchet', 1)], paletteSize: 3 } },
  ],
});

describe('complete-the-bar spec', () => {
  it('rejects a palette larger than the pool, or a pool of equal lengths', () => {
    expect(paramsSchema.safeParse({ paletteSize: 4 }).success).toBe(false);
    expect(paramsSchema.safeParse({ values: [D('crotchet'), D('crotchet'), D('minim')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ missing: 'rest', values: [D('minim', 1), D('minim'), D('crotchet')] }).success).toBe(false);
  });

  it('draws the bars, then the short bar, then the other palette symbols, then the palette order', () => {
    const { rng, calls } = recordingRng();
    const out = completeTheBar.generate(parse({}), rng, 'uk');
    // Defaults: every pick takes the first allowed value (crotchet), so each bar is four crotchets.
    expect(calls).toEqual([...Array(8).fill('pick'), 'int', 'shuffle', 'shuffle']);
    const payload = out.payload as { barIndex: number; count: number; passage: { bars: { events: unknown[] }[] }; palette: unknown[] };
    expect(payload.barIndex).toBe(0);
    expect(payload.count).toBe(1);
    expect(payload.passage.bars[0]!.events).toHaveLength(3);
    expect(payload.passage.bars[1]!.events).toHaveLength(4);
    expect(payload.palette).toEqual([
      { kind: 'note', duration: D('crotchet') },
      { kind: 'note', duration: D('minim') },
      { kind: 'note', duration: D('semibreve') },
    ]);
    expect(out.prompt).toBe('Add the missing note to complete the [[bar|bar]].');
  });

  it('a missing rest gives a palette of rests and says so', () => {
    const { rng } = recordingRng();
    const out = completeTheBar.generate(parse({ missing: 'rest' }), rng, 'us');
    expect(out.prompt).toBe('Add the missing rest to complete the [[bar|measure]].');
    expect((out.payload as { palette: { kind: string }[] }).palette.every((g) => g.kind === 'rest')).toBe(true);
  });
});

describe('complete-the-bar: Grade 2 and 3 times', () => {
  const six = { time: { beats: 6, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver')] };

  it('refuses a pool that cannot fill the bar: the default crotchet, minim, semibreve cannot fill 3/8 or 6/8', () => {
    expect(paramsSchema.safeParse({ time: { beats: 6, beatUnit: 8 } }).success).toBe(false);
    expect(paramsSchema.safeParse({ time: { beats: 3, beatUnit: 8 } }).success).toBe(false);
    expect(paramsSchema.safeParse(six).success).toBe(true);
    expect(paramsSchema.safeParse({ time: { beats: 4, beatUnit: 8 }, values: six.values }).success).toBe(false);
  });

  it('a missing rest may be the dotted crotchet rest in compound time only (owner ruling 5)', () => {
    expect(paramsSchema.safeParse({ ...six, missing: 'rest' }).success).toBe(true);
    expect(paramsSchema.safeParse({ time: { beats: 3, beatUnit: 4 }, values: [D('minim', 1), D('minim'), D('crotchet')], missing: 'rest' }).success).toBe(false);
    expect(paramsSchema.safeParse({ ...six, missing: 'rest', values: [D('crotchet', 1), D('crotchet'), D('quaver'), D('minim', 1)] }).success).toBe(false);
  });

  it('in compound time the answers include every length of the pool, the dotted crotchet rest too', () => {
    const lengths = new Set<string>();
    for (let seed = 0; seed < 300; seed += 1) {
      const payload = completeTheBar.generate(parse({ ...six, missing: 'rest' }), createRng(seed), 'uk').payload as {
        palette: { kind: string; duration: { value: string; dots: number } }[];
      };
      payload.palette.forEach((g) => lengths.add(`${g.kind} ${g.duration.value}${'.'.repeat(g.duration.dots)}`));
    }
    expect(lengths).toEqual(new Set(['rest crotchet.', 'rest crotchet', 'rest quaver']));
  });

  it('the finished bar is grouped by the beat: no crotchet rest on the last two quavers, no minim across a beat', () => {
    for (let seed = 0; seed < 300; seed += 1) {
      const payload = completeTheBar.generate(parse({ ...six, missing: 'rest' }), createRng(seed), 'uk').payload as {
        passage: { time: never; bars: { events: never[] }[] };
        barIndex: number;
        palette: { kind: 'rest'; duration: { value: string; dots: number } }[];
      };
      const short = payload.passage.bars[payload.barIndex]!;
      const gap = rhythm.checkBarLength(short, payload.passage.time).difference;
      const answer = payload.palette.find((g) => {
        const len = rhythm.durationLength(g.duration as never);
        return len.n * gap.d === gap.n * len.d;
      })!;
      const finished = { events: [...short.events, { kind: 'rest', duration: answer.duration }] };
      expect(rhythm.groupingProblems(finished as never, payload.passage.time), `seed ${seed}`).toEqual([]);
    }
  });
});
