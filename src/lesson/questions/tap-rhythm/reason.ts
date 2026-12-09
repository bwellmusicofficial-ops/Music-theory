import { rhythm } from '@/engine/rhythm';
import type { Bar, Duration, Fraction } from '@/engine/types';

/** `nv(d)`: "dotted " or "double-dotted " by `d.dots`, then `[[value|value]]` (docs/question-payloads.md 1.4). */
export function nv(d: Duration): string {
  const dots = d.dots === 1 ? 'dotted ' : d.dots === 2 ? 'double-dotted ' : '';
  return `${dots}[[${d.value}|${d.value}]]`;
}

/** `nvs(d)`: as `nv` with an `s` added inside the shown text. */
export function nvs(d: Duration): string {
  const dots = d.dots === 1 ? 'dotted ' : d.dots === 2 ? 'double-dotted ' : '';
  return `${dots}[[${d.value}|${d.value}s]]`;
}

/** `Bar` / `bar` as glossary links. */
export const BAR = '[[bar|bar]]';
export const BAR_CAPITAL = '[[bar|Bar]]';

/**
 * `beats(len, time)`: a length in words, counted as the time signature is counted (owner ruling 7).
 * One implementation, shared with the other question helpers (`notation/reason-helpers.ts`).
 */
export { beats, beatName } from '@/lesson/questions/notation/reason-helpers';

/** One sounded note, with any notes tied to it folded in. */
export interface Onset {
  /** The duration of the first note of the group. */
  duration: Duration;
  /** Total length including tied notes. */
  length: Fraction;
  /** How many written notes make up this onset (2 or more means tied). */
  notes: number;
  /** Total length of the rests since the previous onset ended (for the first onset, the rests before it). */
  gapBefore: Fraction;
}

const ZERO: Fraction = { n: 0, d: 1 };

/** The sounded onsets of a rhythm, in order. Matches `rhythm.onsetTimes`: rests and tied continuations are not onsets. */
export function onsetsOf(bars: Bar[]): Onset[] {
  const out: Onset[] = [];
  let gap = ZERO;
  let tiedFromPrevious = false;
  for (const bar of bars) {
    for (const event of bar.events) {
      const length = rhythm.durationLength(event.duration);
      if (event.kind === 'rest') {
        gap = rhythm.addFractions(gap, length);
        tiedFromPrevious = false;
        continue;
      }
      if (tiedFromPrevious && out.length > 0) {
        const last = out[out.length - 1] as Onset;
        last.length = rhythm.addFractions(last.length, length);
        last.notes += 1;
      } else {
        out.push({ duration: event.duration, length, notes: 1, gapBefore: gap });
        gap = ZERO;
      }
      tiedFromPrevious = event.tieToNext === true;
    }
  }
  return out;
}

export const isZero = (f: Fraction): boolean => f.n === 0;
