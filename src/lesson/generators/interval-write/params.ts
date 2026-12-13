import { z } from 'zod';
import { GRADE_1_TONICS, checkKeys, checkNoRepeats, keyListSchema, minorFormsSchema, type KeySpec, type MinorForm } from '../shared/params';

/** docs/generators-grades-2-3.md 6.4 */
export interface IntervalWriteParams {
  /** A letter is that major key; an object is any key (at most four sharps or flats). Default C, G, D, F. */
  keys?: KeySpec[];
  /** 'number' (Grade 2) or 'quality' (Grade 3). Default 'number'. */
  by?: 'number' | 'quality';
  /** 2 to 8, default all. */
  numbers?: number[];
  /** `by: 'quality'` in a minor key: which forms' 6ths and 7ths may be asked. Default all three. */
  forms?: MinorForm[];
  clef?: 'treble' | 'bass';
  /** 'melodic': the tonic then the upper note; 'harmonic': both as one chord. Default 'melodic'. */
  shape?: 'melodic' | 'harmonic';
  /** The key signature is drawn, or C major with the signs written beside the notes. Default 'key'. */
  signature?: 'key' | 'accidentals';
}

export const paramsSchema: z.ZodType<IntervalWriteParams> = z
  .strictObject({
    keys: keyListSchema.default(GRADE_1_TONICS),
    by: z.enum(['number', 'quality']).default('number'),
    numbers: z.array(z.number().int().min(2).max(8)).min(1).max(7).default([2, 3, 4, 5, 6, 7, 8]),
    forms: minorFormsSchema.default(['harmonic', 'natural', 'melodic']),
    clef: z.enum(['treble', 'bass']).default('treble'),
    shape: z.enum(['melodic', 'harmonic']).default('melodic'),
    signature: z.enum(['key', 'accidentals']).default('key'),
  })
  .superRefine((p, ctx) => {
    checkKeys(p.keys, ctx);
    checkNoRepeats(p.numbers, ctx, 'numbers');
    checkNoRepeats(p.forms, ctx, 'forms');
  });
