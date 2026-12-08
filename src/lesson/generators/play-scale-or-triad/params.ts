import { z } from 'zod';
import { GRADE_1_TONICS, checkKeys, checkNoRepeats, keyListSchema, minorFormsSchema, type KeySpec, type MinorForm } from '../shared/params';

/** docs/generators-grade-1.md 3.11, extended by docs/generators-grades-2-3.md 2.3 */
export interface PlayScaleOrTriadParams {
  ask: 'scale' | 'degree' | 'triad';
  keys?: KeySpec[];
  degrees?: number[];
  showLabels?: boolean;
  /** Form of a minor key (scale, degree). Default ['harmonic']. */
  forms?: MinorForm[];
  /** scale only. Default 'up'. */
  direction?: 'up' | 'down';
}

export const paramsSchema: z.ZodType<PlayScaleOrTriadParams> = z
  .strictObject({
    ask: z.enum(['scale', 'degree', 'triad']),
    keys: keyListSchema.default(GRADE_1_TONICS),
    degrees: z.array(z.number().int().min(2).max(8)).min(1).max(7).default([2, 3, 4, 5, 6, 7, 8]),
    showLabels: z.boolean().default(false),
    forms: minorFormsSchema.default(['harmonic']),
    direction: z.enum(['up', 'down']).optional(),
  })
  .superRefine((p, ctx) => {
    checkKeys(p.keys, ctx);
    checkNoRepeats(p.degrees, ctx, 'degrees');
    checkNoRepeats(p.forms, ctx, 'forms');
    if (p.direction === 'down' && p.ask !== 'scale') {
      ctx.addIssue({ code: 'custom', path: ['direction'], message: '`direction: "down"` is only for `ask: "scale"`' });
    }
  });
