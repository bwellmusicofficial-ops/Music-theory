import { z } from 'zod';
import { createRng } from '@/engine/rng';
import type { Bar, Duration, Rng, TimeSignature } from '@/engine/types';
import { barIsClean, buildBars, canFillBar, isGradeTime } from '../shared/bars';
import { gradeTimeSchema } from '../shared/bars-schema';
import { D, checkPool, durationListSchema } from '../shared/params';

/** docs/generators-grade-1.md 3.21 and docs/generators-grades-2-3.md 3.5 */
export interface PlaceBarLinesParams {
  time?: TimeSignature;
  values?: Duration[];
  bars?: number;
  melody?: 'rhythm' | 'tune';
}

/** Attempts to find a passage. A long bar (12/8) rarely fits in 12 notes, so the limit is generous; old params that succeeded draw as before. */
export const ATTEMPTS = 400;

const sameBar = (a: Bar, b: Bar): boolean => JSON.stringify(a.events) === JSON.stringify(b.events);

/**
 * Rng calls, per attempt: the bars (one pick per note). A passage has 4 to 12 notes, no two bars next to each other
 * the same, and every bar cleanly grouped. Null when no attempt succeeds.
 */
export function findBars(rng: Rng, time: TimeSignature, values: Duration[], barCount: number): Bar[] | null {
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const bars = buildBars(rng, time, values, barCount);
    if (!bars) continue;
    const events = bars.reduce((sum, bar) => sum + bar.events.length, 0);
    if (events < 4 || events > 12) continue;
    if (bars.some((bar, i) => i > 0 && sameBar(bar, bars[i - 1]!))) continue;
    if (!bars.every((bar) => barIsClean(bar, time))) continue;
    return bars;
  }
  return null;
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
    } else if (isGradeTime(p.time) && !Array.from({ length: 8 }, (_, seed) => findBars(createRng(seed), p.time, p.values, p.bars)).every(Boolean)) {
      // Long bars with short values give too many notes: refuse params that would often fail when a question is drawn.
      ctx.addIssue({ code: 'custom', path: ['bars'], message: `These values and bars rarely make a passage of 4 to 12 notes in ${p.time.beats}/${p.time.beatUnit}: use fewer bars or longer values` });
    }
  });
