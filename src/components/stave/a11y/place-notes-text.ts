/** Words for the place-notes edit mode: announcements and the passage description (docs/question-payloads.md 2.14). */
import type { Passage, Pitch, Terminology } from '@/engine/types';
import { signsForBar } from '../edit/accidentals';
import { readPlacedPitches } from '../edit/place-notes';
import type { Engines, PlaceBlank, PlacedNote, StaveMark } from '../types';
import { capital, describePassageSegments, markSuffix, pitchText, type DescribeOptions } from './describe';
import type { TextSegment } from './expression-text';
import { strings } from './strings';

export const PLACE_NOTES_LABELS = {
  toolbar: 'Note tools',
  previous: 'Previous blank',
  next: 'Next blank',
  up: 'Move up',
  down: 'Move down',
  flat: 'Flat',
  natural: 'Natural',
  sharp: 'Sharp',
  clear: 'Clear',
} as const;

export const PLACE_NOTES_MESSAGES = {
  first: 'First blank.',
  last: 'Last blank.',
  cleared: 'Cleared.',
  writeFirst: 'Write the note first.',
  noBlanks: 'There is nothing to fill in.',
} as const;

export const PLACE_NOTES_HELP =
  'Left and Right arrows move between the blanks. Up and Down arrows write the note or move it one step; hold Shift to move an octave. Letters A to G write that letter. Plus makes sharp, minus makes flat, N makes natural. Backspace clears the blank. Space plays the note.';

type Speech = Pick<DescribeOptions, 'pitchSpeech' | 'terminology'>;

/** "G sharp 5" or, in positions speech, "space above the stave, with a sharp". */
export function placedPitchText(e: Engines, passage: Passage, p: Pitch, value: PlacedNote, o: Speech): string {
  return pitchText(e, p, passage.clef, o, value.sign);
}

/** "Blank 2 of 4, bar 1, note 3". */
export function blankLead(passage: Passage, blanks: PlaceBlank[], index: number, t: Terminology): string {
  const s = strings(t);
  const b = blanks[index];
  const head = b.head === undefined ? '' : `, chord note ${b.head + 1}`;
  return `Blank ${index + 1} of ${blanks.length}, ${s.bar.toLowerCase()} ${b.bar + 1}, ${s.note} ${b.event + 1}${head}`;
}

/** "Blank 2 of 4, bar 1, note 3: empty." / "...: G sharp 5." */
export function announceBlank(e: Engines, passage: Passage, blanks: PlaceBlank[], values: (PlacedNote | null)[], index: number, o: Speech): string {
  const v = values[index];
  const p = readPlacedPitches(passage, blanks, values, e)[index];
  const what = v && p ? placedPitchText(e, passage, p, v, o) : 'empty';
  return `${blankLead(passage, blanks, index, o.terminology)}: ${what}.`;
}

/** "G sharp 5." after a note is written or moved. */
export function announceWrittenNote(e: Engines, passage: Passage, blanks: PlaceBlank[], values: (PlacedNote | null)[], index: number, o: Speech): string {
  const v = values[index];
  const p = readPlacedPitches(passage, blanks, values, e)[index];
  return v && p ? `${capital(placedPitchText(e, passage, p, v, o))}.` : PLACE_NOTES_MESSAGES.cleared;
}

/**
 * The passage description with each blank in place: "Bar 1: A4 crotchet; B4 crotchet; blank 1, crotchet, empty; D5 crotchet."
 * In positions speech every pitch, given or written, is a position. Marks come after the result:
 * "blank 1, crotchet, C5, marked correct".
 */
export function describePlaceNotes(
  e: Engines,
  passage: Passage,
  blanks: PlaceBlank[],
  values: (PlacedNote | null)[],
  o: Speech & { marks?: Record<string, StaveMark> },
  show: { clef?: boolean; keySignature?: boolean; timeSignature?: boolean },
  /** Blanks drawn in the finished passage's own notes are never read out: only what the learner wrote. */
): TextSegment[] {
  const read = readPlacedPitches(passage, blanks, values, e);
  const eventText = (bar: number, event: number): string | undefined => {
    const mine = blanks.map((b, i) => ({ b, i })).filter((x) => x.b.bar === bar && x.b.event === event);
    if (mine.length === 0) return undefined;
    const ev = passage.bars[bar].events[event];
    if (ev.kind !== 'note') return undefined;
    const dur = e.rhythm.noteValueName(ev.duration, o.terminology);
    const parts = mine.map((m) => {
      const v = values[m.i];
      const p = read[m.i];
      return `blank ${m.i + 1}, ${dur}, ${v && p ? placedPitchText(e, passage, p, v, o) : 'empty'}`;
    });
    const wholeEvent = mine.length === 1 && mine[0].b.head === undefined;
    let text: string;
    if (wholeEvent) text = parts[0];
    else {
      const shown = signsForBar(e, passage.bars[bar], passage.key)[event] ?? [];
      const given = ev.pitches
        .map((p, hi) => ({ p, hi }))
        .filter((x) => !mine.some((m) => m.b.head === x.hi))
        .map((x) => pitchText(e, x.p, passage.clef, o, shown[x.hi]));
      text = `chord ${given.length ? `${given.join(', ')} and ` : ''}${parts.join(' and ')}`;
    }
    return text + markSuffix({ ...o, marks: o.marks }, `${bar}:${event}`);
  };
  return describePassageSegments(e, passage, { ...o, eventText }, show);
}
