import { z } from 'zod';
import { GRADE_1_TONICS, checkKeys, checkNoRepeats, keyListSchema, minorFormsSchema, type KeySpec, type MinorForm } from '../shared/params';

/** docs/generators-grades-2-3.md 6.3 */
export interface IntervalQualityParams {
  /** A letter is that major key; an object is any key (at most four sharps or flats). Default C, G, D, F. */
  keys?: KeySpec[];
  /** 2 to 8, default all. */
  numbers?: number[];
  /** Forms a minor key may use for its 6th and 7th. Default all three. */
  forms?: MinorForm[];
  clef?: 'treble' | 'bass';
  /** 'type': perfect, major or minor. 'full': type and number. Default 'type'. */
  ask?: 'type' | 'full';
  /** 'full' only, 2 to 4, default 3. */
  options?: number;
}

export const paramsSchema: z.ZodType<IntervalQualityParams> = z
  .strictObject({
    keys: keyListSchema.default(GRADE_1_TONICS),
    numbers: z.array(z.number().int().min(2).max(8)).min(1).max(7).default([2, 3, 4, 5, 6, 7, 8]),
    forms: minorFormsSchema.default(['harmonic', 'natural', 'melodic']),
    clef: z.enum(['treble', 'bass']).default('treble'),
    ask: z.enum(['type', 'full']).default('type'),
    options: z.number().int().min(2).max(4).optional(),
  })
  .superRefine((p, ctx) => {
    checkKeys(p.keys, ctx);
    checkNoRepeats(p.numbers, ctx, 'numbers');
    checkNoRepeats(p.forms, ctx, 'forms');
    if (p.ask === 'type' && p.options !== undefined) {
      ctx.addIssue({ code: 'custom', path: ['options'], message: '`options` is for `ask: "full"`: the type question always offers perfect, major and minor' });
    }
  });
