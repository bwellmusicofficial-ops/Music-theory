import { TheoryError } from '@/engine/api';
import { pitch } from '@/engine/pitch';
import type { Pitch } from '@/engine/types';
import type { MarkResult } from '@/lesson/contracts';
import { plainText, wordCount } from '@/lesson/questions/face-view';
import { BAR, pitchName, where } from '@/lesson/questions/notation/reason-helpers';
import { HIGHEST_POSITION, LOWEST_POSITION, type PlaceNotesAnswer, type PlaceNotesBlank, type PlaceNotesPayload } from './types';

/** A reason stays within 40 words (docs/question-payloads.md 1.4, rule 2). */
const MAX_REASON_WORDS = 40;

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const same = (a: Pitch, b: Pitch) => a.letter === b.letter && a.accidental === b.accidental && a.octave === b.octave;
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const signWord = (accidental: number) => (accidental === 1 ? 'sharp' : accidental === -1 ? 'flat' : 'natural');

/** The note the model answer has in `passage` for this blank. */
export function modelPitch(payload: PlaceNotesPayload, blank: PlaceNotesBlank): Pitch {
  const event = payload.passage.bars[blank.bar]?.events[blank.event];
  if (!event || event.kind !== 'note') throw new TheoryError(`place-notes: bar ${blank.bar + 1}, event ${blank.event + 1} is not a note`);
  const p = event.pitches[blank.head ?? 0];
  if (!p) throw new TheoryError(`place-notes: bar ${blank.bar + 1}, event ${blank.event + 1} has no head ${blank.head ?? 0}`);
  return p;
}

/** The model first, then `alsoAccept`. */
export function acceptedPitches(payload: PlaceNotesPayload, blank: PlaceNotesBlank): Pitch[] {
  return [modelPitch(payload, blank), ...(blank.alsoAccept ?? [])];
}

/** Rejects an answer the component could never produce. */
function check(payload: PlaceNotesPayload, answer: PlaceNotesAnswer): void {
  const { blanks, passage } = payload;
  if (!answer || !Array.isArray(answer.notes) || answer.notes.length !== blanks.length) {
    throw new TheoryError(`place-notes: the answer needs ${blanks.length} notes, one per blank`);
  }
  answer.notes.forEach((n, i) => {
    const p = n?.pitch;
    const ok =
      p !== undefined && p !== null && LETTERS.includes(p.letter) && Number.isInteger(p.octave) && (p.accidental === -1 || p.accidental === 0 || p.accidental === 1);
    if (!ok) throw new TheoryError(`place-notes: note ${i + 1} is not a pitch`);
    if (n.sign !== null && n.sign !== p.accidental) throw new TheoryError(`place-notes: note ${i + 1} has a sign that is not its accidental`);
    const position = pitch.stavePosition(p, passage.clef);
    if (position < LOWEST_POSITION || position > HIGHEST_POSITION) throw new TheoryError(`place-notes: note ${i + 1} is off the stave`);
  });
  blanks.forEach((blank, i) => {
    if (blank.head === undefined) return;
    const heads = passage.bars[blank.bar]?.events[blank.event];
    if (!heads || heads.kind !== 'note') return;
    heads.pitches.forEach((given, hi) => {
      if (hi === blank.head) return;
      const other = blanks.findIndex((b) => b.bar === blank.bar && b.event === blank.event && b.head === hi);
      const against = other >= 0 ? answer.notes[other]!.pitch : given;
      if (same(answer.notes[i]!.pitch, against)) throw new TheoryError(`place-notes: note ${i + 1} is the same as another head of its chord`);
    });
  });
}

/** True for each blank whose written pitch is the model or one of `alsoAccept`. Throws `TheoryError` as `mark` does. */
export function blankResults(payload: PlaceNotesPayload, answer: PlaceNotesAnswer): boolean[] {
  check(payload, answer);
  return payload.blanks.map((blank, i) => acceptedPitches(payload, blank).some((p) => same(p, answer.notes[i]!.pitch)));
}

/** The key signature's accidental for a letter: -1, 0 or 1. */
function keySignatureAccidental(payload: PlaceNotesPayload, letter: Pitch['letter']): number {
  const sig = pitch.signatureAccidentals(pitch.keySignature(payload.passage.key));
  return sig.find((pc) => pc.letter === letter)?.accidental ?? 0;
}

/** The sentence about the first wrong blank (docs/question-payloads.md 2.14, "Reasons"). */
function template(payload: PlaceNotesPayload, blank: PlaceNotesBlank, written: PlaceNotesAnswer['notes'][number]): string {
  const clef = payload.passage.clef;
  const accepted = acceptedPitches(payload, blank);
  const answer = written.pitch;
  const role = blank.role;
  const Role = capital(role);
  const place = (p: Pitch) => where(pitch.stavePosition(p, clef));
  const samePlace = accepted.find((p) => p.letter === answer.letter && p.octave === answer.octave);
  const sameLetter = accepted.find((p) => p.letter === answer.letter);

  if (!sameLetter) {
    const m = accepted[0]!;
    return `${Role} is ${pitchName(m)}, ${place(m)}. Yours is ${pitchName(answer)}, ${place(answer)}.`;
  }
  if (!samePlace) {
    const m = sameLetter;
    const direction = m.octave > answer.octave ? 'higher' : 'lower';
    return `That ${answer.letter} is in the wrong octave. ${Role} is ${pitchName(m)}, ${place(m)}, ${direction} than yours.`;
  }
  const m = samePlace;
  const ksig = keySignatureAccidental(payload, answer.letter);
  if (written.sign === null) {
    if (answer.accidental !== ksig) {
      return `Right place, but the ${signWord(answer.accidental)} earlier in the ${BAR} still applies, so yours is ${pitchName(answer)}. ${Role} is ${pitchName(m)}: write a ${signWord(m.accidental)} sign.`;
    }
    if (ksig !== 0) {
      return `Right place, but the key signature makes yours ${pitchName(answer)}. ${Role} is ${pitchName(m)}, so it needs a ${signWord(m.accidental)} sign.`;
    }
    return `Right place, but ${role} is ${pitchName(m)}, so it needs a ${signWord(m.accidental)} sign in front of it.`;
  }
  return `Right place, but ${role} is ${pitchName(m)}, not ${pitchName(answer)}.`;
}

/** docs/question-payloads.md 2.14. Throws `TheoryError` for an answer the component could never produce. */
export function mark(payload: PlaceNotesPayload, answer: PlaceNotesAnswer): MarkResult {
  const results = blankResults(payload, answer);
  const n = results.length;
  const right = results.filter(Boolean).length;
  const score = right / n;
  if (right === n) return { correct: true, score: 1 };

  const first = results.indexOf(false);
  const blank = payload.blanks[first]!;
  const count = n === 1 ? '' : right === 0 ? `None of the ${n} notes are right. ` : `${right} of ${n} notes ${right === 1 ? 'is' : 'are'} right. `;
  const body = `${count}${template(payload, blank, answer.notes[first]!)}`;
  const withWhy = blank.why ? `${body} ${blank.why}` : body;
  const reason = blank.why && wordCount(plainText(withWhy)) <= MAX_REASON_WORDS ? withWhy : body;
  return { correct: false, score, reason };
}
