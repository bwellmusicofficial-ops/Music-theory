import { pitch } from '@/engine/pitch';
import type { Clef, NoteValue, Passage, Pitch, ScoreEvent } from '@/engine/types';
import type { PlaceNotesAnswer, PlaceNotesPayload } from './types';

/** Fixtures for the place-notes tests. Every pitch comes from the engine, never typed from memory. */
export const P = (text: string): Pitch => pitch.parsePitch(text);
export const note = (pitches: Pitch[], value: NoteValue = 'crotchet'): ScoreEvent => ({ kind: 'note', pitches, duration: { value, dots: 0 } });
export const makePassage = (clef: Clef, tonic: string, mode: 'major' | 'minor', bars: ScoreEvent[][]): Passage => ({
  clef,
  key: { tonic: pitch.parsePitchClass(tonic), mode },
  time: { beats: 4, beatUnit: 4 },
  bars: bars.map((events) => ({ events })),
});

const aHarmonic = pitch.scale(pitch.parsePitchClass('A'), 'harmonic-minor', 4);

/** A harmonic minor, two bars of crotchets; blanks: the 3rd note and the 7th note (G sharp, with a why). */
export const scale: PlaceNotesPayload = {
  passage: makePassage('treble', 'A', 'minor', [aHarmonic.slice(0, 4).map((p) => note([p])), aHarmonic.slice(4).map((p) => note([p]))]),
  blanks: [
    { bar: 0, event: 2, role: 'the 3rd note' },
    { bar: 1, event: 2, role: 'the 7th note', why: 'The harmonic minor raises the 7th note.' },
  ],
};

const cSharpMinor = pitch.triadPitches({ root: pitch.parsePitchClass('C#'), quality: 'minor', inversion: 0 }, 4);
/** C sharp minor triad, one semibreve chord; the 5th (top head) is blank. */
export const chord: PlaceNotesPayload = {
  passage: makePassage('treble', 'C#', 'minor', [[note(cSharpMinor, 'semibreve')]]),
  blanks: [{ bar: 0, event: 0, head: 2, role: 'the 5th of the triad' }],
};

/** A 7th above A in A minor: G sharp, and G natural accepted (owner ruling 11). */
export const interval: PlaceNotesPayload = {
  passage: makePassage('treble', 'A', 'minor', [[note([P('A4')], 'minim'), note([P('G#5')], 'minim')]]),
  blanks: [{ bar: 0, event: 1, role: 'a 7th above A', alsoAccept: [P('G5')] }],
};

/** C harmonic minor's 7th: B natural, against a key signature that has B flat. */
export const cMinor: PlaceNotesPayload = {
  passage: makePassage('treble', 'C', 'minor', [[note([P('C5')]), note([P('D5')]), note([P('B4')]), note([P('C5')])]]),
  blanks: [{ bar: 0, event: 2, role: 'the 7th note' }],
};

/** G major, the 4th note F sharp, written in a C-major-style key with accidentals needed. */
export const gMajorScale: PlaceNotesPayload = {
  passage: makePassage('treble', 'G', 'major', [[note([P('G4')]), note([P('A4')]), note([P('B4')]), note([P('F#5')])]]),
  blanks: [{ bar: 0, event: 3, role: 'the 7th note' }],
};

const written = (p: Pitch, sign: PlaceNotesAnswer['notes'][number]['sign'] = null) => ({ pitch: p, sign });
export const answer = (...notes: [Pitch, (PlaceNotesAnswer['notes'][number]['sign'])?][]): PlaceNotesAnswer => ({ notes: notes.map(([p, s]) => written(p, s ?? null)) });
