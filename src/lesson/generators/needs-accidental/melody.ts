import { createRng } from '@/engine/rng';
import type { Clef, Key, Pitch, Rng } from '@/engine/types';
import { pitch } from '@/engine/pitch';
import { scaleType, tonicOctave } from '../shared/pitch-utils';

export type Value = 'crotchet' | 'minim';
export type Form = 'natural' | 'harmonic';

/** The rhythm of a bar (4/4). The last bar is always LAST_BAR. */
export const PATTERNS: readonly (readonly Value[])[] = [
  ['crotchet', 'crotchet', 'crotchet', 'crotchet'],
  ['minim', 'crotchet', 'crotchet'],
  ['crotchet', 'crotchet', 'minim'],
  ['crotchet', 'minim', 'crotchet'],
];
export const LAST_BAR: readonly Value[] = ['crotchet', 'crotchet', 'minim'];
export const MAX_TARGETS = 6;

/** In a minor key the walk never moves between the 6th and 7th notes (steps 5 and 6), where the harmonic minor's wide step is. */
const crossesWideStep = (from: number, to: number): boolean => Math.abs(from - to) === 1 && Math.min(from, to) === 5;

/** The pitch `step` scale steps above the tonic, from scales built once per octave. */
export function stepPitches(key: Key, form: Form, clef: Clef): (step: number) => Pitch {
  const type = scaleType(key, form);
  const base = tonicOctave(key, clef);
  const scales = new Map<number, Pitch[]>();
  return (step) => {
    const octave = base + Math.floor(step / 7);
    if (!scales.has(octave)) scales.set(octave, pitch.scale(key.tonic, type, octave));
    return scales.get(octave)![((step % 7) + 7) % 7]!;
  };
}

export interface Melody {
  patterns: readonly (readonly Value[])[];
  /** The true notes, in order: letters and octaves are what is written, accidentals are what is needed. */
  real: Pitch[];
  /** The bar each note is in. */
  barOf: number[];
  /** Whether each bar has a note that needs a sign. */
  barNeeds: boolean[];
}

/**
 * One attempt (docs/generators-grades-2-3.md 2.5), or null when it is refused. Rng calls: one pick of
 * a rhythm pattern per bar except the last, the start step, then one pick of the next step per
 * further note except the last.
 */
export function attemptMelody(rng: Rng, key: Key, select: 'event' | 'bar', bars: number, stepPitch: (step: number) => Pitch): Melody | null {
  const minor = key.mode === 'minor';
  const patterns = Array.from({ length: bars - 1 }, () => rng.pick(PATTERNS)).concat([LAST_BAR]);
  const count = patterns.reduce((sum, p) => sum + p.length, 0);
  const steps = [rng.pick([0, 2, 4, 7])];
  for (let i = 1; i < count - 1; i += 1) {
    const at = steps[i - 1]!;
    const next = [-2, -1, 1, 2].map((d) => at + d).filter((s) => s >= -1 && s <= 7 && !(minor && crossesWideStep(at, s)));
    steps.push(rng.pick(next));
  }
  const prev = steps[count - 2]!;
  const last = Math.abs(prev) <= Math.abs(prev - 7) ? 0 : 7;
  if (Math.abs(last - prev) > 2) return null;
  steps.push(last);

  const real = steps.map(stepPitch);
  const barOf = patterns.flatMap((p, b) => p.map(() => b));
  // One sign per letter per bar: a second note of a letter that needs a sign would depend on the accidental bar rule.
  const clash = patterns.some((_, b) => {
    const letters = real.filter((p, i) => barOf[i] === b && p.accidental !== 0).map((p) => p.letter);
    return new Set(letters).size !== letters.length;
  });
  if (clash) return null;
  const barNeeds = patterns.map((_, b) => real.some((p, i) => barOf[i] === b && p.accidental !== 0));
  if (select === 'event') {
    const needing = real.filter((p) => p.accidental !== 0).length;
    // At least one note must need no sign, or the question is "tap everything".
    if (needing < 1 || needing > MAX_TARGETS || needing === real.length) return null;
  } else if (!barNeeds.some(Boolean) || barNeeds.every(Boolean)) {
    return null;
  }
  return { patterns, real, barOf, barNeeds };
}

const rates = new Map<string, number>();

/**
 * The share of attempts that are accepted for this key, form and setting, measured over a fixed
 * run of seeded attempts (so it is the same every time). `generate` allows 1000 attempts, so a
 * low rate would mean a question that sometimes cannot be built.
 */
export function attemptRate(key: Key, form: Form, select: 'event' | 'bar', bars: number, clef: Clef = 'treble'): number {
  const id = `${key.tonic.letter}${key.tonic.accidental}${key.mode}${form}${select}${bars}${clef}`;
  const known = rates.get(id);
  if (known !== undefined) return known;
  const rng = createRng(1);
  const stepPitch = stepPitches(key, form, clef);
  const tries = 2000;
  let accepted = 0;
  for (let i = 0; i < tries; i += 1) if (attemptMelody(rng, key, select, bars, stepPitch)) accepted += 1;
  rates.set(id, accepted / tries);
  return accepted / tries;
}
