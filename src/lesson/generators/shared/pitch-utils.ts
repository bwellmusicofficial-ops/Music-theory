import { pitch } from '@/engine/pitch';
import type { Accidental, Clef, Key, Letter, Passage, Pitch, PitchClass, ScaleType, ScoreEvent } from '@/engine/types';
import { C_MAJOR_KEY, T44, dur } from './bars';

export const LETTERS: readonly Letter[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

/** E sharp, B sharp, C flat and F flat are not worth drawing in a first lesson. */
export const AWKWARD = new Set(['E1', 'B1', 'C-1', 'F-1']);

export const majorKey = (letter: Letter): Key => ({ tonic: { letter, accidental: 0 }, mode: 'major' });

export const nat = (letter: Letter, octave: number): Pitch => ({ letter, accidental: 0, octave });

/** The accidental the key signature gives a letter, or 0. */
export function signAccidental(key: Key, letter: Letter): Accidental {
  return pitch.signatureAccidentals(pitch.keySignature(key)).find((pc) => pc.letter === letter)?.accidental ?? 0;
}

const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];

/** "no sharps or flats", "one sharp, F♯", "two sharps, F♯ and C♯", "one flat, B♭". */
export function describeSignature(key: Key): string {
  const signature = pitch.keySignature(key);
  if (signature === 0) return 'no sharps or flats';
  const names = pitch.signatureAccidentals(signature).map(pitch.displayPitchClass);
  const count = Math.abs(signature);
  return `${NUMBER_WORDS[count]} ${signature > 0 ? 'sharp' : 'flat'}${count > 1 ? 's' : ''}, ${joinNames(names)}`;
}

/** The sharps or flats alone: "F♯ and C♯", or "no sharps or flats". */
export function signatureNames(key: Key): string {
  const signature = pitch.keySignature(key);
  if (signature === 0) return 'No sharps or flats';
  return joinNames(pitch.signatureAccidentals(signature).map(pitch.displayPitchClass));
}

export function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** "F♯", or "F natural" for a plain note where the sign matters. */
export function nameWithNatural(pc: PitchClass): string {
  return pc.accidental === 0 ? `${pc.letter} natural` : pitch.displayPitchClass({ letter: pc.letter, accidental: pc.accidental });
}

/** One 4/4 bar holding one semibreve (or chord) of `pitches`. */
export function semibreveBar(pitches: Pitch[], clef: Clef, key: Key = C_MAJOR_KEY): Passage {
  return {
    clef,
    key,
    time: { ...T44 },
    bars: [{ events: [{ kind: 'note', pitches, duration: dur('semibreve') }] }],
  };
}

/** A whole bar of silence, to show a clef and key signature on their own. */
export function silentBar(clef: Clef, key: Key): Passage {
  return { clef, key, time: { ...T44 }, bars: [{ events: [{ kind: 'rest', duration: dur('semibreve') }] }] };
}

/**
 * A semitone above or below a natural note as a keyboard player names it: the next
 * natural when it is a semitone away (E to F), otherwise the same letter with a sharp (up)
 * or flat (down).
 */
export function semitoneStep(p: Pitch, direction: 'up' | 'down'): Pitch {
  const pos = pitch.stavePosition(p, 'treble');
  const neighbour = pitch.pitchAtStavePosition(pos + (direction === 'up' ? 1 : -1), 'treble');
  const gap = direction === 'up' ? pitch.toMidi(neighbour) - pitch.toMidi(p) : pitch.toMidi(p) - pitch.toMidi(neighbour);
  if (gap === 1) return neighbour;
  return { ...p, accidental: direction === 'up' ? 1 : -1 };
}

/** A tone above or below, correctly spelled by the engine. */
export function toneStep(p: Pitch, direction: 'up' | 'down'): Pitch {
  return pitch.transpose(p, { quality: 'major', number: 2 }, direction);
}

/** The name of the key at `midi` as a keyboard shows it: a letter, or a sharp (flat when `flats`). */
export function keyNameAtMidi(midi: number, flats: boolean): string {
  const chroma = ((midi % 12) + 12) % 12;
  const natural = LETTERS.find((l) => pitch.chroma({ letter: l, accidental: 0 }) === chroma);
  if (natural) return natural;
  const lower = LETTERS.find((l) => pitch.chroma({ letter: l, accidental: 0 }) === (chroma + 11) % 12)!;
  const upper = LETTERS.find((l) => pitch.chroma({ letter: l, accidental: 0 }) === (chroma + 1) % 12)!;
  return flats ? pitch.displayPitchClass({ letter: upper, accidental: -1 }) : pitch.displayPitchClass({ letter: lower, accidental: 1 });
}

/** Letter `steps - 1` letters above `letter` (steps 1 = the letter itself). */
export function letterAbove(letter: Letter, steps: number): Letter {
  return LETTERS[(LETTERS.indexOf(letter) + steps - 1) % 7]!;
}

/** Natural pitches C4 to B4. */
export const OCTAVE_FOUR: Pitch[] = LETTERS.map((l) => nat(l, 4));

// --- keys as objects (docs/generators-grades-2-3.md 0.2) ------------------------------------

/** A letter is that major key; a key object is itself. */
export const toKey = (spec: Letter | Key): Key => (typeof spec === 'string' ? majorKey(spec) : spec);

export type MinorFormName = 'natural' | 'harmonic' | 'melodic';

/** The engine's scale type: major for a major key; for a minor key, the form asked for. */
export function scaleType(key: Key, form: MinorFormName): ScaleType {
  if (key.mode === 'major') return 'major';
  return form === 'natural' ? 'natural-minor' : form === 'harmonic' ? 'harmonic-minor' : 'melodic-minor';
}

/** "B♭ major", "F♯ minor"; with a form, "F♯ harmonic minor" (a major key ignores the form). */
export function keyLabel(key: Key, form?: MinorFormName): string {
  if (key.mode === 'major' || form === undefined) return pitch.keyName(key);
  return `${pitch.displayPitchClass(key.tonic)} ${form} minor`;
}

/** The glossary link for a minor form: `[[harmonic-minor-scale|harmonic minor]]`. */
export const formLink = (form: MinorFormName): string => `[[${form}-minor-scale|${form} minor]]`;

/** `keyLabel` with the form as a glossary link: "A [[harmonic-minor-scale|harmonic minor]]". */
export function linkedKeyLabel(key: Key, form?: MinorFormName): string {
  if (key.mode === 'major' || form === undefined) return pitch.keyName(key);
  return `${pitch.displayPitchClass(key.tonic)} ${formLink(form)}`;
}

/** Note n (1 to 8) of the ascending scale of this key in this form. `pitch.degree` is always the harmonic form. */
export function degreeIn(key: Key, form: MinorFormName, n: number): PitchClass {
  const p = pitch.scale(key.tonic, scaleType(key, form), 4)[n - 1]!;
  return { letter: p.letter, accidental: p.accidental };
}

/**
 * The octave that puts the tonic at stave position -2 to 4 in the clef (treble: 4; bass: octave 2
 * for tonics E to B, octave 3 for C and D, sharps and flats included).
 */
export function tonicOctave(key: Key, clef: Clef): number {
  if (clef !== 'bass') return 4;
  return key.tonic.letter === 'C' || key.tonic.letter === 'D' ? 3 : 2;
}

/** The white key at or just below a pitch: F♯4 gives F4, B♭4 gives A4. */
export function whiteBelow(p: Pitch): Pitch {
  if (p.accidental >= 0) return nat(p.letter, p.octave);
  const below = LETTERS[(LETTERS.indexOf(p.letter) + 6) % 7]!;
  return nat(below, p.letter === 'C' ? p.octave - 1 : p.octave);
}

/** The white key at or just above a pitch: F♯5 gives G5, B♭5 gives B5. */
export function whiteAbove(p: Pitch): Pitch {
  if (p.accidental <= 0) return nat(p.letter, p.octave);
  const above = LETTERS[(LETTERS.indexOf(p.letter) + 1) % 7]!;
  return nat(above, p.letter === 'B' ? p.octave + 1 : p.octave);
}

// --- the seven-note melodies of key-facts melody-key and major-or-minor-by-ear melody (2.1.3) ---

/** Scale steps above the tonic (0 the tonic, -1 the 7th note below it, 7 the octave). Original shapes; the owner may replace them. */
export const MELODY_CONTOURS: readonly (readonly number[])[] = [
  [0, 2, 4, 2, 1, -1, 0],
  [4, 3, 2, 0, 1, -1, 0],
  [0, 1, 2, 3, 4, 6, 7],
  [7, 4, 2, 0, 1, -1, 0],
];

/** The pitch `step` scale steps above the tonic (negative: below), from the major or harmonic minor scale. */
export function scaleStepPitch(key: Key, type: ScaleType, baseOctave: number, step: number): Pitch {
  const octave = baseOctave + Math.floor(step / 7);
  return pitch.scale(key.tonic, type, octave)[((step % 7) + 7) % 7]!;
}

/** The seven pitches of a contour in this key: major scale for a major key, harmonic minor for a minor key. */
export function contourPitches(key: Key, contour: readonly number[], clef: Clef): Pitch[] {
  const type = scaleType(key, 'harmonic');
  const base = tonicOctave(key, clef);
  return contour.map((step) => scaleStepPitch(key, type, base, step));
}

/** Two 4/4 bars: four crotchets, then two crotchets and a minim. */
export function melodyPassage(pitches: Pitch[], clef: Clef, key: Key): Passage {
  const note = (p: Pitch, value: 'crotchet' | 'minim'): ScoreEvent => ({ kind: 'note', pitches: [{ ...p }], duration: dur(value) });
  return {
    clef,
    key,
    time: { ...T44 },
    bars: [
      { events: pitches.slice(0, 4).map((p) => note(p, 'crotchet')) },
      { events: [note(pitches[4]!, 'crotchet'), note(pitches[5]!, 'crotchet'), note(pitches[6]!, 'minim')] },
    ],
  };
}
