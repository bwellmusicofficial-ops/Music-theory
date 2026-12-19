/**
 * Bar Builder: the words. Every length is said with the project's `beats()` helper, so it is counted the way the
 * time signature is counted (owner ruling 7: crotchet beats, "minim beats" in 2/2, quavers in compound time) and
 * follows the UK or US terminology switch.
 */
import { rhythm } from '@/engine/rhythm';
import type { Fraction, ScoreEvent, Terminology, TimeSignature } from '@/engine/types';
import { plainText } from '@/lesson/questions/face-view/plain-text';
import { beats } from '@/lesson/questions/notation/reason-helpers';
import { timeKey, type Tile } from './challenge';

export const barWord = (t: Terminology): string => (t === 'us' ? 'measure' : 'bar');

/** A length in words, no markup: "1 beat", "½ beat", "3 quavers", "2 minim beats". */
export function lengthText(len: Fraction, time: TimeSignature, t: Terminology): string {
  // `beats` says a count of 1 or less in the singular ("0 beat"); nothing is "0 beats" there, so borrow a plural.
  if (len.n === 0) {
    const unit = rhythm.durationLength(rhythm.beatInfo(time).countUnit);
    return lengthText({ n: unit.n * 2, d: unit.d }, time, t).replace(/^2/, '0');
  }
  try {
    return plainText(beats(len, time, t));
  } catch {
    return `${len.n}/${len.d} of a whole note`;
  }
}

export function tileName(tile: Pick<Tile, 'kind' | 'duration'>, t: Terminology): string {
  return tile.kind === 'rest' ? rhythm.restName(tile.duration, t) : rhythm.noteValueName(tile.duration, t);
}

export function eventName(event: ScoreEvent, t: Terminology): string {
  return tileName({ kind: event.kind, duration: event.duration }, t);
}

/** "crotchet, crotchet rest, dotted minim", or "nothing yet". */
export function contentsText(events: readonly ScoreEvent[], t: Terminology): string {
  return events.length === 0 ? 'nothing yet' : events.map((e) => eventName(e, t)).join(', ');
}

/** The time signature and its pulse: "6/8: two dotted crotchet beats in a bar, with three quavers in each beat". */
export function timeText(time: TimeSignature, t: Terminology): string {
  return `${timeKey(time)}: ${rhythm.describeBeat(time, t)}`;
}

/** "The bar is 1 beat short." / "The bar is 3 quavers over." */
export function feedbackText(kind: 'short' | 'long', difference: Fraction, time: TimeSignature, t: Terminology): string {
  return `The ${barWord(t)} is ${lengthText(difference, time, t)} ${kind === 'short' ? 'short' : 'over'}.`;
}

/** What to do about it: "Add 1 beat." / "Take away 3 quavers." */
export function adviceText(kind: 'short' | 'long', difference: Fraction, time: TimeSignature, t: Terminology): string {
  return `${kind === 'short' ? 'Add' : 'Take away'} ${lengthText(difference, time, t)}.`;
}

/** "2 beats of 4 beats" for the running count. */
export function countText(soFar: Fraction, time: TimeSignature, t: Terminology): string {
  const full = rhythm.barLength(time);
  return `${lengthText(soFar, time, t)} of ${lengthText(full, time, t)}`;
}

export type FillState = 'short' | 'full' | 'long';

export function fillState(soFar: Fraction, time: TimeSignature): FillState {
  const order = rhythm.compareFractions(soFar, rhythm.barLength(time));
  return order < 0 ? 'short' : order === 0 ? 'full' : 'long';
}
