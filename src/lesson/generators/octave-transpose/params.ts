import { z } from 'zod';
import type { Duration } from '@/engine/types';
import { D, checkKeys, checkPool, keyListSchema, type KeySpec } from '../shared/params';
import { durationListSchema } from '../shared/params';

/** docs/generators-grades-2-3.md 5.5 */
export interface OctaveTransposeParams {
  /** The clef of the given melody. Default 'treble' (rewritten an octave lower in bass clef). */
  from?: 'treble' | 'bass' | 'either';
  /** 'choose' (multiple choice, the default) or 'write' (place-notes: write the melody an octave away). */
  answer?: 'choose' | 'write';
  /** Owner ruling 18: same-clef octaves are practice only, never in the mock. Default false. */
  sameClef?: boolean;
  /** The key of the melody. Default C major. */
  keys?: KeySpec[];
  /** Rhythm pool. Default crotchet, minim. */
  values?: Duration[];
  /** 1 or 2, default 2. */
  bars?: number;
  /** `choose` only, 2 to 4, default 3. */
  options?: number;
}

export const paramsSchema: z.ZodType<OctaveTransposeParams> = z
  .strictObject({
    from: z.enum(['treble', 'bass', 'either']).default('treble'),
    answer: z.enum(['choose', 'write']).default('choose'),
    sameClef: z.boolean().default(false),
    keys: keyListSchema.default(['C']),
    values: durationListSchema(1, 4).default([D('crotchet'), D('minim')]),
    bars: z.number().int().min(1).max(2).default(2),
    options: z.number().int().min(2).max(4).optional(),
  })
  .superRefine((p, ctx) => {
    checkKeys(p.keys, ctx);
    checkPool(p.values, ctx, 'values');
    if (p.answer === 'write' && p.options !== undefined) {
      ctx.addIssue({ code: 'custom', path: ['options'], message: '`answer: "write"` has no options to choose from: leave `options` out' });
    }
  });
