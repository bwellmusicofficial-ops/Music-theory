import { z } from 'zod';
import { pitch } from '@/engine/pitch';
import { checkKeys, checkNoRepeats, clefChoiceSchema, keyListSchema, type KeySpec } from '../shared/params';
import { scaleType, toKey } from '../shared/pitch-utils';
import { attemptRate } from './melody';

/** docs/generators-grades-2-3.md 2.5 */
export interface NeedsAccidentalParams {
  /** Keys with at least one sharp or flat in the written melody. Default D, F, A major. */
  keys?: KeySpec[];
  /** Form of a minor key. A melodic tune needs a direction, so only natural and harmonic. Default ['harmonic']. */
  forms?: ('natural' | 'harmonic')[];
  /** 'event': tap each note that needs a sign; 'bar': tap each bar that needs none. Default 'event'. */
  select?: 'event' | 'bar';
  clef?: 'treble' | 'bass';
  /** 2 to 4, default 3 ('bar' needs at least 3). */
  bars?: number;
}

/** `generate` allows 1000 attempts; below this share of accepted attempts it would sometimes give up. */
const MIN_ATTEMPT_RATE = 0.01;

export const DEFAULT_KEYS: KeySpec[] = ['D', 'F', 'A'];

export const paramsSchema: z.ZodType<NeedsAccidentalParams> = z
  .strictObject({
    keys: keyListSchema.default(DEFAULT_KEYS),
    forms: z.array(z.enum(['natural', 'harmonic'])).min(1).max(2).default(['harmonic']),
    select: z.enum(['event', 'bar']).default('event'),
    clef: clefChoiceSchema.default('treble'),
    bars: z.number().int().min(2).max(4).default(3),
  })
  .superRefine((p, ctx) => {
    checkKeys(p.keys, ctx);
    checkNoRepeats(p.forms, ctx, 'forms');
    if (p.select === 'bar' && p.bars < 3) ctx.addIssue({ code: 'custom', path: ['bars'], message: '`select: "bar"` needs at least 3 bars' });
    p.keys.forEach((spec, i) => {
      const key = toKey(spec);
      const forms = key.mode === 'minor' ? p.forms : (['harmonic'] as const);
      for (const form of forms) {
        const sharpOrFlat = pitch.scale(key.tonic, scaleType(key, form), 4).some((n) => n.accidental !== 0);
        const name = `${pitch.keyName(key)}${key.mode === 'minor' ? ` (${form})` : ''}`;
        if (!sharpOrFlat) {
          ctx.addIssue({ code: 'custom', path: ['keys', i], message: `${name} has no sharps or flats to find` });
        } else if (attemptRate(key, form, p.select, p.bars) < MIN_ATTEMPT_RATE) {
          // Keys with most notes signed cannot give a bar with none (or few enough signs to tap) except by luck.
          ctx.addIssue({ code: 'custom', path: ['keys', i], message: `${name} cannot make a reliable melody with select "${p.select}" and ${p.bars} bars: use fewer bars or another key` });
        }
      }
    });
  });
