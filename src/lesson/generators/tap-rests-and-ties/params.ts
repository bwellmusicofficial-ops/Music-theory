import { z } from 'zod';
import type { Duration, TimeSignature } from '@/engine/types';
import { canFillBar, isCompound, type Candidate } from '../shared/bars';
import { gradeTimeSchema } from '../shared/bars-schema';
import { durationListSchema } from '../shared/params';

/** docs/generators-grade-1.md 3.7 and docs/generators-grades-2-3.md 3.2 */
export interface TapRestsAndTiesParams {
  /** 2/4, 3/4, 4/4, 2/2, 3/2, 4/2, 3/8, 6/8, 9/8 or 12/8. */
  time: TimeSignature;
  values: Duration[];
  /** Compound time may include the dotted crotchet rest (a silent beat); no other dotted rest. */
  rests?: Duration[];
  ties?: boolean;
  bars: number;
  /** Felt beats per minute, 50 to 120 (compound time 50 to 66: owner ruling 16). */
  bpm: number;
  showNotation?: boolean;
  listenFirst?: boolean;
}

const COMPOUND_BPM = { min: 50, max: 66 };

export const paramsSchema: z.ZodType<TapRestsAndTiesParams> = z
  .strictObject({
    time: gradeTimeSchema,
    values: durationListSchema(1, 4),
    rests: durationListSchema(0, 3).default([]),
    ties: z.boolean().default(false),
    bars: z.number().int().min(1).max(4),
    bpm: z.number().int().min(50).max(120),
    showNotation: z.boolean().default(true),
    listenFirst: z.boolean().default(false),
  })
  .superRefine((p, ctx) => {
    let problems = 0;
    const issue = (path: string, message: string) => {
      problems += 1;
      ctx.addIssue({ code: 'custom', path: [path], message });
    };
    if (p.rests.length === 0 && !p.ties) issue('rests', 'Give `rests`, or turn `ties` on; use tap-note-values otherwise');
    const compound = isCompound(p.time);
    // Owner ruling 5: no dotted rests in simple time. In compound time only the dotted crotchet rest, a silent beat.
    if (p.rests.some((r) => r.dots !== 0 && !(compound && r.value === 'crotchet' && r.dots === 1))) {
      issue('rests', compound ? 'The only dotted rest is the dotted crotchet rest, a silent beat' : 'Rests are not dotted at this grade');
    }
    if ([...p.values, ...p.rests].some((d) => d.value === 'breve' || d.value === 'demisemiquaver')) {
      issue('values', 'The breve and the demisemiquaver are read, never tapped (owner rulings 2 and 16)');
    }
    if (p.ties && p.bars < 2) issue('bars', 'A tie across a bar line needs at least 2 bars');
    if (!p.showNotation && !p.listenFirst) issue('showNotation', 'At least one of `showNotation` and `listenFirst` must be true');
    if (compound && (p.bpm < COMPOUND_BPM.min || p.bpm > COMPOUND_BPM.max)) {
      issue('bpm', `Compound time is tapped at ${COMPOUND_BPM.min} to ${COMPOUND_BPM.max} dotted crotchet beats a minute (owner ruling 16)`);
    }
    if (problems === 0) {
      const rests: Candidate[] = p.rests.map((duration) => ({ kind: 'rest', duration }));
      if (!canFillBar(p.time, p.values, rests)) issue('values', `These values cannot fill a clean bar of ${p.time.beats}/${p.time.beatUnit}`);
    }
  });
