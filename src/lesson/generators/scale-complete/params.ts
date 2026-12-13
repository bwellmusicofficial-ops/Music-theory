import { z } from 'zod';
import { GRADE_1_TONICS, checkKeys, checkNoRepeats, keyListSchema, minorFormsSchema, type KeySpec, type MinorForm } from '../shared/params';
import { toKey } from '../shared/pitch-utils';

/** docs/generators-grades-2-3.md 6.6 */
export interface ScaleCompleteParams {
  /** A letter is that major key; an object is any key (at most four sharps or flats). Default C, G, D, F. */
  keys?: KeySpec[];
  /** Form of a minor key. Default ['harmonic']. */
  forms?: MinorForm[];
  /** Default 'up'. */
  direction?: 'up' | 'down' | 'either';
  /** 'key': the key signature is drawn. 'accidentals': C major drawn, every sign written beside its note. Default 'key' (ruling 12: either). */
  signature?: 'key' | 'accidentals';
  clef?: 'treble' | 'bass';
  /** A number 1 to 6: that many notes blank, never the tonics. 'raised': the raised 6th and 7th of a minor key. Default 2. */
  blanks?: number | 'raised';
}

export const paramsSchema: z.ZodType<ScaleCompleteParams> = z
  .strictObject({
    keys: keyListSchema.default(GRADE_1_TONICS),
    forms: minorFormsSchema.default(['harmonic']),
    direction: z.enum(['up', 'down', 'either']).default('up'),
    signature: z.enum(['key', 'accidentals']).default('key'),
    clef: z.enum(['treble', 'bass']).default('treble'),
    blanks: z.union([z.number().int().min(1).max(6), z.literal('raised')]).default(2),
  })
  .superRefine((p, ctx) => {
    checkKeys(p.keys, ctx);
    checkNoRepeats(p.forms, ctx, 'forms');
    if (p.blanks === 'raised') {
      if (!p.keys.every((k) => toKey(k).mode === 'minor')) {
        ctx.addIssue({ code: 'custom', path: ['blanks'], message: '`blanks: "raised"` needs every key to be a minor key' });
      }
      if (p.forms.some((f) => f === 'natural')) {
        ctx.addIssue({ code: 'custom', path: ['forms'], message: 'The natural minor has no raised note: use harmonic or melodic with `blanks: "raised"`' });
      }
      if (p.direction !== 'up') {
        ctx.addIssue({ code: 'custom', path: ['direction'], message: '`blanks: "raised"` needs `direction: "up"`: the melodic minor has no raised note going down' });
      }
    }
  });
