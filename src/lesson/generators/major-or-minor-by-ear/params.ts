import { z } from 'zod';
import { pitch } from '@/engine/pitch';
import type { PitchClass } from '@/engine/types';
import { pitchClassSchema } from '@/lesson/questions/face-view/face-schema';
import { checkKeys, checkNoRepeats, keyListSchema, minorFormsSchema, type KeySpec, type MinorForm } from '../shared/params';
import { scaleType } from '../shared/pitch-utils';

/** docs/generators-grades-2-3.md 2.6 */
export interface MajorOrMinorByEarParams {
  ask: 'scale' | 'triad' | 'melody' | 'interval' | 'perfect';
  /** scale, triad, interval, perfect: tonics in octave 4. Default C, D, E, F, G, A. */
  tonics?: PitchClass[];
  /** scale: the minor form heard. Default ['harmonic']. */
  forms?: MinorForm[];
  /** melody: keys. Default C, G, F major and A, E, D minor. */
  keys?: KeySpec[];
  /** interval: 2, 3, 6, 7. Default [3, 6]. */
  numbers?: (2 | 3 | 6 | 7)[];
  /** perfect: 4, 5, 8. Default [4, 5, 8]. */
  perfects?: (4 | 5 | 8)[];
  /** 40 to 160; default 90 (scale, melody), 60 (triad, interval, perfect). */
  bpm?: number;
}

export const DEFAULT_TONICS: PitchClass[] = (['C', 'D', 'E', 'F', 'G', 'A'] as const).map((letter) => ({ letter, accidental: 0 }));
export const DEFAULT_KEYS: KeySpec[] = [
  'C',
  'G',
  'F',
  { tonic: { letter: 'A', accidental: 0 }, mode: 'minor' },
  { tonic: { letter: 'E', accidental: 0 }, mode: 'minor' },
  { tonic: { letter: 'D', accidental: 0 }, mode: 'minor' },
];

const numberSchema = z.union([z.literal(2), z.literal(3), z.literal(6), z.literal(7)]);
const perfectSchema = z.union([z.literal(4), z.literal(5), z.literal(8)]);

export const paramsSchema: z.ZodType<MajorOrMinorByEarParams> = z
  .strictObject({
    ask: z.enum(['scale', 'triad', 'melody', 'interval', 'perfect']),
    tonics: z.array(pitchClassSchema).min(1).max(12).default(DEFAULT_TONICS),
    forms: minorFormsSchema.default(['harmonic']),
    keys: keyListSchema.default(DEFAULT_KEYS),
    numbers: z.array(numberSchema).min(1).max(4).default([3, 6]),
    perfects: z.array(perfectSchema).min(2).max(3).default([4, 5, 8]),
    bpm: z.number().int().min(40).max(160).optional(),
  })
  .superRefine((p, ctx) => {
    checkKeys(p.keys, ctx);
    checkNoRepeats(p.forms, ctx, 'forms');
    checkNoRepeats(p.numbers, ctx, 'numbers');
    checkNoRepeats(p.perfects, ctx, 'perfects');
    checkNoRepeats(p.tonics.map((t) => `${t.letter}${t.accidental}`), ctx, 'tonics');
    // Every clip is written as plain pitches, so a tonic whose scale, triad or interval needs a double sign is refused.
    p.tonics.forEach((tonic, i) => {
      const bad = (() => {
        try {
          const minorKey = { tonic, mode: 'minor' } as const;
          const up = (quality: 'major' | 'minor' | 'perfect', number: number) => pitch.transpose({ ...tonic, octave: 4 }, { quality, number }, 'up');
          const notes =
            p.ask === 'scale'
              ? [...pitch.scale(tonic, 'major', 4), ...p.forms.flatMap((f) => pitch.scale(tonic, scaleType(minorKey, f), 4))]
              : p.ask === 'triad'
                ? [...pitch.triadPitches({ root: tonic, quality: 'major', inversion: 0 }, 4), ...pitch.triadPitches({ root: tonic, quality: 'minor', inversion: 0 }, 4)]
                : p.ask === 'interval'
                  ? p.numbers.flatMap((n) => [up('major', n), up('minor', n)])
                  : p.ask === 'perfect'
                    ? p.perfects.map((n) => up('perfect', n))
                    : [];
          return notes.some((n) => Math.abs(n.accidental) > 1);
        } catch {
          return true;
        }
      })();
      if (bad) ctx.addIssue({ code: 'custom', path: ['tonics', i], message: `${pitch.displayPitchClass(tonic)} would need a double sharp or flat in these questions` });
    });
  });
