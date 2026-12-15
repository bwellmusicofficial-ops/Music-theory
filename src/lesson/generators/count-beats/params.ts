import { z } from 'zod';
import { rhythm } from '@/engine/rhythm';
import { createRng } from '@/engine/rng';
import type { Bar, Duration, Rng, TimeSignature } from '@/engine/types';
import { barIsClean, buildBars, crotchetBeats, isQuarterBeat, sameTime } from '../shared/bars';
import { gradeTimeSchema } from '../shared/bars-schema';
import { D, durationListSchema } from '../shared/params';
import { isEighthBeat } from '../shared/value-text';

/** docs/generators-grade-1.md 3.4 and docs/generators-grades-2-3.md 4.1 */
export interface CountBeatsParams {
  ask?: 'dotted' | 'tie' | 'exchange' | 'fits' | 'meaning' | 'metre';
  values?: Duration[];
  /** `fits`, `meaning`: 2 or 3 Grade 1 to 3 signatures. `metre`: 1 to 10. Default 2/4, 3/4, 4/4. */
  times?: TimeSignature[];
  options?: number;
  /** `fits` only: show the bar as notation with its time signature hidden, not as a list in words. Default false. */
  showBar?: boolean;
}

export const DEFAULT_TIMES: TimeSignature[] = [
  { beats: 2, beatUnit: 4 },
  { beats: 3, beatUnit: 4 },
  { beats: 4, beatUnit: 4 },
];

/** Most notes a listed or old-style bar may have, so the prompt stays short in both terminologies. */
export const MAX_LISTED = 5;
/** Most notes of a bar drawn for a Grade 2 or 3 time signature when it is shown as notation. */
const MAX_SHOWN = 16;

export const isCrotchetTime = (t: TimeSignature): boolean => t.beatUnit === 4;

/**
 * Pairs (big, small) from the pool whose lengths are in a ratio of 2 to 8. `small` is plain (the question counts
 * plain notes); `big` may be dotted.
 */
export function exchangePairs(values: Duration[]): { big: Duration; small: Duration; ratio: number }[] {
  const out: { big: Duration; small: Duration; ratio: number }[] = [];
  for (const big of values) {
    for (const small of values) {
      if (small.dots !== 0) continue;
      const ratio = crotchetBeats(big) / crotchetBeats(small);
      if (Number.isInteger(ratio) && ratio >= 2 && ratio <= 8) out.push({ big, small, ratio });
    }
  }
  return out;
}

/**
 * The bar of a `fits` question. x/4 times draw exactly as before (at most five notes, any grouping). Other times
 * also need a cleanly grouped bar, and a bar shown as notation may have more notes because nothing is listed.
 * Null when 50 attempts find none.
 */
export function fitsBar(rng: Rng, time: TimeSignature, values: Duration[], showBar: boolean): Bar | null {
  const old = isCrotchetTime(time) && time.beats >= 2 && time.beats <= 4;
  const cap = old || !showBar ? MAX_LISTED : MAX_SHOWN;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const built = buildBars(rng, time, values, 1)?.[0] ?? null;
    if (built && built.events.length <= cap && (old || barIsClean(built, time))) return built;
  }
  return null;
}

export const paramsSchema: z.ZodType<CountBeatsParams> = z
  .strictObject({
    ask: z.enum(['dotted', 'tie', 'exchange', 'fits', 'meaning', 'metre']).default('dotted'),
    values: durationListSchema(1, 5).default([D('crotchet'), D('minim'), D('quaver')]),
    times: z.array(gradeTimeSchema).min(1).max(10).default(DEFAULT_TIMES),
    options: z.number().int().min(2).max(4).optional(),
    showBar: z.boolean().default(false),
  })
  .superRefine((p, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    if (new Set(p.values.map((v) => `${v.value}.${v.dots}`)).size !== p.values.length) issue('values', 'Values must all be different');
    if (p.ask === 'dotted') {
      for (const v of p.values) {
        if (v.dots !== 0) issue('values', 'For `dotted`, give plain values: the question adds the dot');
        else if (!isQuarterBeat({ value: v.value, dots: 1 })) issue('values', 'That value with a dot is not a whole number of quarter beats');
      }
    } else if (p.ask === 'exchange') {
      if (p.values.length < 2) issue('values', 'This question needs at least two values');
      for (const v of p.values) {
        if (!isEighthBeat(v)) issue('values', 'Lengths must be a whole number of eighth beats');
      }
    } else {
      if (p.values.length < 2) issue('values', 'This question needs at least two values');
      for (const v of p.values) {
        if (v.dots !== 0) issue('values', 'Give plain values (no dots) for this question');
        if (!isQuarterBeat(v)) issue('values', 'Lengths must be a whole number of quarter beats');
      }
    }
    if (p.ask === 'exchange' && exchangePairs(p.values).length === 0) issue('values', '`exchange` needs two values in a ratio of 2 to 8');
    if (p.ask === 'fits') {
      if (!p.showBar && p.values.some((v) => crotchetBeats(v) < 0.5)) issue('values', '`fits` lists the notes in words, so use crotchets, quavers and longer (or set `showBar`)');
      if (!p.values.some((v) => crotchetBeats(v) <= 1)) issue('values', '`fits` needs a value of a crotchet or shorter');
    }
    if (p.ask === 'tie' && (p.options ?? 3) > 3) issue('options', '`tie` has at most 3 options');
    if (p.ask === 'exchange' && (p.options ?? 3) > 3) issue('options', '`exchange` has at most 3 options');
    if (p.ask === 'fits' || p.ask === 'meaning') {
      if (p.times.length < 2 || p.times.length > 3) issue('times', 'Give 2 or 3 time signatures');
      if (p.ask === 'fits') {
        const lengths = p.times.map((t) => {
          const l = rhythm.barLength(t);
          return `${l.n}/${l.d}`;
        });
        if (new Set(lengths).size !== p.times.length) issue('times', 'The time signatures must have different bar lengths');
        // A time that old params could not use must be able to build a bar from these values.
        for (const t of p.times) {
          // Ten fixed seeds: a pool that only sometimes finds a bar would fail on a learner's draw.
          const stuck = Array.from({ length: 10 }, (_, i) => i).some((i) => fitsBar(createRng(20261210 + i), t, p.values, p.showBar) === null);
          if (!(isCrotchetTime(t) && t.beats >= 2 && t.beats <= 4) && stuck) {
            issue('values', `These values cannot build a cleanly grouped bar of ${t.beats}/${t.beatUnit} that is short enough`);
          }
        }
      } else if (p.times.some((t, i) => p.times.findIndex((u) => sameTime(u, t)) !== i)) {
        issue('times', 'The time signatures must all be different');
      }
    }
    if (p.ask === 'metre' && p.times.some((t, i) => p.times.findIndex((u) => sameTime(u, t)) !== i)) {
      issue('times', 'The time signatures must all be different');
    }
  });
