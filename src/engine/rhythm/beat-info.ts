import { TheoryError } from '../api';
import type { BeatInfo, Duration, Fraction, Terminology, TimeSignature } from '../types';
import { durationLength, noteValueName, plainDuration } from './duration';
import { div, frac, mul } from './fraction';
import { beatLength, beatsPerBar, metreKind } from './metre';

function durationOf(length: Fraction, what: string): Duration {
  const d = plainDuration(length);
  if (!d) throw new TheoryError(`No single note value is ${what} (${length.n}/${length.d} of a semibreve)`);
  return d;
}

/** api.ts `RhythmEngine.beatInfo`. Owner ruling 7 (7 Dec 2026): compound time is counted in quavers. */
export function beatInfo(time: TimeSignature): BeatInfo {
  const kind = metreKind(time);
  if (kind === 'irregular') {
    throw new TheoryError(`${time.beats}/${time.beatUnit} is an irregular metre and has no single felt beat`);
  }
  const beatLen = beatLength(time);
  const beat = durationOf(beatLen, 'one beat');
  if (kind === 'compound') {
    const division: Duration = { value: durationOf(frac(1, time.beatUnit), 'one division').value, dots: 0 };
    return { kind, beatsPerBar: beatsPerBar(time), beat, division, divisionsPerBeat: 3, countUnit: division };
  }
  const division = durationOf(mul(beatLen, frac(1, 2)), 'half a beat');
  return { kind, beatsPerBar: beatsPerBar(time), beat, division, divisionsPerBeat: 2, countUnit: beat };
}

/** api.ts `RhythmEngine.countLength`: the length as a number of count units. */
export function countLength(length: Fraction, time: TimeSignature): Fraction {
  return div(frac(length.n, length.d), durationLength(beatInfo(time).countUnit));
}

const NUMBER_WORDS: Record<number, string> = { 2: 'two', 3: 'three', 4: 'four' };

/** api.ts `RhythmEngine.describeBeat`. */
export function describeBeat(time: TimeSignature, terminology: Terminology): string {
  const info = beatInfo(time);
  const bar = terminology === 'uk' ? 'bar' : 'measure';
  const count = NUMBER_WORDS[info.beatsPerBar] ?? String(info.beatsPerBar);
  const pulse = `${count} ${noteValueName(info.beat, terminology)} beats in a ${bar}`;
  if (info.kind === 'simple') return pulse;
  return `${pulse}, with three ${noteValueName(info.division, terminology)}s in each beat`;
}
