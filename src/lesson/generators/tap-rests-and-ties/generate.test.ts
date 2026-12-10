import { describe, expect, it } from 'vitest';
import { rhythm } from '@/engine/rhythm';
import { createRng } from '@/engine/rng';
import { D } from '../shared/params';
import { runBattery } from '../shared/test-kit';
import { paramsSchema, tapRestsAndTies } from './index';

const T44 = { beats: 4, beatUnit: 4 };
const base = { time: T44, values: [D('crotchet'), D('minim')], bars: 2, bpm: 80 };

runBattery({
  generator: tapRestsAndTies as never,
  sets: [
    { name: 'crotchet rests', params: { ...base, rests: [D('crotchet')] } },
    { name: 'rests of three sizes, listen first', params: { ...base, values: [D('crotchet'), D('minim'), D('quaver')], rests: [D('crotchet'), D('minim'), D('quaver')], bars: 3, listenFirst: true } },
    { name: 'ties only', params: { ...base, ties: true } },
    { name: 'rests and ties', params: { ...base, rests: [D('crotchet')], ties: true, bars: 4 } },
    { name: '3/4 rests', params: { time: { beats: 3, beatUnit: 4 }, values: [D('crotchet'), D('minim')], rests: [D('crotchet'), D('minim')], bars: 2, bpm: 70 } },
    { name: '2/2 rests and ties', params: { time: { beats: 2, beatUnit: 2 }, values: [D('minim'), D('crotchet'), D('quaver')], rests: [D('minim'), D('crotchet')], ties: true, bars: 3, bpm: 60 } },
    { name: '3/2 rests', params: { time: { beats: 3, beatUnit: 2 }, values: [D('semibreve'), D('minim'), D('crotchet')], rests: [D('minim'), D('crotchet')], bars: 3, bpm: 60 } },
    { name: '4/2 rests and ties', params: { time: { beats: 4, beatUnit: 2 }, values: [D('semibreve'), D('minim'), D('crotchet')], rests: [D('semibreve'), D('minim')], ties: true, bars: 3, bpm: 60 } },
    { name: '3/8 rests and ties', params: { time: { beats: 3, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver'), D('semiquaver')], rests: [D('quaver'), D('crotchet')], ties: true, bars: 3, bpm: 80 } },
    { name: '6/8 rests and ties', params: { time: { beats: 6, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver')], rests: [D('quaver'), D('crotchet'), D('crotchet', 1)], ties: true, bars: 3, bpm: 56 } },
    { name: '9/8 rests', params: { time: { beats: 9, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver')], rests: [D('quaver'), D('crotchet', 1)], bars: 2, bpm: 50 } },
    { name: '12/8 rests and ties', params: { time: { beats: 12, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver')], rests: [D('quaver'), D('crotchet'), D('crotchet', 1)], ties: true, bars: 3, bpm: 66 } },
    { name: '2/4 with ties and quaver rests', params: { time: { beats: 2, beatUnit: 4 }, values: [D('crotchet'), D('quaver'), D('minim')], rests: [D('quaver')], ties: true, bars: 3, bpm: 90, showNotation: false, listenFirst: true } },
  ],
});

describe('tap-rests-and-ties spec', () => {
  it('rejects bad params', () => {
    expect(paramsSchema.safeParse({ ...base }).success).toBe(false);
    expect(paramsSchema.safeParse({ ...base, ties: true, bars: 1 }).success).toBe(false);
    expect(paramsSchema.safeParse({ ...base, rests: [D('minim', 1)] }).success).toBe(false);
    expect(paramsSchema.safeParse({ ...base, rests: [D('crotchet')], showNotation: false }).success).toBe(false);
  });

  it('every bar has a note; rests appear; ties join equal pitches across a bar line', () => {
    const params = paramsSchema.parse({ ...base, rests: [D('crotchet')], ties: true, bars: 3 });
    for (let seed = 0; seed < 100; seed += 1) {
      const out = tapRestsAndTies.generate(params, createRng(seed), 'uk');
      const payload = out.payload as { bars: { events: { kind: string; tieToNext?: boolean }[] }[]; time: never; bpm: number };
      expect(payload.bars.every((b) => b.events.some((e) => e.kind === 'note'))).toBe(true);
      expect(payload.bars.some((b) => b.events.some((e) => e.kind === 'rest'))).toBe(true);
      const tied = payload.bars.flatMap((b, i) => b.events.map((e, j) => ({ e, i, j, last: j === b.events.length - 1 }))).filter((x) => x.e.tieToNext);
      expect(tied).toHaveLength(1);
      expect(tied[0]!.last).toBe(true);
      // The tied pair is one tap: onsets are the notes minus one.
      const notes = payload.bars.flatMap((b) => b.events).filter((e) => e.kind === 'note').length;
      expect(rhythm.onsetTimes(payload.bars as never, payload.time, payload.bpm)).toHaveLength(notes - 1);
    }
  });

  it('prompts say what to do with rests and ties', () => {
    const rests = tapRestsAndTies.generate(paramsSchema.parse({ ...base, rests: [D('crotchet')] }), createRng(1), 'uk');
    expect(rests.prompt).toBe('Tap this rhythm. Rests are silent: do not tap.');
    const both = tapRestsAndTies.generate(paramsSchema.parse({ ...base, rests: [D('crotchet')], ties: true }), createRng(1), 'uk');
    expect(both.prompt).toBe('Tap this rhythm. Rests are silent: do not tap. A [[tie|tie]] joins two notes into one tap.');
  });
});

describe('tap-rests-and-ties: Grade 2 and 3 times', () => {
  const six = { time: { beats: 6, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver')], rests: [D('quaver'), D('crotchet', 1)], bars: 2, bpm: 56 };

  it('accepts the quick-reference example and the Grade 3 times, and refuses 4/8 and 5/4', () => {
    expect(paramsSchema.safeParse(six).success).toBe(true);
    for (const [beats, beatUnit] of [[9, 8], [12, 8]]) {
      expect(paramsSchema.safeParse({ ...six, time: { beats, beatUnit }, bpm: 60 }).success, `${beats}/${beatUnit}`).toBe(true);
    }
    const slow = { values: [D('minim'), D('crotchet')], rests: [D('crotchet')], bars: 2, bpm: 60 };
    for (const [beats, beatUnit] of [[2, 2], [3, 2], [4, 2]]) {
      expect(paramsSchema.safeParse({ ...slow, time: { beats, beatUnit } }).success, `${beats}/${beatUnit}`).toBe(true);
    }
    expect(paramsSchema.safeParse({ time: { beats: 3, beatUnit: 8 }, values: [D('crotchet'), D('quaver')], rests: [D('quaver')], bars: 2, bpm: 80 }).success).toBe(true);
    expect(paramsSchema.safeParse({ ...six, time: { beats: 4, beatUnit: 8 } }).success).toBe(false);
    expect(paramsSchema.safeParse({ ...six, time: { beats: 5, beatUnit: 4 } }).success).toBe(false);
  });

  it('compound time is tapped at 50 to 66 (owner ruling 16)', () => {
    expect(paramsSchema.safeParse({ ...six, bpm: 49 }).success).toBe(false);
    expect(paramsSchema.safeParse({ ...six, bpm: 50 }).success).toBe(true);
    expect(paramsSchema.safeParse({ ...six, bpm: 66 }).success).toBe(true);
    expect(paramsSchema.safeParse({ ...six, bpm: 67 }).success).toBe(false);
  });

  it('only the dotted crotchet rest is dotted, and only in compound time (owner ruling 5)', () => {
    expect(paramsSchema.safeParse({ ...six, rests: [D('crotchet', 1)] }).success).toBe(true);
    expect(paramsSchema.safeParse({ ...six, rests: [D('minim', 1)], values: [D('crotchet', 1), D('crotchet'), D('quaver'), D('minim', 1)] }).success).toBe(false);
    expect(paramsSchema.safeParse({ ...base, rests: [D('crotchet', 1)], values: [D('crotchet'), D('minim')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ time: { beats: 3, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver')], rests: [D('crotchet', 1)], bars: 2, bpm: 80 }).success).toBe(false);
  });

  it('refuses a breve or a demisemiquaver, and values that cannot fill a bar', () => {
    expect(paramsSchema.safeParse({ ...six, time: { beats: 4, beatUnit: 2 }, values: [D('breve'), D('minim')], rests: [D('minim')], bpm: 60 }).success).toBe(false);
    expect(paramsSchema.safeParse({ ...six, values: [D('crotchet'), D('minim')], rests: [D('crotchet', 1)] }).success).toBe(false);
  });

  it('a crotchet rest never covers the last two quavers of a beat, and a silent beat is one rest (owner rulings 4 and 6)', () => {
    const params = paramsSchema.parse({ ...six, time: { beats: 9, beatUnit: 8 }, rests: [D('quaver'), D('crotchet'), D('crotchet', 1)], bpm: 56 });
    let crotchetRests = 0;
    for (let seed = 0; seed < 300; seed += 1) {
      const out = tapRestsAndTies.generate(params, createRng(seed), 'uk');
      for (const bar of (out.payload as { bars: { events: { kind: string; duration: { value: string } }[] }[]; time: never }).bars) {
        expect(rhythm.groupingProblems(bar as never, { beats: 9, beatUnit: 8 })).toEqual([]);
        crotchetRests += bar.events.filter((e) => e.kind === 'rest' && e.duration.value === 'crotchet').length;
      }
    }
    expect(crotchetRests).toBeGreaterThan(0);
  });
});
