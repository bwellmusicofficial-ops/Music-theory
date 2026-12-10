import type { Accidental, Passage, Pitch } from '@/engine/types';
import type { RichText } from '../shared';

/** docs/question-payloads.md 2.14 */
export interface PlaceNotesPayload {
  /** The stave the learner writes on, with the model answer filled in. Every note is shown and fixed except the blanks. */
  passage: Passage;
  /** The places the learner fills: 1 to 12, ordered by bar, event, head (left to right, low to high). */
  blanks: PlaceNotesBlank[];
  /** Music to copy, drawn above `passage`, read only. Omit for none. */
  source?: { passage: Passage; hideTime?: boolean };
  /** Offer flat, natural and sharp. Default true. */
  accidentals?: boolean;
  /** Draw `passage` without its time signature (scales in semibreves). Default false. */
  hideTime?: boolean;
  /**
   * How the stave speaks pitches: 'names' ("G sharp 5") or 'positions' ("space above the stave, with a sharp").
   * Default 'names'. Use 'positions' when reading the stave is the skill.
   */
  speech?: 'names' | 'positions';
}

export interface PlaceNotesBlank {
  bar: number;
  event: number;
  /** Omit: the whole note is blank. A number: only this head of the chord is blank (an index into the event's `pitches`). */
  head?: number;
  /** Other pitches marked right here as well as the model answer in `passage` (owner rulings 10 and 11). */
  alsoAccept?: Pitch[];
  /** What goes here, a noun phrase for the reason: "the 7th note", "the 5th of the triad". */
  role: RichText;
  /** One sentence added to the reason when this blank is wrong. */
  why?: RichText;
}

export interface PlaceNotesAnswer {
  /** One per blank, in payload order. */
  notes: {
    /** The pitch as written: its letter and octave from the stave position, its accidental by the stave's reading rule. */
    pitch: Pitch;
    /** The sign drawn beside it: -1 flat, 0 natural, 1 sharp, or null for none. */
    sign: Accidental | null;
  }[];
}

/** Most blanks one question holds. */
export const MAX_BLANKS = 12;
/** The stave positions a note may take (three ledger lines each way, owner ruling 19). */
export const LOWEST_POSITION = -6;
export const HIGHEST_POSITION = 14;
