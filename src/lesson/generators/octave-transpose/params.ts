import { z } from 'zod';
import type { Duration } from '@/engine/types';
import { D, checkKeys, checkPool, keyListSchema, type KeySpec } from '../shared/params';
import { durationListSchema } from '../shared/params';

/**
 * docs/generators-grades-2-3.md 5.5. `answer: 'write'` (place-notes) is not built yet: it waits
 * for the place-notes question type, so only 'choose' is accepted.
 */
export interface OctaveTransposeParams {
  /** The clef of the given melody. Default 'treble' (rewritten an octave lower in bass clef). */
  from?: 'treble' | 'bass' | 'either';
  answer?: 'choose';
  /** Owner ruling 18: same-clef octaves are practice only, never in the mock. Default false. */
  sameClef?: boolean;
  /** The key of the melody. Default C major. */
  keys?: KeySpec[];
  /** Rhythm pool. Default crotchet, minim. */
  values?: Duration[];
  /** 1 or 2, default 2. */
  bars?: number;
  /** 2 to 4, default 3. */
  options?: number;
}

export const paramsSchema: z.ZodType<OctaveTransposeParams> = z
  .strictObject({
    from: z.enum(['treble', 'bass', 'either']).default('treble'),
    answer: z.literal('choose').default('choose'),
    sameClef: z.boolean().default(false),
    keys: keyListSchema.default(['C']),
    values: durationListSchema(1, 4).default([D('crotchet'), D('minim')]),
    bars: z.number().int().min(1).max(2).default(2),
    options: z.number().int().min(2).max(4).default(3),
  })
  .superRefine((p, ctx) => {
    checkKeys(p.keys, ctx);
    checkPool(p.values, ctx, 'values');
  });
