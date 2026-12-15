import { z } from 'zod';
import type { Duration, TimeSignature } from '@/engine/types';
import { canFillBar } from '../shared/bars';
import { gradeTimeSchema } from '../shared/bars-schema';
import { D, checkPool, durationListSchema } from '../shared/params';

/** docs/generators-grade-1.md 3.6 and docs/generators-grades-2-3.md 3.4 */
export interface SpotTheBarParams {
  time?: TimeSignature;
  values?: Duration[];
  bars?: number;
  fault?: 'short' | 'long' | 'either';
}

export const paramsSchema: z.ZodType<SpotTheBarParams> = z
  .strictObject({
    time: gradeTimeSchema.default({ beats: 4, beatUnit: 4 }),
    values: durationListSchema(2, 6).default([D('crotchet'), D('minim')]),
    bars: z.number().int().min(3).max(4).default(3),
    fault: z.enum(['short', 'long', 'either']).default('either'),
  })
  .superRefine((p, ctx) => {
    checkPool(p.values, ctx, 'values');
    if (!canFillBar(p.time, p.values)) {
      ctx.addIssue({ code: 'custom', path: ['values'], message: `These values cannot fill a clean bar of ${p.time.beats}/${p.time.beatUnit}` });
    }
  });
