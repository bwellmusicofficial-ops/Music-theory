import { z } from 'zod';
import { rhythm } from '@/engine/rhythm';
import type { Duration, TimeSignature } from '@/engine/types';
import { plainDurationSchema } from '@/lesson/questions/face-view/face-schema';
import { isQuarterBeat, lengthOf } from '../shared/bars';
import { gradeTimeSchema } from '../shared/bars-schema';
import { D, checkPool, durationListSchema } from '../shared/params';
import { isCountable } from '../shared/value-text';

/** docs/generators-grade-1.md 3.2 and docs/generators-grades-2-3.md 4.4 */
export interface MatchNoteValuesParams {
  kind?: 'note' | 'rest';
  /** May include the breve; eighth-beat values (demisemiquaver, dotted semiquaver) with `name` or `count`. */
  values?: Duration[];
  match?: 'beats' | 'name' | 'count';
  /** `count` only: the unit the lengths are counted in. Plain, and shorter than every value. */
  unit?: Duration;
  /** `beats` only: the time whose beat is counted. Default 4/4. */
  time?: TimeSignature;
}

/** The count of `unit` that lasts as long as `d`, or null when it is not a whole number. */
export function countOf(d: Duration, unit: Duration): number | null {
  const a = lengthOf(d);
  const b = lengthOf(unit);
  const k = (a.n * b.d) / (a.d * b.n);
  return Number.isInteger(k) ? k : null;
}

export const paramsSchema: z.ZodType<MatchNoteValuesParams> = z
  .strictObject({
    kind: z.enum(['note', 'rest']).default('note'),
    values: durationListSchema(3, 5).default([D('crotchet'), D('minim'), D('semibreve')]),
    match: z.enum(['beats', 'name', 'count']).default('beats'),
    unit: plainDurationSchema.optional(),
    time: gradeTimeSchema.optional(),
  })
  .superRefine((p, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    checkPool(p.values, ctx, 'values', { rest: p.kind === 'rest', eighths: true });
    if (p.match === 'beats') {
      const time = p.time ?? { beats: 4, beatUnit: 4 };
      if (p.values.some((v) => !isQuarterBeat(v) || !isCountable(v, time))) {
        issue('values', '`beats` cannot match a length that is an eighth of a beat or less: use `name` or `count`');
      }
    }
    if (p.match !== 'beats' && p.time !== undefined) issue('time', '`time` is for `beats` only');
    if (p.match !== 'count' && p.unit !== undefined) issue('unit', '`unit` is for `count` only');
    if (p.match === 'count') {
      if (p.unit === undefined) {
        issue('unit', '`count` needs a `unit`');
      } else {
        const unit = p.unit;
        if (unit.dots !== 0) issue('unit', 'The unit must be a plain note value');
        p.values.forEach((v, i) => {
          const k = countOf(v, unit);
          if (rhythm.compareFractions(lengthOf(unit), lengthOf(v)) >= 0) {
            ctx.addIssue({ code: 'custom', path: ['values', i], message: 'The unit must be shorter than every value' });
          } else if (k === null || k < 2 || k > 16) {
            ctx.addIssue({ code: 'custom', path: ['values', i], message: 'Each value must last a whole number of units, from 2 to 16' });
          }
        });
      }
    }
  });
