import { describe, expect, it } from 'vitest';
import { rhythm } from '@/engine/rhythm';
import { createRng } from '@/engine/rng';
import { D } from '../shared/params';
import { recordingRng, runBattery } from '../shared/test-kit';
import { paramsSchema, spotTheBar } from './index';

const parse = (input: object) => paramsSchema.parse(input);

runBattery({
  generator: spotTheBar as never,
  sets: [
    { name: '4/4, defaults', params: {} },
    { name: '4/4, four bars, quavers', params: { bars: 4, values: [D('crotchet'), D('minim'), D('quaver'), D('semibreve')] } },
    { name: '3/4, short only', params: { time: { beats: 3, beatUnit: 4 }, fault: 'short', values: [D('crotchet'), D('minim')] } },
    { name: '2/4, long only', params: { time: { beats: 2, beatUnit: 4 }, fault: 'long', values: [D('crotchet'), D('minim'), D('quaver')] } },
    { name: '3/2', params: { time: { beats: 3, beatUnit: 2 }, values: [D('minim'), D('crotchet'), D('semibreve'), D('quaver')] } },
    { name: '4/2 with the breve', params: { time: { beats: 4, beatUnit: 2 }, values: [D('breve'), D('semibreve'), D('minim'), D('crotchet')] } },
    { name: '3/8', params: { time: { beats: 3, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver'), D('semiquaver')] } },
    { name: '6/8', params: { time: { beats: 6, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver')] } },
    { name: '9/8 (the quick-reference example)', params: { time: { beats: 9, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver')] } },
    { name: '12/8, four bars', params: { time: { beats: 12, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver')], bars: 4 } },
    { name: '2/2', params: { time: { beats: 2, beatUnit: 2 }, values: [D('minim'), D('crotchet'), D('semibreve')] } },
  ],
});

describe('spot-the-bar spec', () => {
  it('the faulty bar is wrong by the right amount, every other bar is full', () => {
    for (const fault of ['short', 'long'] as const) {
      const { rng } = recordingRng();
      const out = spotTheBar.generate(parse({ fault }), rng, 'uk');
      const payload = out.payload as { passage: { time: never; bars: never[] }; mistake: { bar: number }; select: string };
      payload.passage.bars.forEach((bar, i) => {
        const status = rhythm.checkBarLength(bar, payload.passage.time).status;
        expect(status).toBe(i === payload.mistake.bar ? fault : 'complete');
      });
    }
  });

  it('either: bars, int, pick(short/long) and, for a long bar, pick(extra)', () => {
    const short = recordingRng([]);
    spotTheBar.generate(parse({}), short.rng, 'uk');
    // All picks index 0: four crotchets per bar (12), the bar, then 'short'.
    expect(short.calls).toEqual([...Array(12).fill('pick'), 'int', 'pick']);
    const long = recordingRng([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1]);
    spotTheBar.generate(parse({}), long.rng, 'uk');
    expect(long.calls).toEqual([...Array(12).fill('pick'), 'int', 'pick', 'pick']);
  });

  it('explanation example: a long bar', () => {
    const { rng } = recordingRng([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1]);
    const out = spotTheBar.generate(parse({}), rng, 'uk');
    expect(out.prompt).toBe('One [[bar|bar]] has the wrong number of beats. Tap it.');
    expect((out.payload as { explanation: string }).explanation).toBe(
      '[[bar|Bar]] 1 has 6 beats: 4 [[crotchet|crotchets]] (1 each), [[minim|minim]] (2). That is 2 beats too many.',
    );
  });

  it('a one-note short bar becomes long instead', () => {
    const { rng } = recordingRng([0]);
    const out = spotTheBar.generate(parse({ fault: 'short', values: [D('semibreve'), D('crotchet')] }), rng, 'uk');
    const payload = out.payload as { passage: { bars: { events: unknown[] }[] }; mistake: { bar: number } };
    expect(payload.passage.bars[payload.mistake.bar]!.events.length).toBeGreaterThan(1);
  });
});

describe('spot-the-bar: Grade 2 and 3 times', () => {
  const nine = { time: { beats: 9, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver')], fault: 'long' as const };

  it('refuses a pool that cannot fill the bar, and 4/8', () => {
    expect(paramsSchema.safeParse({ time: { beats: 6, beatUnit: 8 } }).success).toBe(false);
    expect(paramsSchema.safeParse({ time: { beats: 4, beatUnit: 8 }, values: nine.values }).success).toBe(false);
  });

  it('compound time counts in quavers: prompt and explanation (UK and US)', () => {
    const uk = spotTheBar.generate(parse(nine), createRng(3), 'uk');
    expect(uk.prompt).toBe('One [[bar|bar]] has the wrong number of [[quaver|quavers]]. Tap it.');
    const explanation = (uk.payload as { explanation: string }).explanation;
    expect(explanation).toMatch(/^\[\[bar\|Bar\]\] \d has \d+ \[\[quaver\|quavers\]\]/);
    expect(explanation).toMatch(/That is \d+ \[\[quaver\|quavers?\]\] too many\.$/);
    const us = spotTheBar.generate(parse(nine), createRng(3), 'us');
    expect(us.prompt).toBe('One [[bar|measure]] has the wrong number of [[quaver|eighth notes]]. Tap it.');
    expect((us.payload as { explanation: string }).explanation).toContain('eighth notes');
  });

  it('minim beats in 2/2 and quaver beats in 3/8 are named', () => {
    const half = spotTheBar.generate(parse({ time: { beats: 2, beatUnit: 2 }, values: [D('minim'), D('crotchet'), D('semibreve')], fault: 'long' }), createRng(5), 'uk');
    expect((half.payload as { explanation: string }).explanation).toContain('[[minim|minim]] beat');
    expect(half.prompt).toBe('One [[bar|bar]] has the wrong number of beats. Tap it.');
    const eighth = spotTheBar.generate(parse({ time: { beats: 3, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver')], fault: 'long' }), createRng(5), 'us');
    expect((eighth.payload as { explanation: string }).explanation).toMatch(/eighth notes?\]\] beats?/);
  });

  it('every correct bar is well grouped, in every Grade 2 and 3 time', () => {
    for (const [beats, beatUnit, values] of [
      [6, 8, [D('crotchet', 1), D('crotchet'), D('quaver')]],
      [12, 8, [D('crotchet', 1), D('crotchet'), D('quaver')]],
      [3, 8, [D('crotchet', 1), D('crotchet'), D('quaver'), D('semiquaver')]],
      [4, 2, [D('breve'), D('semibreve'), D('minim'), D('crotchet')]],
    ] as const) {
      const time = { beats, beatUnit };
      for (let seed = 0; seed < 100; seed += 1) {
        const payload = spotTheBar.generate(parse({ time, values }), createRng(seed), 'uk').payload as { passage: { bars: never[] }; mistake: { bar: number } };
        payload.passage.bars.forEach((bar, i) => {
          if (i !== payload.mistake.bar) expect(rhythm.groupingProblems(bar, time), `${beats}/${beatUnit} seed ${seed} bar ${i}`).toEqual([]);
        });
      }
    }
  });
});
