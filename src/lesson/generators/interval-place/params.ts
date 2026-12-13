import { z } from 'zod';
import { GRADE_1_TONICS, checkKeys, checkNoRepeats, keyListSchema, minorFormsSchema, type KeySpec, type MinorForm } from '../shared/params';

/** docs/generators-grade-1.md 3.17, extended by docs/generators-grades-2-3.md 6.2 */
export interface IntervalPlaceParams {
  /** A letter is that major key; an object is any key (at most four sharps or flats). Default C, G, D, F. */
  keys?: KeySpec[];
  numbers?: number[];
  clef?: 'treble' | 'bass';
  /** The form a minor key's note is asked in (the prompt names it). Default ['harmonic']. */
  forms?: MinorForm[];
}

export const paramsSchema: z.ZodType<IntervalPlaceParams> = z
  .strictObject({
    keys: keyListSchema.default(GRADE_1_TONICS),
    numbers: z.array(z.number().int().min(2).max(7)).min(1).max(6).default([2, 3, 4, 5, 6, 7]),
    clef: z.enum(['treble', 'bass']).default('treble'),
    forms: minorFormsSchema.default(['harmonic']),
  })
  .superRefine((p, ctx) => {
    checkKeys(p.keys, ctx);
    checkNoRepeats(p.numbers, ctx, 'numbers');
    checkNoRepeats(p.forms, ctx, 'forms');
  });
