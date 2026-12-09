import { z } from 'zod';
import type { Duration, TimeSignature } from '@/engine/types';
import { canFillBar, gradeTimeSchema } from '../shared/bars';
import { D, checkPool, durationListSchema } from '../shared/params';

/** docs/generators-grade-1.md 3.21 and docs/generators-grades-2-3.md 3.5 */
export interface PlaceBarLinesParams {
  time?: TimeSignature;
  values?: Duration[];
  bars?: number;
  melody?: 'rhythm' | 'tune';
}

export const paramsSchema: z.ZodType<PlaceBarLinesParams> = z
  .strictObject({
    time: gradeTimeSchema.default({ beats: 4, beatUnit: 4 }),
    values: durationListSchema(2, 6).default([D('crotchet'), D('minim')]),
    bars: z.number().int().min(2).max(3).default(3),
    melody: z.enum(['rhythm', 'tune']).default('rhythm'),
  })
  .superRefine((p, ctx) => {
    checkPool(p.values, ctx, 'values');
    if (!canFillBar(p.time, p.values)) {
      ctx.addIssue({ code: 'custom', path: ['values'], message: `These values cannot fill a clean bar of ${p.time.beats}/${p.time.beatUnit}` });
    }
  });
