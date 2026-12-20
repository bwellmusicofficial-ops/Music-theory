/**
 * Spot the Error: the decks (Grade 1, 2, 3) as data. Which keys, time signatures and kinds of mistake each deck
 * draws on. Nothing here decides whether music is right: the engine does (see `detect.ts`).
 *
 * Owner rulings used (docs/grades-2-3-plan.md, 7 Dec 2026): natural minor is taught (8); 4/8 never appears (14);
 * compound times are Grade 3; the raised 7th of harmonic minor is Grade 2 and 3 (no minor keys at Grade 1).
 */
import { pitch } from '@/engine/pitch';
import type { Key, Letter, TimeSignature } from '@/engine/types';

export type DeckId = 'grade-1' | 'grade-2' | 'grade-3';
export type ErrorKind = 'beats' | 'beaming' | 'rests' | 'scale-note' | 'raised-seventh' | 'key-signature' | 'triad-note';
export type MinorForm = 'natural' | 'harmonic' | 'melodic';

export const ERROR_KINDS: readonly ErrorKind[] = ['beats', 'beaming', 'rests', 'scale-note', 'raised-seventh', 'key-signature', 'triad-note'];

/** What each kind is called on the results screen, as something to practise. */
export const KIND_LABELS: Record<ErrorKind, string> = {
  beats: 'Counting the beats in a bar',
  beaming: 'Beaming notes',
  rests: 'Grouping rests',
  'scale-note': 'Notes of a scale',
  'raised-seventh': 'The raised 7th of harmonic minor',
  'key-signature': 'Key signatures',
  'triad-note': 'Notes of a tonic triad',
};

export interface Deck {
  id: DeckId;
  label: string;
  /** One line under the label on the start screen. */
  hint: string;
  times: readonly TimeSignature[];
  keys: readonly Key[];
  forms: readonly MinorForm[];
  /** Weights of the kinds of mistake (0 or absent: never). */
  kinds: Partial<Record<ErrorKind, number>>;
  /** Largest number of sharps or flats a wrong key signature may show. */
  maxSignature: number;
}

const t = (beats: number, beatUnit: TimeSignature['beatUnit']): TimeSignature => ({ beats, beatUnit });
const major = (letter: Letter, accidental: -1 | 0 | 1 = 0): Key => ({ tonic: { letter, accidental }, mode: 'major' });
const minor = (letter: Letter, accidental: -1 | 0 | 1 = 0): Key => ({ tonic: { letter, accidental }, mode: 'minor' });

const G1_KEYS = [major('C'), major('G'), major('D'), major('F')];
const G2_KEYS = [...G1_KEYS, major('A'), major('B', -1), major('E', -1), minor('A'), minor('E'), minor('D')];
const G3_KEYS = [...G2_KEYS, major('E'), major('A', -1), minor('B'), minor('F', 1), minor('C', 1), minor('G'), minor('C'), minor('F')];

const G1_TIMES = [t(2, 4), t(3, 4), t(4, 4)];
const G2_TIMES = [...G1_TIMES, t(2, 2), t(3, 2), t(4, 2), t(3, 8)];
const COMPOUND = [t(6, 8), t(9, 8), t(12, 8)];

export const DECKS: readonly Deck[] = [
  {
    id: 'grade-1',
    label: 'Grade 1',
    hint: '2/4, 3/4, 4/4. C, G, D and F major',
    times: G1_TIMES,
    keys: G1_KEYS,
    forms: [],
    kinds: { beats: 3, beaming: 2, rests: 2, 'scale-note': 2, 'key-signature': 2, 'triad-note': 2 },
    maxSignature: 2,
  },
  {
    id: 'grade-2',
    label: 'Grade 2',
    hint: 'Adds 2/2, 3/2, 4/2, 3/8, A, B♭, E♭ major and A, E, D minor',
    times: G2_TIMES,
    keys: G2_KEYS,
    forms: ['harmonic', 'natural'],
    kinds: { beats: 2, beaming: 2, rests: 2, 'scale-note': 2, 'raised-seventh': 2, 'key-signature': 2, 'triad-note': 2 },
    maxSignature: 3,
  },
  {
    id: 'grade-3',
    label: 'Grade 3',
    hint: 'Adds 6/8, 9/8, 12/8 and keys up to four sharps or flats',
    times: [...G2_TIMES, ...COMPOUND, ...COMPOUND],
    keys: G3_KEYS,
    forms: ['harmonic', 'natural', 'melodic'],
    kinds: { beats: 2, beaming: 2, rests: 2, 'scale-note': 2, 'raised-seventh': 2, 'key-signature': 2, 'triad-note': 2 },
    maxSignature: 4,
  },
];

export const DEFAULT_DECK: DeckId = 'grade-1';

export function deckOf(id: string): Deck {
  return DECKS.find((d) => d.id === id) ?? (DECKS[0] as Deck);
}

export const timeKey = (time: TimeSignature): string => `${time.beats}/${time.beatUnit}`;

/** "C, G, D and F major" style names of a deck's keys come from the engine. */
export const keyNames = (keys: readonly Key[]): string[] => keys.map((k) => pitch.keyName(k));
