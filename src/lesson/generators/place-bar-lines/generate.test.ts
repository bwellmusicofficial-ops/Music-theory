import { describe, expect, it } from 'vitest';
import { rhythm } from '@/engine/rhythm';
import { createRng } from '@/engine/rng';
import { D } from '../shared/params';
import { recordingRng, runBattery } from '../shared/test-kit';
import { paramsSchema, placeBarLines } from './index';

runBattery({
  generator: placeBarLines as never,
  sets: [
    { name: '4/4 crotchets and minims, defaults', params: {} },
    { name: '4/4 with quavers', params: { values: [D('crotchet'), D('minim'), D('quaver')] } },
    { name: '3/4 two bars', params: { time: { beats: 3, beatUnit: 4 }, bars: 2, values: [D('crotchet'), D('minim'), D('quaver')] } },
    { name: '2/4 crotchets, minims and quavers', params: { time: { beats: 2, beatUnit: 4 }, values: [D('crotchet'), D('minim'), D('quaver')] } },
    { name: '2/2', params: { time: { beats: 2, beatUnit: 2 }, values: [D('minim'), D('crotchet'), D('semibreve'), D('quaver')] } },
    { name: '3/2 tune', params: { time: { beats: 3, beatUnit: 2 }, melody: 'tune', values: [D('minim'), D('crotchet'), D('semibreve'), D('quaver')] } },
    { name: '4/2 with the breve', params: { time: { beats: 4, beatUnit: 2 }, values: [D('breve'), D('semibreve'), D('minim'), D('crotchet')] } },
    { name: '3/8 (the quick-reference example)', params: { time: { beats: 3, beatUnit: 8 }, values: [D('quaver'), D('crotchet'), D('semiquaver')], bars: 3 } },
    { name: '3/8 tune', params: { time: { beats: 3, beatUnit: 8 }, melody: 'tune', values: [D('crotchet', 1), D('crotchet'), D('quaver'), D('semiquaver')] } },
    { name: '6/8', params: { time: { beats: 6, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver')] } },
    { name: '9/8, two bars', params: { time: { beats: 9, beatUnit: 8 }, bars: 2, values: [D('crotchet', 1), D('crotchet'), D('quaver')] } },
    { name: '12/8 tune (the quick-reference example)', params: { time: { beats: 12, beatUnit: 8 }, bars: 2, melody: 'tune', values: [D('crotchet', 1), D('crotchet'), D('quaver')] } },
    { name: '4/4 tune', params: { melody: 'tune', values: [D('crotchet'), D('minim'), D('quaver')] } },
    { name: '3/4 dotted minims, tune', params: { time: { beats: 3, beatUnit: 4 }, melody: 'tune', values: [D('crotchet'), D('minim'), D('minim', 1)] } },
  ],
});

type Payload = { passage: { bars: { events: { kind: string; pitches?: { letter: string; accidental: number; octave: number }[] }[] }[] } };

describe('place-bar-lines spec', () => {
  it('rejects a pool of equal lengths and unknown params', () => {
    expect(paramsSchema.safeParse({ values: [D('crotchet'), D('crotchet', 0)] }).success).toBe(false);
    expect(paramsSchema.safeParse({ bars: 4 }).success).toBe(false);
  });

  it('draws the bars (one pick per note); a tune adds an int and one pick per further note', () => {
    // Bars: four crotchets, two minims, four crotchets (ten notes).
    const { rng, calls } = recordingRng([0, 0, 0, 0, 1, 1, 0, 0, 0, 0]);
    placeBarLines.generate(paramsSchema.parse({ melody: 'tune' }), rng, 'uk');
    expect(calls).toEqual([...Array(10).fill('pick'), 'int', ...Array(9).fill('pick')]);
    const plain = recordingRng([0, 0, 0, 0, 1, 1, 0, 0, 0, 0]);
    placeBarLines.generate(paramsSchema.parse({}), plain.rng, 'uk');
    expect(plain.calls).toEqual(Array(10).fill('pick'));
  });

  it('every bar differs from the one before, and there are 4 to 12 notes in 2 to 3 bars', () => {
    for (let seed = 0; seed < 200; seed += 1) {
      const { passage } = placeBarLines.generate(paramsSchema.parse({}), createRng(seed), 'uk').payload as Payload;
      expect(passage.bars.length).toBeGreaterThanOrEqual(2);
      passage.bars.forEach((bar, i) => {
        if (i > 0) expect(JSON.stringify(bar.events)).not.toBe(JSON.stringify(passage.bars[i - 1]!.events));
      });
      const total = passage.bars.reduce((s, b) => s + b.events.length, 0);
      expect(total).toBeGreaterThanOrEqual(4);
      expect(total).toBeLessThanOrEqual(12);
    }
  });

  it('a rhythm-only question is all B4; a tune moves by step in C major with no accidentals', () => {
    const rhythmOnly = placeBarLines.generate(paramsSchema.parse({ values: [D('crotchet'), D('minim')] }), createRng(3), 'uk').payload as Payload;
    for (const e of rhythmOnly.passage.bars.flatMap((b) => b.events)) expect(e.pitches).toEqual([{ letter: 'B', accidental: 0, octave: 4 }]);
    const tune = placeBarLines.generate(paramsSchema.parse({ melody: 'tune', values: [D('crotchet'), D('minim')] }), createRng(3), 'uk').payload as Payload;
    const letters = 'CDEFGAB';
    const steps = tune.passage.bars.flatMap((b) => b.events).map((e) => e.pitches![0]!.octave * 7 + letters.indexOf(e.pitches![0]!.letter));
    for (let i = 1; i < steps.length; i += 1) expect(Math.abs(steps[i]! - steps[i - 1]!)).toBe(1);
  });

  it('the prompt links bar lines', () => {
    expect(placeBarLines.generate(paramsSchema.parse({}), createRng(1), 'us').prompt).toBe('Tap the gaps where the missing [[bar-line|bar lines]] go.');
  });
});

describe('place-bar-lines: Grade 2 and 3 times', () => {
  const twelve = { time: { beats: 12, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver')] };

  it('refuses a pool that cannot fill the bar, 4/8, and bars that would rarely fit in 12 notes', () => {
    expect(paramsSchema.safeParse({ time: { beats: 6, beatUnit: 8 } }).success).toBe(false);
    expect(paramsSchema.safeParse({ time: { beats: 4, beatUnit: 8 }, values: twelve.values }).success).toBe(false);
    // Three bars of 12/8 need at least 12 notes, and no two next-door bars may match.
    expect(paramsSchema.safeParse({ ...twelve, bars: 3 }).success).toBe(false);
    expect(paramsSchema.safeParse({ ...twelve, bars: 2 }).success).toBe(true);
  });

  it('every bar is cleanly grouped: no minim across the middle of 6/8, no dotted crotchet off the beat', () => {
    for (const time of [{ beats: 6, beatUnit: 8 }, { beats: 9, beatUnit: 8 }] as const) {
      for (let seed = 0; seed < 100; seed += 1) {
        const { passage } = placeBarLines.generate(paramsSchema.parse({ time, bars: 2, values: twelve.values }), createRng(seed), 'uk').payload as Payload;
        passage.bars.forEach((bar) => {
          const events = bar.events as never[];
          expect(rhythm.groupingProblems({ events }, time)).toEqual([]);
        });
      }
    }
  });
});
