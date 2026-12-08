import { pitch } from '@/engine/pitch';
import type { Clef, Duration, NoteValue, Passage, Pitch, ScoreEvent } from '@/engine/types';
import { readPlacedPitches, type PlaceBlank, type PlacedNote, type StaveMark } from '@/components/stave';

/** Place-notes examples for the harness. Every pitch comes from the engine (scale, triadPitches), never typed. */
export interface PlaceNotesExample {
  id: string;
  title: string;
  passage: Passage;
  blanks: PlaceBlank[];
  /** Written at the start; null entries are empty. Positions come from the model pitches. */
  start?: 'empty' | 'filled' | 'mixed';
  accidentals?: boolean;
  speech?: 'names' | 'positions';
  marks?: Record<string, StaveMark>;
  /** Wrong notes for the marked example: blank index to a position shift. */
  wrong?: Record<number, number>;
  source?: Passage;
  hideTime?: boolean;
}

const dur = (value: NoteValue): Duration => ({ value, dots: 0 });
const note = (pitches: Pitch[], value: NoteValue): ScoreEvent => ({ kind: 'note', pitches, duration: dur(value) });
const make = (clef: Clef, tonic: string, mode: 'major' | 'minor', bars: ScoreEvent[][]): Passage => ({
  clef,
  key: { tonic: pitch.parsePitchClass(tonic), mode },
  time: { beats: 4, beatUnit: 4 },
  bars: bars.map((events) => ({ events })),
});

const aHarmonic = pitch.scale(pitch.parsePitchClass('A'), 'harmonic-minor', 4);
const cSharpMinor = pitch.triadPitches({ root: pitch.parsePitchClass('C#'), quality: 'minor', inversion: 0 }, 4);
const gMajor = pitch.scale(pitch.parsePitchClass('G'), 'major', 4);

const scalePassage = make('treble', 'A', 'minor', [aHarmonic.slice(0, 4).map((p) => note([p], 'crotchet')), aHarmonic.slice(4).map((p) => note([p], 'crotchet'))]);
const bassMelody = [gMajor[0], gMajor[2], gMajor[4], gMajor[2]].map((p) => pitch.transpose(p, { quality: 'perfect', number: 8 }, 'down'));
const trebleMelody = [gMajor[0], gMajor[2], gMajor[4], gMajor[2]];

export const PLACE_NOTES_EXAMPLES: PlaceNotesExample[] = [
  {
    id: 'scale-empty',
    title: 'Complete A harmonic minor: two blanks, empty',
    passage: scalePassage,
    blanks: [{ bar: 0, event: 2 }, { bar: 1, event: 2 }],
    accidentals: true,
  },
  {
    id: 'scale-filled',
    title: 'The same, both blanks written (the 7th with a sharp)',
    passage: scalePassage,
    blanks: [{ bar: 0, event: 2 }, { bar: 1, event: 2 }],
    accidentals: true,
    start: 'filled',
  },
  {
    id: 'scale-many',
    title: 'Six blanks in a one-octave scale (one bar to a line at 390 px)',
    passage: scalePassage,
    blanks: [1, 2, 3, 4, 5, 6].map((k) => ({ bar: k < 4 ? 0 : 1, event: k % 4 })),
    accidentals: true,
  },
  {
    id: 'chord-empty',
    title: 'Add the 5th of the C sharp minor triad: a chord head, empty',
    passage: make('treble', 'C#', 'minor', [[note(cSharpMinor, 'semibreve')]]),
    blanks: [{ bar: 0, event: 0, head: 2 }],
    accidentals: true,
  },
  {
    id: 'chord-filled',
    title: 'The same, written',
    passage: make('treble', 'C#', 'minor', [[note(cSharpMinor, 'semibreve')]]),
    blanks: [{ bar: 0, event: 0, head: 2 }],
    accidentals: true,
    start: 'filled',
  },
  {
    id: 'marked',
    title: 'After checking: one blank right, one wrong (badges differ in shape)',
    passage: scalePassage,
    blanks: [{ bar: 0, event: 2 }, { bar: 1, event: 2 }],
    accidentals: true,
    start: 'filled',
    wrong: { 1: 1 },
    marks: { '0:2': 'correct', '1:2': 'wrong' },
  },
  {
    id: 'octave',
    title: 'Write the melody in the bass clef (positions speech), source above',
    passage: make('bass', 'G', 'major', [bassMelody.map((p) => note([p], 'crotchet'))]),
    blanks: [0, 1, 2, 3].map((e) => ({ bar: 0, event: e })),
    accidentals: false,
    speech: 'positions',
    source: make('treble', 'G', 'major', [trebleMelody.map((p) => note([p], 'crotchet'))]),
  },
];

/**
 * Values for a start state: the model notes written at their own positions, with a sign only where the reading rule
 * (key signature, earlier signs in the bar) would not give the model's accidental without one.
 */
export function startValues(ex: PlaceNotesExample): (PlacedNote | null)[] {
  const values: (PlacedNote | null)[] = ex.blanks.map(() => null);
  if (ex.start === undefined || ex.start === 'empty') return values;
  ex.blanks.forEach((b, i) => {
    const ev = ex.passage.bars[b.bar].events[b.event];
    if (ev.kind !== 'note') return;
    const model = ev.pitches[b.head ?? 0];
    const shift = ex.wrong?.[i] ?? 0;
    const position = pitch.stavePosition(model, ex.passage.clef) + shift;
    const bare: PlacedNote = { position, sign: null };
    values[i] = bare;
    const read = readPlacedPitches(ex.passage, ex.blanks, values)[i];
    const target = shift === 0 ? model.accidental : (read?.accidental ?? 0);
    values[i] = read && read.accidental !== target ? { position, sign: target as PlacedNote['sign'] } : bare;
  });
  return values;
}
