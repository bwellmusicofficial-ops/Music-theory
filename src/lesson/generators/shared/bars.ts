import { rhythm } from '@/engine/rhythm';
import { createRng } from '@/engine/rng';
import { timeSchema } from '@/lesson/questions/face-view/face-schema';
import type { Bar, Duration, Fraction, Key, Passage, Pitch, Rng, ScoreEvent, TimeSignature } from '@/engine/types';

export const B4: Pitch = { letter: 'B', accidental: 0, octave: 4 };
export const T44: TimeSignature = { beats: 4, beatUnit: 4 };
export const C_MAJOR_KEY: Key = { tonic: { letter: 'C', accidental: 0 }, mode: 'major' };

/** The Grade 1 to 3 time signatures (docs/generators-grades-2-3.md 3.0). 4/8 is never accepted (owner ruling 14). */
export const GRADE_TIMES: readonly TimeSignature[] = [
  { beats: 2, beatUnit: 4 },
  { beats: 3, beatUnit: 4 },
  { beats: 4, beatUnit: 4 },
  { beats: 2, beatUnit: 2 },
  { beats: 3, beatUnit: 2 },
  { beats: 4, beatUnit: 2 },
  { beats: 3, beatUnit: 8 },
  { beats: 6, beatUnit: 8 },
  { beats: 9, beatUnit: 8 },
  { beats: 12, beatUnit: 8 },
];

/**
 * Any Grade 1 to 3 time signature: 2/4, 3/4, 4/4, 2/2, 3/2, 4/2, 3/8, 6/8, 9/8, 12/8. An optional `symbol`
 * (C or alla breve) changes only the drawing. Times are compared by `beats` and `beatUnit` only.
 */
export const gradeTimeSchema = timeSchema.refine((t) => isGradeTime(t), {
  message: 'Use 2/4, 3/4, 4/4, 2/2, 3/2, 4/2, 3/8, 6/8, 9/8 or 12/8',
});

export const isGradeTime = (t: TimeSignature): boolean => GRADE_TIMES.some((g) => sameTime(g, t));
export const sameTime = (a: TimeSignature, b: TimeSignature): boolean => a.beats === b.beats && a.beatUnit === b.beatUnit;
export const isCompound = (time: TimeSignature): boolean => rhythm.metreKind(time) === 'compound';
/** Four felt beats in a bar: 4/4, 4/2 and 12/8. */
export const isQuadruple = (time: TimeSignature): boolean => rhythm.metreKind(time) !== 'irregular' && rhythm.beatsPerBar(time) === 4;
/** Where a learner may tap quaver triplets: a simple time with a crotchet beat (2/4, 3/4, 4/4; owner ruling 15). */
export const allowsTriplets = (time: TimeSignature): boolean => rhythm.metreKind(time) === 'simple' && time.beatUnit === 4;

export const sameDuration = (a: Duration, b: Duration): boolean => a.value === b.value && a.dots === b.dots;
export const plain = (d: Duration): Duration => ({ value: d.value, dots: d.dots });
export const dur = (value: Duration['value'], dots: 0 | 1 | 2 = 0): Duration => ({ value, dots });

export const noteEvent = (duration: Duration, pitch: Pitch = B4): ScoreEvent => ({
  kind: 'note',
  pitches: [{ ...pitch }],
  duration: plain(duration),
});
export const restEvent = (duration: Duration): ScoreEvent => ({ kind: 'rest', duration: plain(duration) });

/** One quaver triplet: three quavers (3 in the time of 2) lasting one crotchet. */
export const tripletEvents = (pitch: Pitch = B4): ScoreEvent[] =>
  [0, 1, 2].map(() => ({
    kind: 'note' as const,
    pitches: [{ ...pitch }],
    duration: { value: 'quaver' as const, dots: 0 as const, tuplet: { actual: 3, normal: 2 } },
  }));

export const isTripletEvent = (e: ScoreEvent): boolean => e.duration.tuplet !== undefined;

export function rhythmPassage(time: TimeSignature, bars: Bar[]): Passage {
  return { clef: 'treble', key: C_MAJOR_KEY, time, bars };
}

const add = (a: Fraction, b: Fraction): Fraction => rhythm.addFractions(a, b);
const cmp = (a: Fraction, b: Fraction): number => rhythm.compareFractions(a, b);
const sub = (a: Fraction, b: Fraction): Fraction => rhythm.addFractions(a, { n: -b.n, d: b.d });
const ZERO: Fraction = { n: 0, d: 1 };

/** The start of the beat that `offset` is inside. */
function floorToBeat(offset: Fraction, beat: Fraction): Fraction {
  const k = Math.floor((offset.n * beat.d) / (offset.d * beat.n));
  return { n: k * beat.n, d: beat.d };
}

function nextBeat(offset: Fraction, beat: Fraction): Fraction {
  const k = Math.floor((offset.n * beat.d) / (offset.d * beat.n)) + 1;
  return { n: k * beat.n, d: beat.d };
}
const onWholeBeat = (offset: Fraction, beat: Fraction): boolean => (offset.n * beat.d) % (offset.d * beat.n) === 0;

/**
 * `triplet` is one quaver triplet group (three events, one pick). Its `duration` is what the group lasts:
 * a crotchet. Put it after the note and rest candidates, so a list without it draws as before.
 */
export interface Candidate {
  kind: 'note' | 'rest' | 'triplet';
  duration: Duration;
}

export const tripletCandidate: Candidate = { kind: 'triplet', duration: { value: 'crotchet', dots: 0 } };

/**
 * The bar rules of docs/question-payloads.md 3.2 and docs/generators-grades-2-3.md 3.0: the symbol fits; off the
 * beat it ends by the next beat (the felt beat: minim in x/2, quaver in 3/8, dotted crotchet in compound time); in
 * 4/4, 4/2 and 12/8 a symbol that starts after beat 1 does not cross the middle. A triplet group starts only on a
 * crotchet beat of 2/4, 3/4 or 4/4. In compound time a rest of two divisions never covers the last two of a beat
 * (owner ruling 4), so it is not offered there.
 */
export function allowedAt(offset: Fraction, time: TimeSignature, candidates: Candidate[]): Candidate[] {
  const beat = rhythm.beatLength(time);
  const full = rhythm.barLength(time);
  const half: Fraction = { n: full.n, d: full.d * 2 };
  const quad = isQuadruple(time);
  const compound = isCompound(time);
  const whole = onWholeBeat(offset, beat);
  const beatEnd = whole ? null : nextBeat(offset, beat);
  const inFirstHalf = quad && offset.n > 0 && cmp(offset, half) < 0;
  const division: Fraction = { n: 1, d: time.beatUnit };
  const secondDivision = compound && !whole && cmp(sub(offset, floorToBeat(offset, beat)), division) === 0;
  return candidates.filter((c) => {
    if (c.kind === 'triplet' && (!allowsTriplets(time) || !whole)) return false;
    const length = rhythm.durationLength(c.duration);
    if (c.kind === 'rest' && secondDivision && cmp(length, { n: 2, d: time.beatUnit }) === 0) return false;
    const end = add(offset, length);
    if (cmp(end, full) > 0) return false;
    if (beatEnd && cmp(end, beatEnd) > 0) return false;
    if (inFirstHalf && cmp(end, half) > 0) return false;
    return true;
  });
}

/** One full bar, one `rng.pick` per symbol. Null when no candidate fits (the caller retries). */
export function buildBar(rng: Rng, time: TimeSignature, candidates: Candidate[]): Bar | null {
  const full = rhythm.barLength(time);
  const events: ScoreEvent[] = [];
  let offset = ZERO;
  while (cmp(offset, full) < 0) {
    const allowed = allowedAt(offset, time, candidates);
    if (allowed.length === 0) return null;
    const chosen = rng.pick(allowed);
    if (chosen.kind === 'triplet') events.push(...tripletEvents());
    else events.push(chosen.kind === 'note' ? noteEvent(chosen.duration) : restEvent(chosen.duration));
    offset = add(offset, rhythm.durationLength(chosen.duration));
  }
  return { events };
}

export const noteCandidates = (values: Duration[]): Candidate[] => values.map((duration) => ({ kind: 'note', duration }));

/** `count` full bars of notes from `values`; null when stuck. */
export function buildBars(rng: Rng, time: TimeSignature, values: Duration[], count: number): Bar[] | null {
  const candidates = noteCandidates(values);
  const bars: Bar[] = [];
  for (let i = 0; i < count; i += 1) {
    const bar = buildBar(rng, time, candidates);
    if (!bar) return null;
    bars.push(bar);
  }
  return bars;
}

export const barIsClean = (bar: Bar, time: TimeSignature): boolean => rhythm.groupingProblems(bar, time).length === 0;

/** Length of a duration in crotchet beats, as a number (1 beat = 1/4 of a semibreve). */
export function crotchetBeats(d: Duration): number {
  const len = rhythm.durationLength(d);
  return (len.n * 4) / len.d;
}

/** True when the length is a whole number of quarter beats, so `beats()` writes it as ¼ ½ ¾. */
export const isQuarterBeat = (d: Duration): boolean => Number.isInteger(crotchetBeats(d) * 4);

export const lengthOf = (d: Duration): Fraction => rhythm.durationLength(d);

/** Distinct note lengths. */
export function distinctLengths(values: Duration[]): boolean {
  const seen = new Set(values.map((v) => crotchetBeats(v)));
  return seen.size === values.length;
}

/**
 * True when `values` (plus `extra` candidates such as rests or triplets) can build a full, cleanly grouped bar of
 * `time`. A fixed-seed trial of 50 bars, so schemas can refuse params that would only fail when a question is drawn.
 */
export function canFillBar(time: TimeSignature, values: Duration[], extra: Candidate[] = []): boolean {
  if (!isGradeTime(time)) return true; // `gradeTimeSchema` reports that on its own
  const rng = createRng(20261208);
  const candidates = [...noteCandidates(values), ...extra];
  for (let i = 0; i < 50; i += 1) {
    const bar = buildBar(rng, time, candidates);
    if (bar && barIsClean(bar, time)) return true;
  }
  return false;
}
