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
    { name: 'write, treble to bass', params: { answer: 'write' } },
    { name: 'write, bass to treble', params: { answer: 'write', from: 'bass' } },
    { name: 'write, either, same clef', params: { answer: 'write', from: 'either', sameClef: true } },
    { name: 'write, grade 3 keys', params: { answer: 'write', from: 'either', keys: GRADE_3_MAJOR.concat(GRADE_3_MINOR) } },
    { name: 'write, quavers (more than 12 notes are redrawn)', params: { answer: 'write', values: [D('quaver'), D('crotchet')] } },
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

  it('rejects an unknown answer, repeats and over-large keys', () => {
    expect(paramsSchema.safeParse({ answer: 'write' }).success).toBe(true);
    expect(paramsSchema.safeParse({ answer: 'draw' }).success).toBe(false);
    expect(paramsSchema.safeParse({ keys: ['C', 'C'] }).success).toBe(false);
    expect(paramsSchema.safeParse({ keys: [{ tonic: { letter: 'F', accidental: 1 }, mode: 'major' }] }).success).toBe(false);
  });
});

// --- answer: 'write' (place-notes, docs/generators-grades-2-3.md 5.5) ------------------------------------------------------

interface PN {
  passage: { clef: string; key: unknown; bars: { events: { pitches: Pitch[] }[] }[] };
  source: { passage: { clef: string; bars: { events: { pitches: Pitch[] }[] }[] } };
  blanks: { bar: number; event: number; role: string }[];
  accidentals?: boolean;
  speech?: string;
}
const pn = (params: object, seed: number): { q: ReturnType<typeof octaveTranspose.generate>; p: PN } => {
  const q = octaveTranspose.generate(parse({ answer: 'write', ...params }), createRng(seed), 'uk');
  return { q, p: q.payload as PN };
};
const flat = (passage: { bars: { events: { pitches: Pitch[] }[] }[] }): Pitch[] => passage.bars.flatMap((b) => b.events.map((e) => e.pitches[0]!));

describe('octave-transpose: answer write', () => {
  it('returns place-notes: the melody is the source, the octave-away version is the answer, every note a blank', () => {
    for (let seed = 0; seed < 60; seed++) {
      const { q, p } = pn({ from: 'either' }, seed);
      expect(q.type).toBe('place-notes');
      const from = p.source.passage.clef;
      expect(p.passage.clef).toBe(from === 'treble' ? 'bass' : 'treble');
      const given = flat(p.source.passage);
      const answer = flat(p.passage);
      expect(answer).toHaveLength(given.length);
      expect(p.blanks).toHaveLength(given.length);
      expect(p.blanks.map((b) => b.role)).toEqual(given.map((_, k) => `note ${k + 1}`));
      given.forEach((g, k) => {
        // one octave exactly: the same letter and sign, the octave number one away (treble down, bass up)
        expect(answer[k]!.letter).toBe(g.letter);
        expect(answer[k]!.accidental).toBe(g.accidental);
        expect(answer[k]!.octave).toBe(from === 'treble' ? g.octave - 1 : g.octave + 1);
      });
      expect(p.speech).toBe('positions');
    }
  });

  it('hand-checked: treble G4 becomes G3 in bass, at stave position 7 (engine-checked, section 5.5)', () => {
    // C major, one semibreve; picks: key 0, start index 2 (G4), no more picks
    const { rng } = recordingRng([0, 0, 2]);
    const q = octaveTranspose.generate(parse({ answer: 'write', bars: 1, values: [D('semibreve')] }), rng, 'uk');
    const p = q.payload as PN;
    expect(flat(p.source.passage).map(pitch.formatPitch)).toEqual(['G4']);
    expect(flat(p.passage).map(pitch.formatPitch)).toEqual(['G3']);
    expect(pitch.stavePosition(flat(p.source.passage)[0]!, 'treble')).toBe(2);
    expect(pitch.stavePosition(flat(p.passage)[0]!, 'bass')).toBe(7);
    expect(q.prompt).toBe('[[transpose|Transpose]] this melody an octave lower, writing it in the bass clef.');
  });

  it('bass to treble says higher; same clef keeps the clef', () => {
    expect(pn({ from: 'bass' }, 1).q.prompt).toBe('[[transpose|Transpose]] this melody an octave higher, writing it in the treble clef.');
    const same = pn({ sameClef: true }, 1);
    expect(same.p.passage.clef).toBe('treble');
    expect(same.q.prompt).toBe('[[transpose|Transpose]] this melody an octave lower, writing it in the treble clef.');
  });

  it('rng calls: the same as choose up to the tune, then no pick of the wrong note and no shuffle', () => {
    const choose = recordingRng();
    octaveTranspose.generate(parse({}), choose.rng, 'uk');
    const write = recordingRng();
    octaveTranspose.generate(parse({ answer: 'write' }), write.rng, 'uk');
    expect(choose.calls.slice(0, -3)).toEqual(write.calls);
    expect(choose.calls.slice(-3)).toEqual(['pick', 'pick', 'shuffle']);
  });

  it('accidentals: off in C major, on in any other key; minor keys keep the raised 7th', () => {
    expect(pn({}, 1).p.accidentals).toBe(false);
    expect(pn({ keys: ['G'] }, 1).p.accidentals).toBe(true);
    expect(pn({ keys: [{ tonic: { letter: 'A', accidental: 0 }, mode: 'minor' }] }, 1).p.accidentals).toBe(true);
  });

  it('never more than 12 blanks, even with quavers in two bars', () => {
    for (let seed = 0; seed < 80; seed++) expect(pn({ values: [D('quaver'), D('crotchet')] }, seed).p.blanks.length).toBeLessThanOrEqual(12);
  });

  it('options is for choose only', () => {
    expect(paramsSchema.safeParse({ answer: 'write', options: 3 }).success).toBe(false);
    expect(paramsSchema.safeParse({ options: 3 }).success).toBe(true);
  });
});
