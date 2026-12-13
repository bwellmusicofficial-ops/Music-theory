import { z } from 'zod';
import { GRADE_1_TONICS, checkKeys, checkNoRepeats, keyListSchema, type KeySpec } from '../shared/params';

/** docs/generators-grades-2-3.md 6.5 */
export interface TriadCompleteParams {
  /** A letter is that major key; an object is any key (at most four sharps or flats). Default C, G, D, F. */
  keys?: KeySpec[];
  /** Which note(s) are blank; the root is always shown. Default ['third', 'fifth']. */
  missing?: ('third' | 'fifth' | 'both')[];
  clef?: 'treble' | 'bass';
  /** Default 'accidentals': no key signature, as the Grade 2 paper's "with accidentals". */
  signature?: 'key' | 'accidentals';
}

export const paramsSchema: z.ZodType<TriadCompleteParams> = z
  .strictObject({
    keys: keyListSchema.default(GRADE_1_TONICS),
    missing: z.array(z.enum(['third', 'fifth', 'both'])).min(1).max(3).default(['third', 'fifth']),
    clef: z.enum(['treble', 'bass']).default('treble'),
    signature: z.enum(['key', 'accidentals']).default('accidentals'),
  })
  .superRefine((p, ctx) => {
    checkKeys(p.keys, ctx);
    checkNoRepeats(p.missing, ctx, 'missing');
  });
