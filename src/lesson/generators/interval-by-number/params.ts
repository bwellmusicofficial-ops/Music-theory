import { z } from 'zod';
import { GRADE_1_TONICS, checkKeys, checkNoRepeats, keyListSchema, minorFormsSchema, type KeySpec, type MinorForm } from '../shared/params';

/** docs/generators-grade-1.md 3.16, extended by docs/generators-grades-2-3.md 6.1 */
export interface IntervalByNumberParams {
  /** A letter is that major key; an object is any key (at most four sharps or flats). Default C, G, D, F. */
  keys?: KeySpec[];
  numbers?: number[];
  clef?: 'treble' | 'bass';
  options?: number;
  /** The form whose notes a minor key uses for its 6th and 7th. Default ['harmonic']. */
  forms?: MinorForm[];
}

export const paramsSchema: z.ZodType<IntervalByNumberParams> = z
  .strictObject({
    keys: keyListSchema.default(GRADE_1_TONICS),
    numbers: z.array(z.number().int().min(2).max(8)).min(1).max(7).default([2, 3, 4, 5, 6, 7, 8]),
    clef: z.enum(['treble', 'bass']).default('treble'),
    options: z.number().int().min(2).max(4).default(3),
    forms: minorFormsSchema.default(['harmonic']),
  })
  .superRefine((p, ctx) => {
    checkKeys(p.keys, ctx);
    checkNoRepeats(p.numbers, ctx, 'numbers');
    checkNoRepeats(p.forms, ctx, 'forms');
  });
