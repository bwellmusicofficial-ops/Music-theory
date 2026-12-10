import { describe, expect, it } from 'vitest';
import { pitch } from '@/engine/pitch';
import { createRng } from '@/engine/rng';
import type { Passage, Pitch } from '@/engine/types';
import { GRADE_3_MAJOR, GRADE_3_MINOR } from '../shared/params';
import { recordingRng, runBattery } from '../shared/test-kit';
import { octaveTranspose, paramsSchema } from './index';

const parse = (input: object) => paramsSchema.parse(input);
const D = (value: string) => ({ value, dots: 0 });

runBattery({
  generator: octaveTranspose as never,
  minDistinct: 8,
  sets: [
    { name: 'defaults', params: {} },
    { name: 'from bass, four options', params: { from: 'bass', options: 4 } },
    { name: 'either, two options', params: { from: 'either', options: 2 } },
    { name: 'same clef, treble', params: { sameClef: true } },
    { name: 'same clef, bass, four options', params: { sameClef: true, from: 'bass', options: 4 } },
    { name: 'grade 3 major keys', params: { keys: GRADE_3_MAJOR, from: 'either', options: 4 } },
    { name: 'grade 3 minor keys', params: { keys: GRADE_3_MINOR, from: 'either', options: 4 } },
    { name: 'one bar, with a semibreve', params: { bars: 1, values: [D('crotchet'), D('minim'), D('semibreve')], options: 4 } },
  ],
});

interface MC {
  exhibit: { passage: Passage };
  options: { id: string; face: { passage: Passage }; reason?: string }[];
  correct: string;
}
const notes = (p: Passage): Pitch[] => p.bars.flatMap((b) => b.events.flatMap((e) => (e.kind === 'note' ? e.pitches : [])));
const run = (input: object, seed: number) => octaveTranspose.generate(parse(input), createRng(seed), 'uk');
const midis = (ps: Pitch[]) => ps.map(pitch.toMidi);

describe('octave-transpose spec', () => {
  it('rng calls: key, rhythm picks, tune start and steps, note index, direction, shuffle (no clef call unless either)', () => {
    const r = recordingRng([0]);
    octaveTranspose.generate(parse({ bars: 1, values: [D('semibreve')] }), r.rng, 'uk');
    // key; one semibreve; start; (no steps); index; direction; shuffle
    expect(r.calls).toEqual(['pick', 'pick', 'pick', 'pick', 'pick', 'shuffle']);
    const e = recordingRng([0]);
    octaveTranspose.generate(parse({ bars: 1, values: [D('semibreve')], from: 'either' }), e.rng, 'uk');
    expect(e.calls).toEqual(['pick', 'pick', 'pick', 'pick', 'pick', 'pick', 'shuffle']);
  });

  it('the right answer is every note exactly one perfect octave lower in bass clef (treble source)', () => {
    for (let seed = 0; seed < 200; seed++) {
      const q = run({}, seed);
      const mc = q.payload as MC;
      expect(mc.exhibit.passage.clef).toBe('treble');
      const right = mc.options.find((o) => o.id === mc.correct)!;
      expect(right.face.passage.clef).toBe('bass');
      expect(midis(notes(right.face.passage))).toEqual(midis(notes(mc.exhibit.passage)).map((m) => m - 12));
      expect(notes(right.face.passage).map((p) => p.letter)).toEqual(notes(mc.exhibit.passage).map((p) => p.letter));
      expect(q.prompt).toBe('Which [[stave|stave]] shows this melody an octave lower in the bass clef?');
    }
  });

  it('bass source goes an octave higher in treble clef', () => {
    const q = run({ from: 'bass' }, 5);
    const mc = q.payload as MC;
    const right = mc.options.find((o) => o.id === mc.correct)!;
    expect(right.face.passage.clef).toBe('treble');
    expect(midis(notes(right.face.passage))).toEqual(midis(notes(mc.exhibit.passage)).map((m) => m + 12));
    expect(q.prompt).toBe('Which [[stave|stave]] shows this melody an octave higher in the treble clef?');
  });

  it('sameClef: treble moves down in treble, bass moves up in bass; always practice wording', () => {
    for (const from of ['treble', 'bass'] as const) {
      for (let seed = 0; seed < 100; seed++) {
        const mc = run({ sameClef: true, from }, seed).payload as MC;
        const right = mc.options.find((o) => o.id === mc.correct)!;
        expect(right.face.passage.clef).toBe(from);
        const delta = from === 'treble' ? -12 : 12;
        expect(midis(notes(right.face.passage))).toEqual(midis(notes(mc.exhibit.passage)).map((m) => m + delta));
      }
    }
  });

  it('melody and answer stay within -4 to 12; wrong options within -6 to 14; the tune moves by step; rhythm matches', () => {
    for (const keys of [['C'], GRADE_3_MAJOR, GRADE_3_MINOR]) {
      for (const [from, sameClef] of [['treble', false], ['bass', false], ['treble', true], ['bass', true]] as const) {
        for (let seed = 0; seed < 120; seed++) {
          const mc = run({ keys, from, sameClef, options: 4 }, seed).payload as MC;
          const given = notes(mc.exhibit.passage);
          for (const p of given) expect(pitch.stavePosition(p, from)).toBeGreaterThanOrEqual(-4);
          for (const p of given) expect(pitch.stavePosition(p, from)).toBeLessThanOrEqual(12);
          const to = mc.options[0]!.face.passage.clef as 'treble' | 'bass';
          for (const o of mc.options) {
            const isRight = o.id === mc.correct;
            for (const p of notes(o.face.passage)) {
              const pos = pitch.stavePosition(p, to);
              expect(pos).toBeGreaterThanOrEqual(isRight ? -4 : -6);
              expect(pos).toBeLessThanOrEqual(isRight ? 12 : 14);
            }
            expect(o.face.passage.bars.map((b) => b.events.map((e) => e.duration))).toEqual(mc.exhibit.passage.bars.map((b) => b.events.map((e) => e.duration)));
          }
          // stepwise: neighbouring notes are a 2nd apart in letter terms
          const letters = 'CDEFGAB';
          for (let k = 1; k < given.length; k++) {
            const gap = Math.abs(letters.indexOf(given[k]!.letter) - letters.indexOf(given[k - 1]!.letter));
            expect([1, 6]).toContain(gap);
            expect(Math.abs(pitch.stavePosition(given[k]!, from) - pitch.stavePosition(given[k - 1]!, from))).toBe(1);
          }
        }
      }
    }
  });

  it('the four wrong options, in order, with their reasons (hand-built from C major, treble source)', () => {
    // picks: key, rhythm, start (index 1 of [0,2,4] = 2 steps above the tonic), note index, direction (-1).
    const { rng } = recordingRng([0, 0, 1, 0, 0]);
    const q = octaveTranspose.generate(parse({ bars: 1, values: [D('semibreve')], options: 4 }), rng, 'uk');
    const mc = q.payload as MC;
    const given = notes(mc.exhibit.passage);
    expect(given.map(pitch.formatPitch)).toEqual(['E4']);
    const right = notes(mc.options.find((o) => o.id === mc.correct)!.face.passage);
    expect(right.map(pitch.formatPitch)).toEqual(['E3']);
    const reasons = mc.options.filter((o) => o.id !== mc.correct).map((o) => ({ p: notes(o.face.passage).map(pitch.formatPitch), r: o.reason }));
    const byFirst = new Map(reasons.map((x) => [x.p[0]!, x.r]));
    // same pitch in bass: E4 is bass position 12; the same stave position (0) in bass is G2; moved one step: D3 or F3; two octaves: E2
    expect(byFirst.get('E4')).toBe('That is the same pitch in the bass clef, not an octave lower.');
    expect(byFirst.get('G2')).toBe('Those notes sit where the given notes sit, but the bass clef gives them new names: the first note is G, not E.');
    expect(byFirst.get('D3')).toBe('Note 1 is D, not E: every note must move by exactly an octave.');
    expect(byFirst.size).toBe(3);
  });

  it('options 3 uses the first two valid wrong options', () => {
    const mc = run({ options: 3 }, 9).payload as MC;
    expect(mc.options).toHaveLength(3);
    expect(mc.options.filter((o) => o.reason)).toHaveLength(2);
  });

  it('minor key: the raised 7th keeps its sign in the melody (harmonic minor), as the engine spells it', () => {
    const key = { tonic: { letter: 'A', accidental: 0 }, mode: 'minor' } as const;
    const gsharp = new Set<string>();
    for (let seed = 0; seed < 300; seed++) {
      for (const p of notes((run({ keys: [key], bars: 2 }, seed).payload as MC).exhibit.passage)) gsharp.add(pitch.formatPitch(p).replace(/\d/, ''));
    }
    const allowed = pitch.scale(key.tonic, 'harmonic-minor', 4).map((p) => pitch.formatPitch(p).replace(/\d/, ''));
    for (const n of gsharp) expect(allowed).toContain(n);
    expect(gsharp.has('G#')).toBe(true);
    expect(gsharp.has('G')).toBe(false);
  });

  it('rejects answer: write until place-notes exists, repeats and over-large keys', () => {
    expect(paramsSchema.safeParse({ answer: 'write' }).success).toBe(false);
    expect(paramsSchema.safeParse({ keys: ['C', 'C'] }).success).toBe(false);
    expect(paramsSchema.safeParse({ keys: [{ tonic: { letter: 'F', accidental: 1 }, mode: 'major' }] }).success).toBe(false);
  });
});
