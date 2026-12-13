/**
 * Helpers for the generators that return `place-notes` (docs/question-payloads.md 2.14,
 * docs/generators-grades-2-3.md sections 5.3, 5.5 and 6.4 to 6.6). Task C4.
 */
import { pitch } from '@/engine/pitch';
import type { Accidental, Clef, Key, Passage, Pitch, PitchClass, ScoreEvent, TimeSignature } from '@/engine/types';
import type { PlaceNotesBlank } from '@/lesson/questions/place-notes';
import { C_MAJOR_KEY, T44, dur } from './bars';
import { describeSignature, signAccidental } from './pitch-utils';
import { ordinal } from './terms';

export const signWord = (accidental: Accidental): 'sharp' | 'flat' | 'natural' => (accidental === 1 ? 'sharp' : accidental === -1 ? 'flat' : 'natural');

/** The gap between two pitches as a count of semitones. */
export const semitonesBetween = (a: Pitch, b: Pitch): number => Math.abs(pitch.toMidi(b) - pitch.toMidi(a));

/** `[[major-interval|major]]`, `[[minor-interval|minor]]`, `[[perfect-interval|perfect]]` (capital when `cap`). */
export function qualityLink(quality: string, cap = false): string {
  const id = quality === 'major' ? 'major-interval' : quality === 'minor' ? 'minor-interval' : 'perfect-interval';
  const shown = cap ? quality.charAt(0).toUpperCase() + quality.slice(1) : quality;
  return `[[${id}|${shown}]]`;
}

/** "an 8th", "a 3rd", "a 6th" (an 8th, 11th and 18th take "an"). */
export const withArticle = (n: number): string => `${n === 8 || n === 11 || n === 18 ? 'an' : 'a'} ${ordinal(n)}`;

/**
 * Whether the learner is given the sharp, flat and natural tools. Decided by the key alone, never by the
 * blanks, so the tools never hint at the answer: only C major (no signature, no raised notes) goes without.
 */
export const needsAccidentals = (key: Key): boolean => key.mode === 'minor' || pitch.keySignature(key) !== 0;

/**
 * One sentence (at most 12 words) for a blank whose written sign matters. A note that is not the key
 * signature's own gets the sign it needs: "The key signature does not give G♯: write a sharp." with the
 * signature drawn, "G minor has no F♯ in its signature: write a sharp." when C major is drawn and the signs are
 * written beside the notes. A note that is the signature's own, with C major drawn, gets the signature in words:
 * "D minor has one flat, B♭." Otherwise `undefined`.
 */
export function signatureWhy(model: Pitch, key: Key, signature: 'key' | 'accidentals'): string | undefined {
  const given = signAccidental(key, model.letter);
  if (model.accidental === given) return signature === 'accidentals' && model.accidental !== 0 ? `${pitch.keyName(key)} has ${describeSignature(key)}.` : undefined;
  if (signature === 'key') return `The key signature does not give ${pitch.displayPitchClass(model)}: write a ${signWord(model.accidental)}.`;
  const has = model.accidental === 0 ? pitch.displayPitchClass({ letter: model.letter, accidental: given }) : `no ${pitch.displayPitchClass(model)}`;
  return `${pitch.keyName(key)} has ${has} in its signature: write a ${signWord(model.accidental)}.`;
}

/** A passage of one bar: the key drawn is the key itself, or C major when the signs are written beside the notes. */
export function drawnKey(key: Key, signature: 'key' | 'accidentals'): Key {
  return signature === 'key' ? key : C_MAJOR_KEY;
}

const crotchetOf = (p: Pitch): ScoreEvent => ({ kind: 'note', pitches: [{ ...p }], duration: dur('crotchet') });

/** One bar of 1 to 4 crotchet-based notes: 1 a semibreve in 4/4, 2 two minims, 3 three crotchets in 3/4, 4 four crotchets in 4/4. */
export function shortBar(pitches: Pitch[], clef: Clef, key: Key): Passage {
  const count = pitches.length;
  const time: TimeSignature = count === 3 ? { beats: 3, beatUnit: 4 } : { ...T44 };
  const value = count === 1 ? 'semibreve' : count === 2 ? 'minim' : 'crotchet';
  const events: ScoreEvent[] = pitches.map((p) => ({ kind: 'note', pitches: [{ ...p }], duration: dur(value) }));
  return { clef, key, time, bars: [{ events }] };
}

/** Two 4/4 bars of eight crotchets (a one-octave scale). */
export function scalePassage(pitches: Pitch[], clef: Clef, key: Key): Passage {
  return {
    clef,
    key,
    time: { ...T44 },
    bars: [{ events: pitches.slice(0, 4).map(crotchetOf) }, { events: pitches.slice(4).map(crotchetOf) }],
  };
}

/** `{ bar, event }` of the n-th (0-based) note of a scale laid out as `scalePassage` does. */
export const scaleSpot = (index: number): Pick<PlaceNotesBlank, 'bar' | 'event'> => ({ bar: Math.floor(index / 4), event: index % 4 });

export const pitchClassOf = (p: Pitch): PitchClass => ({ letter: p.letter, accidental: p.accidental });
