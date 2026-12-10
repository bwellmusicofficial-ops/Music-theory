import { TheoryError } from '@/engine/api';
import { rhythm } from '@/engine/rhythm';
import type { Duration, Fraction, Terminology, TimeSignature } from '@/engine/types';
import { crotchetBeats, dur, isQuarterBeat, lengthOf } from './bars';
import { noteLink, term } from './terms';

/**
 * Wording shared by the note-value generators of Grades 2 and 3 (docs/generators-grades-2-3.md section 4).
 * Added by task C1b; nothing here changes the text of a question that was valid before.
 */

/** True when the length is a whole number of eighth beats: a demisemiquaver (1/8 beat) or a dotted semiquaver (3/8 beat). */
export const isEighthBeat = (d: Duration): boolean => Number.isInteger(crotchetBeats(d) * 8);

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));

/**
 * True when `beats()` can write the length as a count of the time's beats ("1½ beats", "¼ minim beat"). A length that
 * is an eighth of a beat or finer would come out as "1 semiquaver" in 2/2, which is circular in a reason.
 */
export function isCountable(d: Duration, time: TimeSignature): boolean {
  const count = rhythm.countLength(lengthOf(d), time);
  const denominator = count.d / gcd(count.n, count.d);
  return denominator === 1 || denominator === 2 || denominator === 4;
}

/**
 * Whether a question about these values writes every length as a count of demisemiquavers (spec 4, "Writing a
 * demisemiquaver's length"): the pool holds an eighth-beat value, or a value `beats()` could only name by itself.
 */
export const usesDemis = (values: readonly Duration[], time: TimeSignature): boolean =>
  values.some((v) => !isQuarterBeat(v) || !isCountable(v, time));

/** A length as a count of demisemiquavers: "4 [[demisemiquaver|demisemiquavers]]", "1 [[demisemiquaver|demisemiquaver]]". */
export function demis(len: Fraction, t: Terminology): string {
  const k = (len.n * 32) / len.d;
  if (!Number.isInteger(k) || k < 1) throw new TheoryError(`demis: ${len.n}/${len.d} of a semibreve is not a whole number of demisemiquavers`);
  return `${k} [[demisemiquaver|${rhythm.noteValueName(dur('demisemiquaver'), t)}${k > 1 ? 's' : ''}]]`;
}

const NUMBER_WORDS: Record<number, string> = { 2: 'two', 3: 'three', 4: 'four' };

/**
 * `rhythm.describeBeat(time, t)` with the note values and the bar as glossary links, so a link-swapping renderer
 * and the unlinked-terms test both see them. With the links removed it is exactly the engine's sentence.
 */
export function describeBeatLinked(time: TimeSignature, t: Terminology): string {
  const info = rhythm.beatInfo(time);
  const count = NUMBER_WORDS[info.beatsPerBar] ?? String(info.beatsPerBar);
  const pulse = `${count} ${noteLink(info.beat, t)} beats in a ${term('bar', t)}`;
  if (info.kind === 'simple') return pulse;
  return `${pulse}, with three ${noteLink(info.division, t, { plural: true })} in each beat`;
}
