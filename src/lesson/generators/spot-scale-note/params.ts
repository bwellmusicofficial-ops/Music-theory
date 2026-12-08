import { z } from 'zod';
import { GRADE_1_TONICS, checkKeys, checkNoRepeats, keyListSchema, minorFormsSchema, type KeySpec, type MinorForm } from '../shared/params';

export type ScaleFault = 'wrong-letter' | 'missing-sign' | 'extra-sign';

/** docs/generators-grade-1.md 3.15, extended by docs/generators-grades-2-3.md 2.2 */
export interface SpotScaleNoteParams {
  keys?: KeySpec[];
  faults?: ScaleFault[];
  clef?: 'treble' | 'bass';
  /** Form of a minor key. Default ['harmonic']. */
  forms?: MinorForm[];
  /** Default 'up'. */
  direction?: 'up' | 'down' | 'either';
  /** 'key': the key signature is drawn. 'accidentals': no key signature, every sharp or flat written beside its note. Default 'key'. */
  signature?: 'key' | 'accidentals';
  /** 1: spot-mistake. 2: find-in-passage, tap both. Default 1. */
  wrongNotes?: 1 | 2;
}

export const paramsSchema: z.ZodType<SpotScaleNoteParams> = z
  .strictObject({
    keys: keyListSchema.default(GRADE_1_TONICS),
    faults: z.array(z.enum(['wrong-letter', 'missing-sign', 'extra-sign'])).min(1).max(3).default(['wrong-letter', 'missing-sign']),
    clef: z.enum(['treble', 'bass']).default('treble'),
    forms: minorFormsSchema.default(['harmonic']),
    direction: z.enum(['up', 'down', 'either']).default('up'),
    signature: z.enum(['key', 'accidentals']).default('key'),
    wrongNotes: z.union([z.literal(1), z.literal(2)]).default(1),
  })
  .superRefine((p, ctx) => {
    checkKeys(p.keys, ctx);
    checkNoRepeats(p.faults, ctx, 'faults');
    checkNoRepeats(p.forms, ctx, 'forms');
  });
