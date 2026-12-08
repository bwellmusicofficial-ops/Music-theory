import { describe, expect, it } from 'vitest';
import { pitch } from '@/engine/pitch';
import { createRng } from '@/engine/rng';
import type { Accidental, Key, Letter, Passage, Pitch } from '@/engine/types';
import { GRADE_2_MAJOR, GRADE_3_MAJOR, GRADE_3_MINOR } from '../shared/params';
import { collectTexts, recordingRng, runBattery } from '../shared/test-kit';
import { paramsSchema, spotScaleNote } from './index';

const parse = (input: object) => paramsSchema.parse(input);
const wide = ['C', 'G', 'D', 'F', 'A', 'E', 'B'];

runBattery({
  generator: spotScaleNote as never,
  sets: [
    { name: 'defaults', params: {} },
    { name: 'missing sign only', params: { faults: ['missing-sign'] } },
    { name: 'wrong letter only, bass', params: { faults: ['wrong-letter'], clef: 'bass' } },
    { name: 'wider keys', params: { keys: wide } },
    { name: 'C major only (missing-sign cannot apply)', params: { keys: ['C'] } },
    // Grades 2 and 3
    { name: 'grade 3 major keys', params: { keys: GRADE_3_MAJOR, faults: ['wrong-letter', 'missing-sign'] } },
    { name: 'harmonic minor, all three faults', params: { keys: GRADE_3_MINOR, faults: ['wrong-letter', 'missing-sign', 'extra-sign'] } },
    { name: 'all forms, either direction', params: { keys: GRADE_3_MINOR, forms: ['natural', 'harmonic', 'melodic'], direction: 'either', faults: ['wrong-letter', 'missing-sign', 'extra-sign'] } },
    { name: 'accidentals, down, major and minor', params: { keys: [...GRADE_3_MAJOR, ...GRADE_3_MINOR].filter((_, i) => i !== 0), signature: 'accidentals', direction: 'down', forms: ['natural', 'harmonic', 'melodic'], faults: ['wrong-letter', 'missing-sign', 'extra-sign'] } },
    { name: 'bass clef, key objects', params: { keys: [...GRADE_2_MAJOR.slice(1), ...GRADE_3_MINOR], clef: 'bass', direction: 'either' } },
    { name: 'two wrong notes', params: { keys: GRADE_3_MINOR, wrongNotes: 2, faults: ['wrong-letter', 'missing-sign', 'extra-sign'] } },
    { name: 'two wrong notes, accidentals, bass', params: { keys: [...GRADE_3_MAJOR, ...GRADE_3_MINOR], wrongNotes: 2, signature: 'accidentals', clef: 'bass', direction: 'either', forms: ['natural', 'harmonic', 'melodic'] } },
  ],
});

interface P {
  passage: { key: { tonic: Pitch }; clef: string; bars: { events: { pitches: Pitch[] }[] }[] };
  mistake: { bar: number; event: number };
  explanation: string;
}

describe('spot-scale-note spec', () => {
  it('exactly one note differs from the true scale, and it is the marked one', () => {
    const params = parse({ keys: wide });
    for (let seed = 0; seed < 300; seed += 1) {
      const out = spotScaleNote.generate(params, createRng(seed), 'uk');
      const p = out.payload as P;
      const scale = pitch.scale(p.passage.key.tonic, 'major', p.passage.clef === 'treble' ? 4 : 3);
      const written = p.passage.bars.flatMap((b) => b.events.map((e) => e.pitches[0]!));
      const wrong = written.map((w, i) => (pitch.formatPitch(w) !== pitch.formatPitch(scale[i]!) ? i : -1)).filter((i) => i >= 0);
      expect(wrong).toEqual([p.mistake.bar * 4 + p.mistake.event]);
      expect(wrong[0]).not.toBe(0);
      expect(wrong[0]).not.toBe(7);
    }
  });

  it('C major never gets a missing-sign fault', () => {
    const { rng, lists } = recordingRng([0, 0, 0, 0]);
    spotScaleNote.generate(parse({ keys: ['C'] }), rng, 'uk');
    expect(lists[1]).toEqual(['wrong-letter']);
  });

  it('missing-sign example: G major, note 7 written as F natural', () => {
    // key index 1 (G), fault index 1 (missing-sign), note index 0 of the signed notes.
    const { rng, calls } = recordingRng([1, 1, 0]);
    const out = spotScaleNote.generate(parse({}), rng, 'uk');
    expect(calls).toEqual(['pick', 'pick', 'pick']);
    expect(out.prompt).toBe('This should be the scale of G major, going up. Tap the one wrong note.');
    const p = out.payload as P;
    expect(p.mistake).toEqual({ bar: 1, event: 2 });
    expect(p.explanation).toBe('Note 7 of G major should be F♯. This note is F natural. The key signature makes every F sharp.');
  });

  it('wrong-letter example: pick key, fault, position, direction', () => {
    // C major (index 0), only fault is wrong-letter; position index 3 (note 5), direction index 1 (up): G becomes A.
    const { rng, calls } = recordingRng([0, 0, 3, 1]);
    const out = spotScaleNote.generate(parse({ keys: ['C'] }), rng, 'uk');
    expect(calls).toEqual(['pick', 'pick', 'pick', 'pick']);
    expect((out.payload as P).explanation).toBe('Note 5 of C major should be G. This note is A.');
  });
});


// --- Grades 2 and 3 -----------------------------------------------------------------------------

const k = (letter: Letter, accidental: Accidental, mode: 'major' | 'minor'): Key => ({ tonic: { letter, accidental }, mode });
const name = (p: Pitch) => pitch.displayPitchClass(p) + p.octave;
const written = (passage: Passage) => passage.bars.flatMap((b) => b.events.map((e) => (e.kind === 'note' ? name(e.pitches[0]!) : 'rest')));
const mistakeIndexes = (out: { type: string; payload: unknown }): number[] => {
  const pl = out.payload as { mistake?: { bar: number; event: number }; targets?: { bar: number; event: number }[] };
  return (pl.targets ?? [pl.mistake!]).map((m) => m.bar * 4 + m.event);
};

/** The scales written out by hand from docs/generators-grades-2-3.md 2.2 and the engine checks of section 9. */
const SCALES: { label: string; key: ReturnType<typeof k> | string; params: object; notes: string[] }[] = [
  { label: 'C♯ harmonic minor', key: k('C', 1, 'minor'), params: {}, notes: ['C♯4', 'D♯4', 'E4', 'F♯4', 'G♯4', 'A4', 'B♯4', 'C♯5'] },
  { label: 'F♯ harmonic minor', key: k('F', 1, 'minor'), params: {}, notes: ['F♯4', 'G♯4', 'A4', 'B4', 'C♯5', 'D5', 'E♯5', 'F♯5'] },
  { label: 'E harmonic minor down', key: k('E', 0, 'minor'), params: { direction: 'down' }, notes: ['E5', 'D♯5', 'C5', 'B4', 'A4', 'G4', 'F♯4', 'E4'] },
  { label: 'D melodic minor down', key: k('D', 0, 'minor'), params: { direction: 'down', forms: ['melodic'] }, notes: ['D5', 'C5', 'B♭4', 'A4', 'G4', 'F4', 'E4', 'D4'] },
  { label: 'A natural minor', key: k('A', 0, 'minor'), params: { forms: ['natural'] }, notes: ['A4', 'B4', 'C5', 'D5', 'E5', 'F5', 'G5', 'A5'] },
  { label: 'A melodic minor up', key: k('A', 0, 'minor'), params: { forms: ['melodic'] }, notes: ['A4', 'B4', 'C5', 'D5', 'E5', 'F♯5', 'G♯5', 'A5'] },
  { label: 'G melodic minor up', key: k('G', 0, 'minor'), params: { forms: ['melodic'] }, notes: ['G4', 'A4', 'B♭4', 'C5', 'D5', 'E5', 'F♯5', 'G5'] },
  { label: 'F harmonic minor', key: k('F', 0, 'minor'), params: {}, notes: ['F4', 'G4', 'A♭4', 'B♭4', 'C5', 'D♭5', 'E5', 'F5'] },
  { label: 'B♭ major', key: k('B', -1, 'major'), params: {}, notes: ['B♭4', 'C5', 'D5', 'E♭5', 'F5', 'G5', 'A5', 'B♭5'] },
  { label: 'E♭ major', key: k('E', -1, 'major'), params: {}, notes: ['E♭4', 'F4', 'G4', 'A♭4', 'B♭4', 'C5', 'D5', 'E♭5'] },
  { label: 'A♭ major', key: k('A', -1, 'major'), params: {}, notes: ['A♭4', 'B♭4', 'C5', 'D♭5', 'E♭5', 'F5', 'G5', 'A♭5'] },
  { label: 'E major', key: k('E', 0, 'major'), params: {}, notes: ['E4', 'F♯4', 'G♯4', 'A4', 'B4', 'C♯5', 'D♯5', 'E5'] },
  { label: 'A major (a letter)', key: 'A', params: {}, notes: ['A4', 'B4', 'C♯5', 'D5', 'E5', 'F♯5', 'G♯5', 'A5'] },
  { label: 'G harmonic minor, bass', key: k('G', 0, 'minor'), params: { clef: 'bass' }, notes: ['G2', 'A2', 'B♭2', 'C3', 'D3', 'E♭3', 'F♯3', 'G3'] },
  { label: 'D harmonic minor, bass', key: k('D', 0, 'minor'), params: { clef: 'bass' }, notes: ['D3', 'E3', 'F3', 'G3', 'A3', 'B♭3', 'C♯4', 'D4'] },
  { label: 'D major (a letter), bass: Grade 1 octave', key: 'D', params: { clef: 'bass' }, notes: ['D3', 'E3', 'F♯3', 'G3', 'A3', 'B3', 'C♯4', 'D4'] },
];

describe('spot-scale-note: the scale is the engine-checked scale, with only the wrong notes changed', () => {
  for (const sig of ['key', 'accidentals'] as const) {
    it.each(SCALES.map((s) => [s.label, s] as const))(`%s (signature: ${sig})`, (_label, scale) => {
      for (const wrongNotes of [1, 2] as const) {
        const params = parse({ keys: [scale.key], faults: ['wrong-letter', 'missing-sign', 'extra-sign'], signature: sig, wrongNotes, ...scale.params });
        for (let seed = 0; seed < 120; seed += 1) {
          const out = spotScaleNote.generate(params, createRng(seed), 'uk');
          const passage = (out.payload as { passage: Passage }).passage;
          const notes = written(passage);
          const wrong = notes.map((n, i) => (n !== scale.notes[i] ? i : -1)).filter((i) => i >= 0);
          expect(wrong, `${scale.label} seed ${seed}`).toEqual(mistakeIndexes(out).sort((a, b) => a - b));
          expect(wrong.length).toBe(wrongNotes);
          expect(wrong.every((i) => i !== 0 && i !== 7)).toBe(true);
          expect(out.type).toBe(wrongNotes === 2 ? 'find-in-passage' : 'spot-mistake');
          expect(pitch.keyName(passage.key)).toBe(sig === 'key' ? pitch.keyName(typeof scale.key === 'string' ? k(scale.key as Letter, 0, 'major') : scale.key) : 'C major');
        }
      }
    });
  }
});

describe('spot-scale-note: Grades 2 and 3 draws and prompts', () => {
  it('a major key draws no form and no direction; a minor key draws the form; either draws the direction', () => {
    const major = recordingRng([0, 0, 0, 0]);
    spotScaleNote.generate(parse({ keys: [k('B', -1, 'major')], direction: 'either', forms: ['harmonic', 'natural'] }), major.rng, 'uk');
    expect(major.calls.length).toBe(5); // key, direction, fault, note, up or down a step
    expect(major.lists[1]).toEqual(['up', 'down']);
    const minor = recordingRng([0, 0, 0, 0, 0]);
    spotScaleNote.generate(parse({ keys: [k('A', 0, 'minor')], direction: 'either', forms: ['harmonic', 'natural'] }), minor.rng, 'uk');
    expect(minor.lists[1]).toEqual(['harmonic', 'natural']);
    expect(minor.lists[2]).toEqual(['up', 'down']);
    const up = recordingRng([0, 0, 0, 0]);
    spotScaleNote.generate(parse({ keys: [k('A', 0, 'minor')] }), up.rng, 'uk');
    expect(up.lists[1]).toEqual(['harmonic']);
    expect(up.lists.length).toBe(5); // key, form, fault, note, step: no direction draw
  });

  it('wrongNotes 2 makes one more draw of the fault, the note and (wrong-letter) the direction', () => {
    const one = recordingRng([0, 0, 0, 0, 0, 0, 0, 0]);
    spotScaleNote.generate(parse({ keys: ['C'], faults: ['wrong-letter'] }), one.rng, 'uk');
    expect(one.calls.length).toBe(4);
    const two = recordingRng([0, 0, 0, 0, 0, 0, 0, 0]);
    spotScaleNote.generate(parse({ keys: ['C'], faults: ['wrong-letter'], wrongNotes: 2 }), two.rng, 'uk');
    expect(two.calls.length).toBe(7);
    // the second note cannot be the first note's place
    expect(two.lists[5]).toEqual([2, 3, 4, 5, 6]);
  });

  it('prompts name the form with a link, the direction, and the number of wrong notes', () => {
    const one = spotScaleNote.generate(parse({ keys: [k('A', 0, 'minor')], direction: 'down', forms: ['melodic'] }), createRng(1), 'uk');
    expect(one.prompt).toBe('This should be the scale of A [[melodic-minor-scale|melodic minor]], going down. Tap the one wrong note.');
    const two = spotScaleNote.generate(parse({ keys: [k('C', 1, 'minor')], wrongNotes: 2 }), createRng(1), 'uk');
    expect(two.prompt).toBe('This should be the scale of C♯ [[harmonic-minor-scale|harmonic minor]], going up. Tap the two wrong notes.');
    expect(spotScaleNote.generate(parse({ keys: [k('E', -1, 'major')] }), createRng(1), 'uk').prompt).toBe('This should be the scale of E♭ major, going up. Tap the one wrong note.');
    expect((two.payload as { feature: string }).feature).toBe('wrong notes');
  });

  it('faults: a raised note that lost its sign is explained by the form; extra-sign only for the minor forms that can have it', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 400; seed += 1) {
      const out = spotScaleNote.generate(
        parse({ keys: [k('A', 0, 'minor'), k('E', 0, 'minor')], forms: ['natural', 'harmonic', 'melodic'], direction: 'either', faults: ['wrong-letter', 'missing-sign', 'extra-sign'] }),
        createRng(seed),
        'uk',
      );
      const text = (out.payload as { explanation: string }).explanation;
      for (const known of [
        'The harmonic minor raises the 7th note.',
        'The melodic minor raises the 6th and 7th notes going up.',
        'The natural minor uses only the notes of the key signature.',
        'Going down, the melodic minor uses the notes of the key signature.',
        'The harmonic minor raises only the 7th note.',
        'The key signature makes every',
      ]) if (text.includes(known)) seen.add(known);
      expect(text.split(/\s+/).length).toBeLessThanOrEqual(40);
    }
    expect(seen.size).toBe(6);
  });

  it('explanations count a descending scale from its first note, which is note 8', () => {
    const out = spotScaleNote.generate(parse({ keys: [k('E', 0, 'minor')], direction: 'down', faults: ['missing-sign'] }), recordingRng([0, 0, 0, 0]).rng, 'uk');
    // E harmonic minor down: E D# C B A G F# E; the first signed note is D sharp, note 7.
    expect((out.payload as { explanation: string }).explanation).toBe(
      'Going down, note 7 of E [[harmonic-minor-scale|harmonic minor]] should be D♯. This note is D natural. The harmonic minor raises the 7th note.',
    );
  });

  it('accidentals: no key signature, and a signature note that loses its sign is explained without the signature', () => {
    const out = spotScaleNote.generate(parse({ keys: ['D'], signature: 'accidentals', faults: ['missing-sign'] }), recordingRng([0, 0, 0]).rng, 'uk');
    const p = out.payload as { passage: Passage; explanation: string };
    expect(pitch.keySignature(p.passage.key)).toBe(0);
    expect(p.explanation).toBe('Note 3 of D major should be F♯. This note is F natural. D major needs a sharp on every F.');
  });

  it('US text: no UK term outside a link, with every new fault and form', () => {
    for (let seed = 0; seed < 60; seed += 1) {
      const out = spotScaleNote.generate(
        parse({ keys: GRADE_3_MINOR, forms: ['natural', 'harmonic', 'melodic'], direction: 'either', faults: ['wrong-letter', 'missing-sign', 'extra-sign'] }),
        createRng(seed),
        'us',
      );
      expect(collectTexts(out).join(' ')).not.toMatch(/semitone|\btones?\b/);
    }
  });
});
