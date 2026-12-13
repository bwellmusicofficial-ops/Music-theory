import { describe, expect, it } from 'vitest';
import { pitch } from '@/engine/pitch';
import { createRng } from '@/engine/rng';
import { placeNotes } from '@/lesson/questions/place-notes';
import type { PlaceNotesPayload } from '@/lesson/questions/place-notes';
import { pitchesIn, recordingRng, runBattery } from '../shared/test-kit';
import { paramsSchema, scaleComplete } from './index';

const minor = (letter: string, accidental = 0) => ({ tonic: { letter, accidental }, mode: 'minor' });
const major = (letter: string, accidental = 0) => ({ tonic: { letter, accidental }, mode: 'major' });
const ALL_KEYS = [
  ...['C', 'G', 'D', 'F', 'A'],
  major('B', -1), major('E', -1), major('E'), major('A', -1),
  minor('A'), minor('E'), minor('D'), minor('B'), minor('F', 1), minor('C', 1), minor('G'), minor('C'), minor('F'),
];
const MINORS = ALL_KEYS.filter((k) => typeof k !== 'string' && k.mode === 'minor');

runBattery({
  generator: scaleComplete as never,
  minDistinct: 8,
  sets: [
    { name: 'defaults', params: {} },
    { name: 'every key, every form, either direction, six blanks, bass', params: { keys: ALL_KEYS, forms: ['natural', 'harmonic', 'melodic'], direction: 'either', blanks: 6, clef: 'bass' } },
    { name: 'every key, accidentals, treble, down, one blank', params: { keys: ALL_KEYS, forms: ['natural', 'harmonic', 'melodic'], direction: 'down', blanks: 1, signature: 'accidentals' } },
    { name: 'raised, harmonic and melodic', params: { keys: MINORS, forms: ['harmonic', 'melodic'], blanks: 'raised' } },
    { name: 'raised, accidentals, bass', params: { keys: MINORS, forms: ['harmonic', 'melodic'], blanks: 'raised', signature: 'accidentals', clef: 'bass' } },
  ],
});

const parse = (input: object) => paramsSchema.parse(input);
const payloadOf = (q: { payload: unknown }) => q.payload as PlaceNotesPayload;
const scaleNames = (q: { payload: unknown }) =>
  payloadOf(q).passage.bars.flatMap((b) => b.events.map((e) => pitch.displayPitchClass(pitchesIn(e)[0]!))).join(' ');
const scaleNotes = (q: { payload: unknown }) =>
  payloadOf(q).passage.bars.flatMap((b) => b.events.map((e) => pitch.formatPitch(pitchesIn(e)[0]!))).join(' ');
const blankRoles = (q: { payload: unknown }) => payloadOf(q).blanks.map((b) => (b.role as string));
const sixBlanks = { blanks: 6 };

describe('scale-complete spec', () => {
  it('rng calls: key; the form only for a minor key; the direction only for either; the shuffle only for a number of blanks', () => {
    const cases: [object, number[], string[]][] = [
      [{ keys: [major('C')] }, [0], ['pick', 'shuffle']],
      [{ keys: [minor('A')] }, [0, 0], ['pick', 'pick', 'shuffle']],
      [{ keys: [minor('A')], direction: 'either' }, [0, 0, 0], ['pick', 'pick', 'pick', 'shuffle']],
      [{ keys: [major('C')], direction: 'either' }, [0, 1], ['pick', 'pick', 'shuffle']],
      [{ keys: [minor('A')], blanks: 'raised' }, [0, 0], ['pick', 'pick']],
      [{ keys: [major('C')], blanks: 3 }, [0], ['pick', 'shuffle']],
    ];
    for (const [params, picks, expected] of cases) {
      const r = recordingRng(picks);
      scaleComplete.generate(parse(params), r.rng, 'uk');
      expect(r.calls, JSON.stringify(params)).toEqual(expected);
    }
  });

  it('blanks: the first n of a shuffle of 1 to 6, sorted, never the tonics (indexes 0 and 7)', () => {
    // recordingRng's shuffle keeps the order, so blanks: 3 gives indexes 1, 2, 3
    const q = scaleComplete.generate(parse({ keys: ['C'], blanks: 3 }), recordingRng([0]).rng, 'uk');
    expect(payloadOf(q).blanks.map((b) => [b.bar, b.event])).toEqual([[0, 1], [0, 2], [0, 3]]);
    expect(blankRoles(q)).toEqual(['note 2', 'note 3', 'note 4']);
    for (let seed = 0; seed < 100; seed += 1) {
      const real = scaleComplete.generate(parse({ keys: ['C'], blanks: 6 }), createRng(seed), 'uk');
      expect(payloadOf(real).blanks).toHaveLength(6);
      expect(blankRoles(real)).toEqual(['note 2', 'note 3', 'note 4', 'note 5', 'note 6', 'note 7']);
    }
  });

  // Hand-typed scales (the engine-checked values of section 9 and the standard scales).
  const MAJOR: [object | string, string][] = [
    [major('A'), 'A B C♯ D E F♯ G♯ A'],
    [major('B', -1), 'B♭ C D E♭ F G A B♭'],
    [major('E', -1), 'E♭ F G A♭ B♭ C D E♭'],
    [major('E'), 'E F♯ G♯ A B C♯ D♯ E'],
    [major('A', -1), 'A♭ B♭ C D♭ E♭ F G A♭'],
    ['C', 'C D E F G A B C'],
    ['D', 'D E F♯ G A B C♯ D'],
  ];
  const HARMONIC: [object, string][] = [
    [minor('A'), 'A B C D E F G♯ A'],
    [minor('E'), 'E F♯ G A B C D♯ E'],
    [minor('D'), 'D E F G A B♭ C♯ D'],
    [minor('B'), 'B C♯ D E F♯ G A♯ B'],
    [minor('F', 1), 'F♯ G♯ A B C♯ D E♯ F♯'],
    [minor('C', 1), 'C♯ D♯ E F♯ G♯ A B♯ C♯'],
    [minor('G'), 'G A B♭ C D E♭ F♯ G'],
    [minor('C'), 'C D E♭ F G A♭ B C'],
    [minor('F'), 'F G A♭ B♭ C D♭ E F'],
  ];
  const MELODIC_UP: [object, string][] = [
    [minor('A'), 'A B C D E F♯ G♯ A'],
    [minor('E'), 'E F♯ G A B C♯ D♯ E'],
    [minor('D'), 'D E F G A B C♯ D'],
    [minor('B'), 'B C♯ D E F♯ G♯ A♯ B'],
    [minor('F', 1), 'F♯ G♯ A B C♯ D♯ E♯ F♯'],
    [minor('C', 1), 'C♯ D♯ E F♯ G♯ A♯ B♯ C♯'],
    [minor('G'), 'G A B♭ C D E F♯ G'],
    [minor('C'), 'C D E♭ F G A B C'],
    [minor('F'), 'F G A♭ B♭ C D E F'],
  ];
  const NATURAL: [object, string][] = [
    [minor('A'), 'A B C D E F G A'],
    [minor('D'), 'D E F G A B♭ C D'],
    [minor('F', 1), 'F♯ G♯ A B C♯ D E F♯'],
    [minor('G'), 'G A B♭ C D E♭ F G'],
    [minor('F'), 'F G A♭ B♭ C D♭ E♭ F'],
  ];
  const reversed = (names: string) => names.split(' ').reverse().join(' ');

  it('major scales going up and down', () => {
    for (const [key, names] of MAJOR) {
      expect(scaleNames(scaleComplete.generate(parse({ keys: [key], ...sixBlanks }), createRng(1), 'uk')), JSON.stringify(key)).toBe(names);
      expect(scaleNames(scaleComplete.generate(parse({ keys: [key], direction: 'down', ...sixBlanks }), createRng(1), 'uk')), `${JSON.stringify(key)} down`).toBe(reversed(names));
    }
  });

  it('harmonic minor scales, going up and down (the raised 7th stays raised)', () => {
    for (const [key, names] of HARMONIC) {
      expect(scaleNames(scaleComplete.generate(parse({ keys: [key], ...sixBlanks }), createRng(1), 'uk')), JSON.stringify(key)).toBe(names);
      expect(scaleNames(scaleComplete.generate(parse({ keys: [key], direction: 'down', ...sixBlanks }), createRng(1), 'uk')), `${JSON.stringify(key)} down`).toBe(reversed(names));
    }
  });

  it('melodic minor going up has the raised 6th and 7th; going down it is the natural minor', () => {
    for (const [key, names] of MELODIC_UP) {
      expect(scaleNames(scaleComplete.generate(parse({ keys: [key], forms: ['melodic'], ...sixBlanks }), createRng(1), 'uk')), JSON.stringify(key)).toBe(names);
    }
    for (const [key, names] of NATURAL) {
      expect(scaleNames(scaleComplete.generate(parse({ keys: [key], forms: ['melodic'], direction: 'down', ...sixBlanks }), createRng(1), 'uk')), `${JSON.stringify(key)} melodic down`).toBe(reversed(names));
      expect(scaleNames(scaleComplete.generate(parse({ keys: [key], forms: ['natural'], ...sixBlanks }), createRng(1), 'uk')), `${JSON.stringify(key)} natural`).toBe(names);
    }
  });

  it('octaves: treble starts at octave 4; bass key objects use the tonic octave (G minor G2 to G3, C minor C3 to C4)', () => {
    expect(scaleNotes(scaleComplete.generate(parse({ keys: [minor('G')], clef: 'bass', ...sixBlanks }), createRng(1), 'uk'))).toBe('G2 A2 Bb2 C3 D3 Eb3 F#3 G3');
    expect(scaleNotes(scaleComplete.generate(parse({ keys: [minor('C')], clef: 'bass', ...sixBlanks }), createRng(1), 'uk'))).toBe('C3 D3 Eb3 F3 G3 Ab3 B3 C4');
    expect(scaleNotes(scaleComplete.generate(parse({ keys: [major('E')], ...sixBlanks }), createRng(1), 'uk'))).toBe('E4 F#4 G#4 A4 B4 C#5 D#5 E5');
  });

  it('letters keep spot-scale-note\'s octave in the bass (octave 3), unless that would pass three ledger lines', () => {
    expect(scaleNotes(scaleComplete.generate(parse({ keys: ['D'], clef: 'bass', ...sixBlanks }), createRng(1), 'uk'))).toBe('D3 E3 F#3 G3 A3 B3 C#4 D4');
    expect(scaleNotes(scaleComplete.generate(parse({ keys: ['G'], clef: 'bass', ...sixBlanks }), createRng(1), 'uk'))).toBe('G3 A3 B3 C4 D4 E4 F#4 G4');
    // B major from B3 would reach B4 at position 16: it uses B2 instead
    expect(scaleNotes(scaleComplete.generate(parse({ keys: ['B'], clef: 'bass', ...sixBlanks }), createRng(1), 'uk'))).toBe('B2 C#3 D#3 E3 F#3 G#3 A#3 B3');
  });

  it('going down, note numbers count from the tonic: the first note is note 8', () => {
    const q = scaleComplete.generate(parse({ keys: ['C'], direction: 'down', ...sixBlanks }), createRng(1), 'uk');
    expect(blankRoles(q)).toEqual(['note 7', 'note 6', 'note 5', 'note 4', 'note 3', 'note 2']);
    expect(q.prompt).toBe('Complete the scale of C major, going down.');
  });

  it('raised: the 7th of the harmonic minor, the 6th and 7th of the melodic going up', () => {
    const h = scaleComplete.generate(parse({ keys: [minor('A')], blanks: 'raised' }), createRng(1), 'uk');
    expect(blankRoles(h)).toEqual(['note 7']);
    expect(payloadOf(h).blanks[0]!.why).toBe('The harmonic minor raises the 7th note.');
    expect(h.prompt).toBe('Complete the scale of A [[harmonic-minor-scale|harmonic minor]], going up.');
    const m = scaleComplete.generate(parse({ keys: [minor('G')], forms: ['melodic'], blanks: 'raised' }), createRng(1), 'uk');
    expect(blankRoles(m)).toEqual(['note 6', 'note 7']);
    expect(payloadOf(m).blanks.map((b) => b.why)).toEqual(Array(2).fill('The melodic minor raises the 6th and 7th going up.'));
    // C minor, melodic: A and B are raised against A flat and B flat in the signature
    const c = scaleComplete.generate(parse({ keys: [minor('C')], forms: ['melodic'], blanks: 'raised' }), createRng(1), 'uk');
    expect(blankRoles(c)).toEqual(['note 6', 'note 7']);
  });

  it('raised: the same blank is the same in A minor with accidentals (the question 2.14 example: 7th note, G sharp)', () => {
    const q = scaleComplete.generate(parse({ keys: [minor('A')], blanks: 'raised', signature: 'accidentals' }), createRng(1), 'uk');
    const p = payloadOf(q);
    expect(pitch.keySignature(p.passage.key)).toBe(0);
    expect(pitch.formatPitch(pitchesIn(p.passage.bars[1]!.events[2])[0]!)).toBe('G#5');
    expect(placeNotes.mark(p, { notes: [{ pitch: pitch.parsePitch('G#5'), sign: 1 }] }).correct).toBe(true);
    expect(placeNotes.mark(p, { notes: [{ pitch: pitch.parsePitch('G5'), sign: null }] }).correct).toBe(false);
  });

  it('whys with accidentals name the key signature for a note that has one; a key signature draws none', () => {
    const acc = scaleComplete.generate(parse({ keys: ['D'], blanks: 6, signature: 'accidentals' }), createRng(1), 'uk');
    const whys = payloadOf(acc).blanks.map((b) => b.why ?? null);
    // D E F# G A B C# D: notes 3 (F#) and 7 (C#) need signs
    expect(whys).toEqual([null, 'D major has two sharps, F♯ and C♯.', null, null, null, 'D major has two sharps, F♯ and C♯.']);
    const key = scaleComplete.generate(parse({ keys: ['D'], blanks: 6 }), createRng(1), 'uk');
    expect(payloadOf(key).blanks.map((b) => b.why)).toEqual(Array(6).fill(undefined));
  });

  it('key signature or C major with accidentals, and C major without sign tools', () => {
    expect(pitch.keySignature(payloadOf(scaleComplete.generate(parse({ keys: [major('E', -1)] }), createRng(1), 'uk')).passage.key)).toBe(-3);
    expect(pitch.keySignature(payloadOf(scaleComplete.generate(parse({ keys: [major('E', -1)], signature: 'accidentals' }), createRng(1), 'uk')).passage.key)).toBe(0);
    expect(payloadOf(scaleComplete.generate(parse({ keys: ['C'] }), createRng(1), 'uk')).accidentals).toBe(false);
    expect(payloadOf(scaleComplete.generate(parse({ keys: ['G'] }), createRng(1), 'uk')).accidentals).toBe(true);
  });

  it('the scale is two 4/4 bars of crotchets, with no time-signature tricks', () => {
    const p = payloadOf(scaleComplete.generate(parse({}), createRng(1), 'uk'));
    expect(p.passage.time).toEqual({ beats: 4, beatUnit: 4 });
    expect(p.passage.bars.map((b) => b.events.length)).toEqual([4, 4]);
    expect(p.hideTime).toBeUndefined();
  });

  it('validation: raised needs minor keys, harmonic or melodic, going up; blanks 1 to 6', () => {
    expect(paramsSchema.safeParse({ keys: ['A'], blanks: 'raised' }).success).toBe(false);
    expect(paramsSchema.safeParse({ keys: [minor('A')], blanks: 'raised', forms: ['natural'] }).success).toBe(false);
    expect(paramsSchema.safeParse({ keys: [minor('A')], blanks: 'raised', direction: 'down' }).success).toBe(false);
    expect(paramsSchema.safeParse({ keys: [minor('A')], blanks: 'raised', direction: 'either' }).success).toBe(false);
    expect(paramsSchema.safeParse({ keys: [minor('A')], blanks: 'raised', forms: ['melodic', 'harmonic'] }).success).toBe(true);
    expect(paramsSchema.safeParse({ blanks: 0 }).success).toBe(false);
    expect(paramsSchema.safeParse({ blanks: 7 }).success).toBe(false);
    expect(paramsSchema.safeParse({ keys: [major('B')] }).success).toBe(false);
  });

  it('every blank is marked right for the model answer, in every key, form and direction', () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const q = scaleComplete.generate(parse({ keys: ALL_KEYS, forms: ['natural', 'harmonic', 'melodic'], direction: 'either', blanks: 4 }), createRng(seed), 'uk');
      const p = payloadOf(q);
      const model = p.blanks.map((b) => pitchesIn(p.passage.bars[b.bar]!.events[b.event])[0]!);
      expect(placeNotes.mark(p, { notes: model.map((m) => ({ pitch: m, sign: null })) }).correct).toBe(true);
    }
  });
});
