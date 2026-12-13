import { describe, expect, it } from 'vitest';
import { pitch } from '@/engine/pitch';
import { createRng } from '@/engine/rng';
import { GRADE_3_MAJOR, GRADE_3_MINOR } from '../shared/params';
import { recordingRng, runBattery } from '../shared/test-kit';
import { intervalByNumber, paramsSchema } from './index';

const parse = (input: object) => paramsSchema.parse(input);

runBattery({
  generator: intervalByNumber as never,
  sets: [
    { name: 'defaults', params: {} },
    { name: 'four options, bass', params: { options: 4, clef: 'bass' } },
    { name: 'two options, 2nd to 5th', params: { options: 2, numbers: [2, 3, 4, 5] } },
    { name: 'wide keys', params: { keys: ['C', 'G', 'D', 'F', 'A', 'E', 'B'], options: 4 } },
  ],
});

describe('interval-by-number spec', () => {
  it('pick key, pick number, final shuffle', () => {
    const { rng, calls } = recordingRng([2, 3]);
    const out = intervalByNumber.generate(parse({}), rng, 'uk');
    expect(calls).toEqual(['pick', 'pick', 'shuffle']);
    expect(out.prompt).toBe('What is the [[interval|interval]] from the first note (the key note) up to the second?');
  });

  it('example: D up to A is a 5th; the wrong 4th stops at G', () => {
    const { rng } = recordingRng([2, 3]);
    const out = intervalByNumber.generate(parse({}), rng, 'uk');
    const payload = out.payload as { options: { face: { text: string }; reason?: string }[]; exhibit: { passage: { key: { tonic: { letter: string } }; bars: { events: { pitches: { letter: string; accidental: number }[] }[] }[] } } };
    expect(payload.options).toEqual([
      { id: 'a', face: { kind: 'text', text: '5th' } },
      { id: 'b', face: { kind: 'text', text: '4th' }, reason: 'Counting D as 1, the 4th is G. The second note is A, which is the 5th.' },
      { id: 'c', face: { kind: 'text', text: '6th' }, reason: 'Counting D as 1, the 6th is B. The second note is A, which is the 5th.' },
    ]);
    expect(payload.exhibit.passage.bars[0]!.events.map((e) => e.pitches[0]!.letter)).toEqual(['D', 'A']);
  });

  it('the 2nd and the 8th still have enough wrong options', () => {
    for (const n of [2, 8]) {
      const out = intervalByNumber.generate(parse({ numbers: [n], options: 4 }), recordingRng([0, 0]).rng, 'uk');
      expect((out.payload as { options: unknown[] }).options).toHaveLength(4);
    }
  });

  it('spells every degree as it is in the key, never by bare letter', () => {
    const cases: [string, number, string][] = [
      ['D', 3, 'F♯'],
      ['D', 7, 'C♯'],
      ['G', 7, 'F♯'],
      ['F', 4, 'B♭'],
    ];
    for (const [key, n, note] of cases) {
      const out = intervalByNumber.generate(parse({ keys: [key], numbers: [n], options: 4 }), createRng(1), 'uk');
      const payload = out.payload as { options: { face: { text: string }; reason?: string }[] };
      const wrongs = payload.options.filter((o) => o.reason);
      expect(wrongs.length).toBe(3);
      for (const w of wrongs) expect(w.reason, `${key} ${n}`).toContain(`The second note is ${note}, which is the ${n === 3 ? '3rd' : `${n}th`}.`);
    }
    const d3 = intervalByNumber.generate(parse({ keys: ['D'], numbers: [3], options: 4 }), createRng(1), 'uk');
    const reasons = (d3.payload as { options: { reason?: string }[] }).options.map((o) => o.reason).filter(Boolean);
    expect(reasons).toContain('Counting D as 1, the 4th is G. The second note is F♯, which is the 3rd.');
    expect(reasons.join(' ')).not.toMatch(/F,/);
  });
});

// --- Grades 2 and 3: key objects and minor keys (docs/generators-grades-2-3.md 6.1) -----------------------------------

const minorKey = (letter: string, accidental = 0) => ({ tonic: { letter, accidental }, mode: 'minor' });
const majorKey = (letter: string, accidental = 0) => ({ tonic: { letter, accidental }, mode: 'major' });
const notesOf = (q: { payload: unknown }) =>
  (q.payload as { exhibit: { passage: { bars: { events: { pitches: object[] }[] }[] } } }).exhibit.passage.bars[0]!.events.map((e) => pitch.formatPitch(e.pitches[0] as never));

describe('interval-by-number: key objects and minor keys', () => {
  it('rng calls: key, number, then the form only for a minor key, then the shuffle', () => {
    const major = recordingRng([0, 0]);
    intervalByNumber.generate(parse({ keys: [majorKey('B', -1), minorKey('A')] }), major.rng, 'uk');
    expect(major.calls).toEqual(['pick', 'pick', 'shuffle']);
    const minor = recordingRng([1, 0, 0]);
    intervalByNumber.generate(parse({ keys: [majorKey('B', -1), minorKey('A')] }), minor.rng, 'uk');
    expect(minor.calls).toEqual(['pick', 'pick', 'pick', 'shuffle']);
  });

  it('hand-checked: B flat major and A flat major notes above the tonic (engine-checked table, section 6)', () => {
    // numbers [2..8] in order; the index picked is the position in that list
    const rows: [object, string[]][] = [
      [majorKey('B', -1), ['C5', 'D5', 'Eb5', 'F5', 'G5', 'A5', 'Bb5']],
      [majorKey('A', -1), ['Bb4', 'C5', 'Db5', 'Eb5', 'F5', 'G5', 'Ab5']],
    ];
    for (const [key, expected] of rows) {
      expected.forEach((note, i) => {
        const q = intervalByNumber.generate(parse({ keys: [key] }), recordingRng([0, i]).rng, 'uk');
        expect(notesOf(q)[1], `${JSON.stringify(key)} ${i + 2}`).toBe(note);
      });
    }
  });

  it('hand-checked: F sharp, C sharp and G minor in the harmonic form, with the melodic and natural 6th and 7th', () => {
    const rows: [object, string, number, string][] = [
      [minorKey('F', 1), 'harmonic', 6, 'D5'],
      [minorKey('F', 1), 'melodic', 6, 'D#5'],
      [minorKey('F', 1), 'harmonic', 7, 'E#5'],
      [minorKey('F', 1), 'natural', 7, 'E5'],
      [minorKey('C', 1), 'harmonic', 7, 'B#5'],
      [minorKey('C', 1), 'natural', 7, 'B4'],
      [minorKey('C', 1), 'melodic', 6, 'A#4'],
      [minorKey('G'), 'harmonic', 6, 'Eb5'],
      [minorKey('G'), 'melodic', 6, 'E5'],
      [minorKey('G'), 'harmonic', 7, 'F#5'],
      [minorKey('G'), 'natural', 7, 'F5'],
      [minorKey('G'), 'harmonic', 3, 'Bb4'],
    ];
    for (const [key, form, n, note] of rows) {
      const q = intervalByNumber.generate(parse({ keys: [key], forms: [form], numbers: [n] }), createRng(3), 'uk');
      const letter = note.replace(/[0-9]/g, '');
      expect(notesOf(q)[1]!.replace(/[0-9]/g, ''), `${JSON.stringify(key)} ${form} ${n}`).toBe(letter);
    }
    const q = intervalByNumber.generate(parse({ keys: [minorKey('F', 1)], forms: ['melodic'], numbers: [6], options: 2 }), createRng(1), 'uk');
    expect(notesOf(q)).toEqual(['F#4', 'D#5']);
  });

  it('names the tonic with its sign, and uses the sixth and seventh of the form asked for', () => {
    const q = intervalByNumber.generate(parse({ keys: [minorKey('F', 1)], forms: ['harmonic'], numbers: [7], options: 3 }), createRng(5), 'uk');
    const reasons = (q.payload as { options: { reason?: string }[] }).options.map((o) => o.reason).filter(Boolean).join(' ');
    expect(reasons).toContain('Counting F♯ as 1');
    expect(reasons).toContain('The second note is E♯, which is the 7th.');
  });

  it('bass clef uses the tonic octave of the key (G minor at G2, C minor at C3)', () => {
    const g = intervalByNumber.generate(parse({ keys: [minorKey('G')], numbers: [3], clef: 'bass' }), createRng(1), 'uk');
    expect(notesOf(g)).toEqual(['G2', 'Bb2']);
    const c = intervalByNumber.generate(parse({ keys: [minorKey('C')], numbers: [3], clef: 'bass' }), createRng(1), 'uk');
    expect(notesOf(c)).toEqual(['C3', 'Eb3']);
  });

  it('letters in a list keep the Grade 1 octaves in bass clef (octave 3)', () => {
    const q = intervalByNumber.generate(parse({ keys: ['G'], numbers: [5], clef: 'bass' }), createRng(1), 'uk');
    expect(notesOf(q)).toEqual(['G3', 'D4']);
  });

  it('refuses a key with more than four sharps or flats, repeats, and a repeated form', () => {
    expect(paramsSchema.safeParse({ keys: [majorKey('B')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ keys: ['A', majorKey('A')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ keys: [minorKey('A')], forms: ['natural', 'natural'] }).success).toBe(false);
    expect(paramsSchema.safeParse({ keys: ['B'] }).success).toBe(true);
  });
});

runBattery({
  generator: intervalByNumber as never,
  minDistinct: 20,
  sets: [
    { name: 'every Grade 3 key, three forms, four options', params: { keys: GRADE_3_MAJOR.concat(GRADE_3_MINOR), forms: ['harmonic', 'natural', 'melodic'], options: 4 } },
    { name: 'every Grade 3 key in bass', params: { keys: GRADE_3_MAJOR.concat(GRADE_3_MINOR), clef: 'bass' } },
  ],
});
