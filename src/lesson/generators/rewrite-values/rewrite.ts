import { TheoryError } from '@/engine/api';
import { rhythm } from '@/engine/rhythm';
import type { Bar, Duration, NoteValue, Rng, ScoreEvent, TimeSignature } from '@/engine/types';
import { B4, barIsClean, buildBars, noteEvent, sameDuration, sameTime } from '../shared/bars';

export type Direction = 'half' | 'double';

const T = (beats: number, beatUnit: TimeSignature['beatUnit']): TimeSignature => ({ beats, beatUnit });

/**
 * The only pairs the owner allows (ruling 17, 7 Dec 2026): the same number of beats, with a beat of half the value.
 * `from` has the longer beat. 4/8 is never part of a pair (ruling 14).
 */
export const HALF_PAIRS: readonly { from: TimeSignature; to: TimeSignature }[] = [
  { from: T(2, 2), to: T(2, 4) },
  { from: T(3, 2), to: T(3, 4) },
  { from: T(4, 2), to: T(4, 4) },
  { from: T(3, 4), to: T(3, 8) },
];

/** The signatures a bar can be rewritten from in this direction. */
export const sourcesFor = (direction: Direction): TimeSignature[] => HALF_PAIRS.map((p) => (direction === 'half' ? p.from : p.to));

/** The signature after rewriting, or null when `source` is not a source of this direction. */
export function pairedTime(source: TimeSignature, direction: Direction): TimeSignature | null {
  const pair = HALF_PAIRS.find((p) => sameTime(direction === 'half' ? p.from : p.to, source));
  return pair ? (direction === 'half' ? pair.to : pair.from) : null;
}

export const timeText = (t: TimeSignature): string => `${t.beats}/${t.beatUnit}`;

/**
 * The note value one step shorter (`half`) or longer (`double`), with the same dots. Null when there is none (no note
 * is shorter than a demisemiquaver or longer than a breve). The length is checked: it must be exactly half or double.
 */
export function scaleValue(d: Duration, direction: Direction): Duration | null {
  const order = rhythm.noteValues();
  const at = order.indexOf(d.value as NoteValue);
  const next = order[direction === 'half' ? at + 1 : at - 1];
  if (next === undefined) return null;
  const scaled: Duration = { value: next, dots: d.dots };
  const a = rhythm.durationLength(d);
  const b = rhythm.durationLength(scaled);
  const want = direction === 'half' ? { n: a.n, d: a.d * 2 } : { n: a.n * 2, d: a.d };
  if (rhythm.compareFractions(b, want) !== 0) throw new TheoryError(`rewrite-values: ${next} is not ${direction} of ${d.value}`);
  return scaled;
}

/** The bar with every note rewritten, or null when one cannot be drawn. */
export function rewriteBar(bar: Bar, direction: Direction): Bar | null {
  const events: ScoreEvent[] = [];
  for (const e of bar.events) {
    const d = scaleValue(e.duration, direction);
    if (!d) return null;
    events.push(noteEvent(d, B4));
  }
  return { events };
}

const barOf = (durations: Duration[]): Bar => ({ events: durations.map((d) => noteEvent(d, B4)) });
const durationsOf = (bar: Bar): Duration[] => bar.events.map((e) => ({ value: e.duration.value, dots: e.duration.dots }));
const sameBar = (a: Bar, b: Bar): boolean => JSON.stringify(durationsOf(a)) === JSON.stringify(durationsOf(b));

export interface WrongBar {
  bar: Bar;
  /** The two names the reason mentions: swapped X and Y; split X into Y; joined Y into X. */
  kind: 'swap' | 'split' | 'merge';
  x: Duration;
  y: Duration;
}

/**
 * The wrong bars of an `ask: 'rhythm'` question, in the order of the spec (4.6): first two neighbouring different
 * values swapped; the longest note split into two of half its value; the first two neighbouring equal notes merged
 * into one of double value. A candidate that is not well grouped in `time`, or equals the correct bar or an earlier
 * candidate, is left out. No rng.
 */
export function wrongBars(correct: Bar, time: TimeSignature): WrongBar[] {
  const ds = durationsOf(correct);
  const out: WrongBar[] = [];
  const add = (candidate: WrongBar): void => {
    if (candidate.bar.events.length > MAX_NOTES) return; // too wide for an option card on a 320px phone
    if (!barIsClean(candidate.bar, time)) return;
    if (sameBar(candidate.bar, correct) || out.some((o) => sameBar(o.bar, candidate.bar))) return;
    out.push(candidate);
  };

  const swapAt = ds.findIndex((d, i) => i + 1 < ds.length && !sameDuration(d, ds[i + 1]!));
  if (swapAt >= 0) {
    const swapped = [...ds];
    [swapped[swapAt], swapped[swapAt + 1]] = [swapped[swapAt + 1]!, swapped[swapAt]!];
    add({ bar: barOf(swapped), kind: 'swap', x: ds[swapAt]!, y: ds[swapAt + 1]! });
  }

  let longest = 0;
  ds.forEach((d, i) => {
    if (rhythm.compareFractions(rhythm.durationLength(d), rhythm.durationLength(ds[longest]!)) > 0) longest = i;
  });
  const half = scaleValue(ds[longest]!, 'half');
  if (half) add({ bar: barOf([...ds.slice(0, longest), half, half, ...ds.slice(longest + 1)]), kind: 'split', x: ds[longest]!, y: half });

  const pairAt = ds.findIndex((d, i) => i + 1 < ds.length && sameDuration(d, ds[i + 1]!));
  const twice = pairAt >= 0 ? scaleValue(ds[pairAt]!, 'double') : null;
  if (twice) add({ bar: barOf([...ds.slice(0, pairAt), twice, ...ds.slice(pairAt + 2)]), kind: 'merge', x: twice, y: ds[pairAt]! });
  return out;
}

/** Most notes in any bar of the question: the options sit in cards about 250px wide on a 320px phone. */
export const MAX_NOTES = 6;

export interface Case {
  source: TimeSignature;
  target: TimeSignature;
  /** The bar as first written, in `source`. */
  original: Bar;
  /** The bar rewritten in notes of half or twice the value, in `target`. */
  rewritten: Bar;
}

/**
 * Rng calls: `pick` of the sources, then `buildBars` (one `pick` per note), up to 50 times until the bar has 3 to 6
 * notes, no grouping problem and a rewritten bar with no grouping problem in the new time. With `wrongWanted` wrong
 * bars (for `ask: 'rhythm'`) the first attempt that also has that many wins; when none does, the first good attempt
 * with at least one wrong bar is used and the question simply has fewer options (a 3/8 bar, for example, never has
 * three). Null when no attempt gives a bar with a wrong bar to offer.
 */
export function buildCase(rng: Rng, direction: Direction, times: TimeSignature[], values: Duration[], wrongWanted: number): Case | null {
  const source = rng.pick(times);
  const target = pairedTime(source, direction);
  if (!target) throw new TheoryError(`rewrite-values: ${timeText(source)} cannot be rewritten ${direction}`);
  let fallback: Case | null = null;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const original = buildBars(rng, source, values, 1)?.[0];
    if (!original || original.events.length < 3 || original.events.length > MAX_NOTES) continue;
    if (!barIsClean(original, source)) continue;
    const rewritten = rewriteBar(original, direction);
    if (!rewritten || !barIsClean(rewritten, target)) continue;
    const found = { source, target, original, rewritten };
    if (wrongWanted === 0) return found;
    const wrong = wrongBars(rewritten, target).length;
    if (wrong >= wrongWanted) return found;
    if (wrong >= 1 && !fallback) fallback = found;
  }
  return fallback;
}
