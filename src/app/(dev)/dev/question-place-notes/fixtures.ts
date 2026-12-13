import { pitch } from '@/engine/pitch';
import type { Clef, Duration, NoteValue, Passage, Pitch, ScoreEvent } from '@/engine/types';

/** Authored place-notes questions for the dev harness. Every pitch comes from the engine (scale, triadPitches, transpose). */
export interface PlaceNotesItem {
  id: string;
  type: 'place-notes';
  prompt: string;
  payload: unknown;
}

const dur = (value: NoteValue): Duration => ({ value, dots: 0 });
const note = (pitches: Pitch[], value: NoteValue = 'crotchet'): ScoreEvent => ({ kind: 'note', pitches, duration: dur(value) });
const make = (clef: Clef, tonic: string, mode: 'major' | 'minor', bars: ScoreEvent[][]): Passage => ({
  clef,
  key: { tonic: pitch.parsePitchClass(tonic), mode },
  time: { beats: 4, beatUnit: 4 },
  bars: bars.map((events) => ({ events })),
});

const aHarmonic = pitch.scale(pitch.parsePitchClass('A'), 'harmonic-minor', 4);
const fMajor = pitch.scale(pitch.parsePitchClass('F'), 'major', 4);
const cSharpMinor = pitch.triadPitches({ root: pitch.parsePitchClass('C#'), quality: 'minor', inversion: 0 }, 4);
const gMajorTriad = pitch.triadPitches({ root: pitch.parsePitchClass('G'), quality: 'major', inversion: 0 }, 4);
const gMajor = pitch.scale(pitch.parsePitchClass('G'), 'major', 4);
const cMajor = pitch.scale(pitch.parsePitchClass('C'), 'major', 4);
const down = (p: Pitch) => pitch.transpose(p, { quality: 'perfect', number: 8 }, 'down');

const gMelody = [gMajor[0]!, gMajor[2]!, gMajor[4]!, gMajor[2]!];
const cMelody = [cMajor[0]!, cMajor[2]!, cMajor[4]!, cMajor[2]!];

export const ITEMS: PlaceNotesItem[] = [
  {
    id: 'pn-scale',
    type: 'place-notes',
    prompt: 'Write the missing notes of the **A harmonic minor** [[scale|scale]].',
    payload: {
      passage: make('treble', 'A', 'minor', [aHarmonic.slice(0, 4).map((p) => note([p])), aHarmonic.slice(4).map((p) => note([p]))]),
      blanks: [
        { bar: 0, event: 2, role: 'the 3rd note' },
        { bar: 1, event: 2, role: 'the 7th note', why: 'The harmonic minor raises the 7th note.' },
      ],
    },
  },
  {
    id: 'pn-scale-semibreves',
    type: 'place-notes',
    prompt: 'Write the 4th and 7th notes of the **F major** scale.',
    payload: {
      passage: make('treble', 'F', 'major', fMajor.map((p) => [note([p], 'semibreve')])),
      blanks: [
        { bar: 3, event: 0, role: 'the 4th note' },
        { bar: 6, event: 0, role: 'the 7th note' },
      ],
      hideTime: true,
    },
  },
  {
    id: 'pn-triad',
    type: 'place-notes',
    prompt: 'Add the missing note to complete the **C sharp minor** tonic triad.',
    payload: {
      passage: make('treble', 'C#', 'minor', [[note(cSharpMinor, 'semibreve')]]),
      blanks: [{ bar: 0, event: 0, head: 2, role: 'the 5th of the triad' }],
    },
  },
  {
    id: 'pn-triad-two-blanks',
    type: 'place-notes',
    prompt: 'Add the missing notes to complete the **G major** tonic triad.',
    payload: {
      passage: make('treble', 'G', 'major', [[note(gMajorTriad, 'semibreve')]]),
      blanks: [
        { bar: 0, event: 0, head: 1, role: 'the 3rd of the triad' },
        { bar: 0, event: 0, head: 2, role: 'the 5th of the triad' },
      ],
    },
  },
  {
    id: 'pn-interval',
    type: 'place-notes',
    prompt: 'Write a **7th** above the tonic of A minor. Either form of the 7th is right.',
    payload: {
      passage: make('treble', 'A', 'minor', [[note([aHarmonic[0]!], 'minim'), note([aHarmonic[6]!], 'minim')]]),
      blanks: [{ bar: 0, event: 1, role: 'a 7th above A', alsoAccept: [pitch.parsePitch('G5')] }],
    },
  },
  {
    id: 'pn-other-clef',
    type: 'place-notes',
    prompt: 'Write the same notes in the **bass clef**.',
    payload: {
      passage: make('bass', 'C', 'major', [cMelody.map((p) => note([p]))]),
      blanks: [0, 1, 2, 3].map((event) => ({ bar: 0, event, role: `note ${event + 1} of the tune` })),
      source: { passage: make('treble', 'C', 'major', [cMelody.map((p) => note([p]))]) },
      accidentals: false,
      speech: 'positions',
    },
  },
  {
    id: 'pn-octave',
    type: 'place-notes',
    prompt: 'Write the tune an **octave lower** in the bass clef.',
    payload: {
      passage: make('bass', 'G', 'major', [gMelody.map((p) => note([down(p)]))]),
      blanks: [0, 1, 2, 3].map((event) => ({ bar: 0, event, role: `note ${event + 1} of the tune` })),
      source: { passage: make('treble', 'G', 'major', [gMelody.map((p) => note([p]))]) },
      accidentals: false,
      speech: 'positions',
    },
  },
];
