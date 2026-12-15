import { z } from 'zod';
import type { Duration, TimeSignature } from '@/engine/types';
import { isQuarterBeat } from '../shared/bars';
import { gradeTimeSchema } from '../shared/bars-schema';
import { D, checkPool, durationListSchema } from '../shared/params';
import { isCountable } from '../shared/value-text';

/** docs/generators-grade-1.md 3.1 and docs/generators-grades-2-3.md 4.3 */
export interface ChooseNoteValueParams {
  kind?: 'note' | 'rest';
  values?: Duration[];
  question?: 'name' | 'beats' | 'longer' | 'shorter' | 'whole-bar';
  options?: number;
  time?: TimeSignature;
}

export const paramsSchema: z.ZodType<ChooseNoteValueParams> = z
  .strictObject({
    kind: z.enum(['note', 'rest']).default('note'),
    values: durationListSchema(2, 6).default([D('crotchet'), D('minim')]),
    question: z.enum(['name', 'beats', 'longer', 'shorter', 'whole-bar']).default('name'),
    options: z.number().int().min(2).max(4).optional(),
    time: gradeTimeSchema.default({ beats: 4, beatUnit: 4 }),
  })
  .superRefine((p, ctx) => {
    checkPool(p.values, ctx, 'values', { rest: p.kind === 'rest', eighths: true });
    if (p.question === 'beats') {
      // The answer would read "lasts 1 demisemiquaver" (or "1 semiquaver" in 2/2): circular.
      p.values.forEach((v, i) => {
        if (!isQuarterBeat(v) || !isCountable(v, p.time)) {
          ctx.addIssue({ code: 'custom', path: ['values', i], message: '`beats` cannot ask about a length that is an eighth of a beat or less: use `name`, `longer` or `shorter`' });
        }
      });
    }
    if (p.question === 'whole-bar') {
      if (p.kind !== 'rest') ctx.addIssue({ code: 'custom', path: ['kind'], message: '`whole-bar` is a question about rests' });
    } else if (p.options !== undefined && p.options > p.values.length) {
      ctx.addIssue({ code: 'custom', path: ['options'], message: '`options` cannot exceed the number of `values`' });
    }
  });
