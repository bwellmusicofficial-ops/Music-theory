import { z } from 'zod';
import type { Duration, TimeSignature } from '@/engine/types';
import { canFillBar, isCompound } from '../shared/bars';
import { gradeTimeSchema } from '../shared/bars-schema';
import { D, checkPool, durationListSchema } from '../shared/params';

/** docs/generators-grade-1.md 3.5 and docs/generators-grades-2-3.md 3.3 */
export interface CompleteTheBarParams {
  time?: TimeSignature;
  values?: Duration[];
  missing?: 'note' | 'rest';
  bars?: number;
  paletteSize?: number;
}

export const paramsSchema: z.ZodType<CompleteTheBarParams> = z
  .strictObject({
    time: gradeTimeSchema.default({ beats: 4, beatUnit: 4 }),
    values: durationListSchema(3, 6).default([D('crotchet'), D('minim'), D('semibreve')]),
    missing: z.enum(['note', 'rest']).default('note'),
    bars: z.number().int().min(1).max(3).default(2),
    paletteSize: z.number().int().min(2).max(4).default(3),
  })
  .superRefine((p, ctx) => {
    checkPool(p.values, ctx, 'values');
    // Owner ruling 5: no dotted rests in simple time. In compound time only the dotted crotchet rest (a silent beat).
    if (p.missing === 'rest') {
      p.values.forEach((v, i) => {
        const allowed = v.dots === 0 || (isCompound(p.time) && v.value === 'crotchet' && v.dots === 1);
        if (!allowed) ctx.addIssue({ code: 'custom', path: ['values', i], message: 'Rests are not dotted at this grade' });
      });
    }
    if (!canFillBar(p.time, p.values)) {
      ctx.addIssue({ code: 'custom', path: ['values'], message: `These values cannot fill a clean bar of ${p.time.beats}/${p.time.beatUnit}` });
    }
    if (p.paletteSize > p.values.length) {
      ctx.addIssue({ code: 'custom', path: ['paletteSize'], message: '`paletteSize` cannot exceed the number of `values`' });
    }
  });
