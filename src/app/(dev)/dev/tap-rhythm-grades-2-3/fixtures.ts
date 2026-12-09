import { pitch } from '@/engine/pitch';
import type { Bar, Duration, NoteValue, ScoreEvent } from '@/engine/types';
import type { Item } from '../question-types-2-questions/questions-harness';

/** Grade 2 and 3 platform examples (task B5): tapped triplets, tapped compound time, and a note three ledger lines out. */
const B4 = pitch.parsePitch('B4');
const note = (value: NoteValue, dots: 0 | 1 = 0, tuplet?: Duration['tuplet']): ScoreEvent => ({
  kind: 'note',
  pitches: [B4],
  duration: { value, dots, ...(tuplet ? { tuplet } : {}) } as Duration,
});
const triplet = (value: NoteValue = 'quaver'): ScoreEvent => note(value, 0, { actual: 3, normal: 2 });
const bar = (...events: ScoreEvent[]): Bar => ({ events });

export const ITEMS: Item[] = [
  {
    id: 'tap-triplets',
    type: 'tap-rhythm',
    prompt: 'Tap this rhythm. Three quavers fit into one crotchet beat.',
    payload: {
      time: { beats: 2, beatUnit: 4 },
      bars: [bar(note('crotchet'), triplet(), triplet(), triplet()), bar(triplet(), triplet(), triplet(), note('crotchet'))],
      bpm: 72,
      countInBars: 1,
      showNotation: true,
      listenFirst: false,
      toleranceMs: 150,
    },
  },
  {
    id: 'tap-six-eight',
    type: 'tap-rhythm',
    prompt: 'Tap this rhythm. There are two dotted crotchet beats in each bar.',
    payload: {
      time: { beats: 6, beatUnit: 8 },
      bars: [bar(note('crotchet'), note('quaver'), note('crotchet', 1)), bar(note('quaver'), note('quaver'), note('quaver'), note('crotchet', 1))],
      bpm: 60,
      countInBars: 1,
      showNotation: true,
      listenFirst: false,
      toleranceMs: 150,
    },
  },
  {
    id: 'name-third-ledger-above',
    type: 'note-on-stave',
    prompt: 'Name this note.',
    payload: { mode: 'identify', clef: 'treble', key: { tonic: pitch.parsePitchClass('C'), mode: 'major' }, pitch: pitch.parsePitch('E6'), accidentals: false },
  },
  {
    id: 'name-third-ledger-below',
    type: 'note-on-stave',
    prompt: 'Name this note.',
    payload: { mode: 'identify', clef: 'bass', key: { tonic: pitch.parsePitchClass('C'), mode: 'major' }, pitch: pitch.parsePitch('A1'), accidentals: false },
  },
];

