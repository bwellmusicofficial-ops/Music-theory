import { z } from 'zod';
import { TheoryError } from '@/engine/api';
import { rhythm } from '@/engine/rhythm';
import type { Bar, Duration, Rng, TimeSignature } from '@/engine/types';
import { plainDurationSchema } from '@/lesson/questions/face-view/face-schema';
import type { GeneratedQuestion, QuestionGenerator } from '@/lesson/contracts';
import { allowsTriplets, barIsClean, buildBar, canFillBar, gradeTimeSchema, isCompound, noteCandidates, sameDuration, tripletCandidate } from '../shared/bars';

/** docs/question-payloads.md 3.2 and docs/generators-grades-2-3.md 3.1 */
export interface TapNoteValuesParams {
  /** 2/4, 3/4, 4/4, 2/2, 3/2, 4/2, 3/8, 6/8, 9/8 or 12/8. */
  time: TimeSignature;
  /** Note values the rhythm may use. 1 to 6, all different, no tuplets, no breve, no demisemiquaver. */
  values: Duration[];
  /** Values that must each appear at least once. Each must also be in `values`. Default []. */
  require?: Duration[];
  /** Number of bars, 1 to 4. */
  bars: number;
  /** Felt beats per minute, 50 to 120 (compound time 50 to 66, triplets 72 or slower). */
  bpm: number;
  /** Passed through to the payload. Defaults: true, false. */
  showNotation?: boolean;
  listenFirst?: boolean;
  /** Allow quaver triplet groups (2/4, 3/4, 4/4 only). Default false. */
  triplets?: boolean;
  /** With `triplets`: at least one triplet group appears. Default true. */
  requireTriplet?: boolean;
}

/** Owner ruling 16: compound time is tapped at 50 to 66 dotted crotchet beats a minute, triplets at 72 or slower. */
const COMPOUND_BPM = { min: 50, max: 66 };
const MAX_TRIPLET_BPM = 72;

export const paramsSchema: z.ZodType<TapNoteValuesParams> = z
  .strictObject({
    time: gradeTimeSchema,
    values: z.array(plainDurationSchema).min(1).max(6),
    require: z.array(plainDurationSchema).default([]),
    bars: z.number().int().min(1).max(4),
    bpm: z.number().int().min(50).max(120),
    showNotation: z.boolean().default(true),
    listenFirst: z.boolean().default(false),
    triplets: z.boolean().default(false),
    requireTriplet: z.boolean().default(true),
  })
  .superRefine((params, ctx) => {
    let problems = 0;
    const issue = (path: (string | number)[], message: string) => {
      problems += 1;
      ctx.addIssue({ code: 'custom', path, message });
    };
    params.values.forEach((value, index) => {
      if (params.values.findIndex((other) => sameDuration(other, value)) !== index) {
        issue(['values', index], 'Note values must all be different');
      }
      if (value.value === 'breve') {
        issue(['values', index], 'The breve is shown with its rest, never tapped (owner ruling 2)');
      }
      if (value.value === 'demisemiquaver') {
        issue(['values', index], 'Demisemiquavers are read, never tapped (owner ruling 16)');
      }
    });
    params.require.forEach((value, index) => {
      if (!params.values.some((other) => sameDuration(other, value))) {
        issue(['require', index], 'Every required value must also be in `values`');
      }
    });
    if (!params.showNotation && !params.listenFirst) {
      issue(['showNotation'], 'At least one of `showNotation` and `listenFirst` must be true');
    }
    if (isCompound(params.time) && (params.bpm < COMPOUND_BPM.min || params.bpm > COMPOUND_BPM.max)) {
      issue(['bpm'], `Compound time is tapped at ${COMPOUND_BPM.min} to ${COMPOUND_BPM.max} dotted crotchet beats a minute (owner ruling 16)`);
    }
    if (params.triplets) {
      if (!allowsTriplets(params.time)) {
        issue(['triplets'], 'Quaver triplets are tapped in 2/4, 3/4 and 4/4 only');
      }
      if (params.bpm > MAX_TRIPLET_BPM) {
        issue(['bpm'], `Triplets are tapped at ${MAX_TRIPLET_BPM} beats a minute or slower (owner ruling 16)`);
      }
    } else if (params.requireTriplet === false) {
      issue(['requireTriplet'], '`requireTriplet` needs `triplets`');
    }
    if (problems === 0 && !canFillBar(params.time, params.values, params.triplets ? [tripletCandidate] : [])) {
      issue(['values'], `These values cannot fill a clean bar of ${params.time.beats}/${params.time.beatUnit}`);
    }
  });

const ATTEMPTS = 50;

/**
 * Per attempt: one `pick` per symbol (a triplet group is one symbol), bar after bar, from the allowed values in the
 * order of `values` and then the triplet group. The whole build is retried until `require` (and a triplet, when
 * asked for) are met and every bar is cleanly grouped. No other draws.
 */
function generate(params: TapNoteValuesParams, rng: Rng): GeneratedQuestion {
  const { time, values, bars: barCount, bpm } = params;
  const require = params.require ?? [];
  const showNotation = params.showNotation ?? true;
  const listenFirst = params.listenFirst ?? false;
  const triplets = params.triplets ?? false;
  const requireTriplet = triplets && (params.requireTriplet ?? true);
  const candidates = [...noteCandidates(values), ...(triplets ? [tripletCandidate] : [])];

  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const bars: Bar[] = [];
    for (let b = 0; b < barCount; b += 1) {
      const bar = buildBar(rng, time, candidates);
      if (!bar) break;
      bars.push(bar);
    }
    if (bars.length < barCount) continue;
    const used = bars.flatMap((bar) => bar.events);
    if (!require.every((needed) => used.some((event) => !event.duration.tuplet && sameDuration(event.duration, needed)))) continue;
    if (requireTriplet && !used.some((event) => event.duration.tuplet)) continue;
    if (!bars.every((bar) => barIsClean(bar, time))) continue;
    return {
      type: 'tap-rhythm',
      payload: { time, bars, bpm, countInBars: 1, showNotation, listenFirst },
    };
  }
  throw new TheoryError('tap-note-values could not build a rhythm from these params');
}

export const tapNoteValues: QuestionGenerator<TapNoteValuesParams> = {
  id: 'tap-note-values',
  paramsSchema,
  generate: (params, rng) => generate(params, rng),
};
