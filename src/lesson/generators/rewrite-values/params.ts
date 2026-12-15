import { z } from 'zod';
import type { Duration, TimeSignature } from '@/engine/types';
import { createRng } from '@/engine/rng';
import { sameTime } from '../shared/bars';
import { gradeTimeSchema } from '../shared/bars-schema';
import { D, checkPool, durationListSchema } from '../shared/params';
import { buildCase, pairedTime, scaleValue, sourcesFor, timeText, type Direction } from './rewrite';

/** docs/generators-grades-2-3.md 4.6 */
export interface RewriteValuesParams {
  /** Default 'half'. */
  direction?: Direction;
  /** 'rhythm': choose the rewritten bar. 'time': choose its time signature. Default 'rhythm'. */
  ask?: 'rhythm' | 'time';
  /** Source signatures to draw from. Default every source the direction allows. */
  times?: TimeSignature[];
  /** Pool for the source bar. Default crotchet, quaver, minim, dotted crotchet. */
  values?: Duration[];
  /**
   * 2 to 4, default 3. A most: when a source has fewer wrong signatures (`ask: 'time'`) or fewer wrong bars
   * (`ask: 'rhythm'`) to offer, the question shows fewer options.
   */
  options?: number;
}

export const DEFAULT_VALUES: Duration[] = [D('crotchet'), D('quaver'), D('minim'), D('crotchet', 1)];

export const paramsSchema: z.ZodType<RewriteValuesParams> = z
  .strictObject({
    direction: z.enum(['half', 'double']).default('half'),
    ask: z.enum(['rhythm', 'time']).default('rhythm'),
    times: z.array(gradeTimeSchema).min(1).max(4).optional(),
    values: durationListSchema(2, 6).default(DEFAULT_VALUES),
    options: z.number().int().min(2).max(4).default(3),
  })
  .superRefine((p, ctx) => {
    let bad = false;
    const issue = (path: string, message: string) => {
      bad = true;
      ctx.addIssue({ code: 'custom', path: [path], message });
    };
    checkPool(p.values, ctx, 'values', { eighths: true });
    p.values.forEach((v, i) => {
      if (scaleValue(v, p.direction) === null) {
        bad = true;
        ctx.addIssue({ code: 'custom', path: ['values', i], message: `That value cannot be written ${p.direction === 'half' ? 'half as long' : 'twice as long'}: it would go past the demisemiquaver or the breve` });
      }
    });
    const sources = sourcesFor(p.direction);
    const times = p.times ?? sources;
    if (times.some((t, i) => times.findIndex((u) => sameTime(u, t)) !== i)) issue('times', 'The time signatures must all be different');
    for (const t of times) {
      if (pairedTime(t, p.direction) === null) {
        issue('times', `${timeText(t)} cannot be rewritten ${p.direction}. Use ${sources.map(timeText).join(', ')}`);
      }
    }
    if (bad) return;
    // Every source must be able to build a bar that suits the question.
    for (const t of times) {
      // Ten fixed seeds: a pool that only sometimes finds a bar would fail on a learner's draw.
      const stuck = Array.from({ length: 10 }, (_, i) => i).some((i) => buildCase(createRng(20261210 + i), p.direction, [t], p.values, p.ask === 'rhythm' ? 1 : 0) === null);
      if (stuck) {
        issue('values', `These values cannot build a ${timeText(t)} bar of 3 to 6 notes that rewrites cleanly${p.ask === 'rhythm' ? ' and has a wrong version to offer' : ''}`);
      }
    }
  });
