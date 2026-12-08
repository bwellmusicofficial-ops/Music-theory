import { z } from 'zod';
import { GRADE_1_TONICS, checkKeys, checkNoRepeats, keyListSchema, minorFormsSchema, type KeySpec, type MinorForm } from '../shared/params';
import { toKey } from '../shared/pitch-utils';

export type KeyFactsAsk = 'name-key' | 'accidentals' | 'from-triad' | 'degree-note' | 'note-degree' | 'relative' | 'melody-key' | 'is-tonic-triad';
export type TriadFault = 'mode' | 'relative' | 'dominant' | 'wrong-note';

/** docs/generators-grade-1.md 3.14, extended by docs/generators-grades-2-3.md 2.1 */
export interface KeyFactsParams {
  ask: KeyFactsAsk;
  keys?: KeySpec[];
  clef?: 'treble' | 'bass';
  options?: number;
  /** Minor form for degree-note and note-degree when the drawn key is minor. Default ['harmonic']. */
  forms?: MinorForm[];
  /** is-tonic-triad only: the kinds of wrong triad. Default all four. */
  triadFaults?: TriadFault[];
}

export const ALL_TRIAD_FAULTS: TriadFault[] = ['mode', 'relative', 'dominant', 'wrong-note'];
const DEGREE_ASKS = ['degree-note', 'note-degree'];

/** Sizes of the major and minor groups of a key list (only modes that occur). */
export function modeGroups(keys: readonly KeySpec[]): { major: number; minor: number } {
  const minor = keys.filter((k) => toKey(k).mode === 'minor').length;
  return { major: keys.length - minor, minor };
}

/** The option count a name-key or accidentals question uses: today's rule for an all-major list, the smallest mode group otherwise. */
export function sameModeOptions(keys: readonly KeySpec[], options: number | undefined): number {
  const { major, minor } = modeGroups(keys);
  const smallest = minor === 0 ? keys.length : Math.min(...[major, minor].filter((n) => n > 0));
  return options ?? Math.min(4, smallest);
}

export const paramsSchema: z.ZodType<KeyFactsParams> = z
  .strictObject({
    ask: z.enum(['name-key', 'accidentals', 'from-triad', 'degree-note', 'note-degree', 'relative', 'melody-key', 'is-tonic-triad']),
    keys: keyListSchema.default(GRADE_1_TONICS),
    clef: z.enum(['treble', 'bass']).default('treble'),
    options: z.number().int().min(2).max(4).optional(),
    forms: minorFormsSchema.default(['harmonic']),
    triadFaults: z.array(z.enum(['mode', 'relative', 'dominant', 'wrong-note'])).min(1).max(4).default(ALL_TRIAD_FAULTS),
  })
  .superRefine((p, ctx) => {
    checkKeys(p.keys, ctx);
    checkNoRepeats(p.forms, ctx, 'forms');
    checkNoRepeats(p.triadFaults, ctx, 'triadFaults');
    if (p.ask === 'is-tonic-triad' && p.options !== undefined) {
      ctx.addIssue({ code: 'custom', path: ['options'], message: '`options` is not allowed for is-tonic-triad (always Yes and No)' });
    }
    if (DEGREE_ASKS.includes(p.ask) || p.ask === 'relative' || p.ask === 'melody-key' || p.ask === 'is-tonic-triad') return;

    const sameMode = p.ask === 'name-key' || p.ask === 'accidentals';
    const { major, minor } = modeGroups(p.keys);
    if (sameMode && minor > 0) {
      // A key and its relative must never be offered together, so options come from the key's own mode.
      for (const [mode, count] of [['major', major], ['minor', minor]] as const) {
        if (count === 1) ctx.addIssue({ code: 'custom', path: ['keys'], message: `Each mode that occurs needs at least two keys, but only one ${mode} key is listed` });
      }
      const smallest = Math.min(...[major, minor].filter((n) => n > 0));
      if (p.options !== undefined && p.options > smallest) {
        ctx.addIssue({ code: 'custom', path: ['options'], message: '`options` cannot exceed the number of keys of the smaller mode' });
      }
      return;
    }
    const options = p.options ?? Math.min(4, p.keys.length);
    if (p.keys.length < 2) ctx.addIssue({ code: 'custom', path: ['keys'], message: 'This question needs at least two keys' });
    if (options > p.keys.length) ctx.addIssue({ code: 'custom', path: ['options'], message: '`options` cannot exceed the number of keys' });
  });

