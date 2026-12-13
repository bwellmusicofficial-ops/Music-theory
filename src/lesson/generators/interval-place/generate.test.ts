import { describe, expect, it } from 'vitest';
import { pitch } from '@/engine/pitch';
import { createRng } from '@/engine/rng';
import { GRADE_3_MAJOR, GRADE_3_MINOR } from '../shared/params';
import { recordingRng, runBattery } from '../shared/test-kit';
import { intervalPlace, paramsSchema } from './index';

const parse = (input: object) => paramsSchema.parse(input);

runBattery({
  generator: intervalPlace as never,
  sets: [
    { name: 'defaults', params: {} },
    { name: 'bass', params: { clef: 'bass' } },
    { name: 'thirds and fifths in wide keys', params: { numbers: [3, 5], keys: ['C', 'G', 'D', 'F', 'A', 'E', 'B'] } },
  ],
});

describe('interval-place spec', () => {
  it('excludes the 8th: the octave cannot be checked on an empty stave', () => {
    expect(paramsSchema.safeParse({ numbers: [8] }).success).toBe(false);
  });

  it('pick key, pick number; the target is the scale degree and no octave is given', () => {
    const { rng, calls } = recordingRng([2, 3]);
    const out = intervalPlace.generate(parse({}), rng, 'uk');
    expect(calls).toEqual(['pick', 'pick']);
    expect(out.prompt).toBe('In D major, put the note that is a 5th above the key note, D, on the [[stave|stave]].');
    expect(out.payload).toEqual({
      mode: 'place',
      clef: 'treble',
      key: { tonic: pitch.parsePitchClass('D'), mode: 'major' },
      target: { letter: 'A', accidental: 0 },
      accidentals: true,
    });
  });

  it('C major needs no accidentals; D major 3rd is F sharp', () => {
    const c = intervalPlace.generate(parse({}), recordingRng([0, 0]).rng, 'us');
    expect(c.prompt).toContain('[[stave|staff]]');
    expect((c.payload as { accidentals: boolean }).accidentals).toBe(false);
    const d = intervalPlace.generate(parse({}), recordingRng([2, 1]).rng, 'uk');
    expect((d.payload as { target: unknown }).target).toEqual({ letter: 'F', accidental: 1 });
  });
});

// --- Grades 2 and 3: key objects and minor keys (docs/generators-grades-2-3.md 6.2) -----------------------------------

const minorKey = (letter: string, accidental = 0) => ({ tonic: { letter, accidental }, mode: 'minor' });
const majorKey = (letter: string, accidental = 0) => ({ tonic: { letter, accidental }, mode: 'major' });

describe('interval-place: key objects and minor keys', () => {
  it('rng calls: key, number, then the form only for a minor key', () => {
    const a = recordingRng([0, 0]);
    intervalPlace.generate(parse({ keys: [majorKey('B', -1)] }), a.rng, 'uk');
    expect(a.calls).toEqual(['pick', 'pick']);
    const b = recordingRng([0, 0, 0]);
    intervalPlace.generate(parse({ keys: [minorKey('A')] }), b.rng, 'uk');
    expect(b.calls).toEqual(['pick', 'pick', 'pick']);
  });

  it('a minor key names the form, and the raised 7th of A minor needs the sign tools', () => {
    // numbers [2..7]: index 5 is the 7th
    const harmonic = intervalPlace.generate(parse({ keys: [minorKey('A')], numbers: [7] }), recordingRng([0, 0, 0]).rng, 'uk');
    expect(harmonic.prompt).toBe('In A [[harmonic-minor-scale|harmonic minor]], put the note that is a 7th above the key note, A, on the [[stave|stave]].');
    expect((harmonic.payload as { target: unknown; accidentals: boolean }).target).toEqual({ letter: 'G', accidental: 1 });
    expect((harmonic.payload as { accidentals: boolean }).accidentals).toBe(true);
    const natural = intervalPlace.generate(parse({ keys: [minorKey('A')], numbers: [7], forms: ['natural'] }), recordingRng([0, 0, 0]).rng, 'uk');
    expect(natural.prompt).toContain('A [[natural-minor-scale|natural minor]]');
    expect((natural.payload as { target: unknown }).target).toEqual({ letter: 'G', accidental: 0 });
    const melodic = intervalPlace.generate(parse({ keys: [minorKey('A')], numbers: [6], forms: ['melodic'] }), recordingRng([0, 0, 0]).rng, 'uk');
    expect((melodic.payload as { target: unknown }).target).toEqual({ letter: 'F', accidental: 1 });
  });

  it('A minor 3rd needs no sign tools; B flat major and the key note are named with their signs', () => {
    const third = intervalPlace.generate(parse({ keys: [minorKey('A')], numbers: [3] }), recordingRng([0, 0, 0]).rng, 'uk');
    expect((third.payload as { accidentals: boolean }).accidentals).toBe(false);
    const flat = intervalPlace.generate(parse({ keys: [majorKey('B', -1)], numbers: [3] }), recordingRng([0, 0]).rng, 'uk');
    expect(flat.prompt).toBe('In B♭ major, put the note that is a 3rd above the key note, B♭, on the [[stave|stave]].');
    expect((flat.payload as { target: unknown }).target).toEqual({ letter: 'D', accidental: 0 });
  });

  it('G minor 6th (harmonic) is E flat and its 7th is F sharp; C sharp minor 7th is B sharp', () => {
    const six = intervalPlace.generate(parse({ keys: [minorKey('G')], numbers: [6] }), recordingRng([0, 0, 0]).rng, 'uk');
    expect((six.payload as { target: unknown }).target).toEqual({ letter: 'E', accidental: -1 });
    const seven = intervalPlace.generate(parse({ keys: [minorKey('G')], numbers: [7] }), recordingRng([0, 0, 0]).rng, 'uk');
    expect((seven.payload as { target: unknown }).target).toEqual({ letter: 'F', accidental: 1 });
    const cs = intervalPlace.generate(parse({ keys: [minorKey('C', 1)], numbers: [7] }), recordingRng([0, 0, 0]).rng, 'uk');
    expect((cs.payload as { target: unknown }).target).toEqual({ letter: 'B', accidental: 1 });
  });

  it('US text says staff', () => {
    const q = intervalPlace.generate(parse({ keys: [minorKey('D')] }), createRng(2), 'us');
    expect(q.prompt).toContain('[[stave|staff]]');
  });
});

runBattery({
  generator: intervalPlace as never,
  minDistinct: 20,
  sets: [
    { name: 'every Grade 3 key, three forms', params: { keys: GRADE_3_MAJOR.concat(GRADE_3_MINOR), forms: ['harmonic', 'natural', 'melodic'] } },
    { name: 'every Grade 3 key, bass', params: { keys: GRADE_3_MAJOR.concat(GRADE_3_MINOR), clef: 'bass' } },
  ],
});
