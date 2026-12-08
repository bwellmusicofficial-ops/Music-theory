import { z } from 'zod';
import { checkKeys, checkNoRepeats, keyListSchema, minorFormsSchema, type KeySpec, type MinorForm } from '../shared/params';
import { toKey } from '../shared/pitch-utils';

/** docs/generators-grade-1.md 3.12, extended by docs/generators-grades-2-3.md 2.4 */
export interface ToneOrSemitoneParams {
  source?: 'keyboard' | 'major-scale' | 'minor-scale';
  /** major-scale: major keys (letters or objects); minor-scale: minor key objects (required). Default C, G, D, F. */
  keys?: KeySpec[];
  /** minor-scale only. Default ['harmonic']. */
  forms?: MinorForm[];
}

export const paramsSchema: z.ZodType<ToneOrSemitoneParams> = z
  .strictObject({
    source: z.enum(['keyboard', 'major-scale', 'minor-scale']).default('keyboard'),
    // No default here: a minor-scale question must name its keys, so "not given" has to stay visible.
    keys: keyListSchema.optional(),
    forms: minorFormsSchema.default(['harmonic']),
  })
  .superRefine((p, ctx) => {
    if (p.keys) checkKeys(p.keys, ctx);
    checkNoRepeats(p.forms, ctx, 'forms');
    if (p.source === 'minor-scale') {
      if (!p.keys) ctx.addIssue({ code: 'custom', path: ['keys'], message: 'A minor-scale question needs `keys`' });
      else if (p.keys.some((k) => toKey(k).mode !== 'minor')) ctx.addIssue({ code: 'custom', path: ['keys'], message: 'Every key of a minor-scale question must be minor' });
    }
    if (p.source === 'major-scale' && p.keys?.some((k) => toKey(k).mode !== 'major')) {
      ctx.addIssue({ code: 'custom', path: ['keys'], message: 'Every key of a major-scale question must be major' });
    }
  });
