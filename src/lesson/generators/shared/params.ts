import { z } from 'zod';
import { rhythm } from '@/engine/rhythm';
import { pitch } from '@/engine/pitch';
import type { Duration, Key, Letter } from '@/engine/types';
import { keySchema, letterSchema, plainDurationSchema, timeSchema } from '@/lesson/questions/face-view/face-schema';
import { crotchetBeats, distinctLengths, isQuarterBeat } from './bars';
import { toKey } from './pitch-utils';
import { isEighthBeat } from './value-text';

export const durationListSchema = (min: number, max: number) => z.array(plainDurationSchema).min(min).max(max);

/** A simple time signature of 2 to 4 beats. */
export const simpleTimeSchema = timeSchema.refine(
  (t) => rhythm.metreKind(t) === 'simple' && t.beats >= 2 && t.beats <= 4,
  { message: 'Use a simple time signature of 2, 3 or 4 beats' },
);

export const GRADE_1_TONICS: Letter[] = ['C', 'G', 'D', 'F'];
export const tonicListSchema = z.array(letterSchema).min(1).max(7);

/** A letter means that major key, exactly as before. An object is any key (docs/generators-grades-2-3.md 0.2). */
export type KeySpec = Letter | Key;
export type MinorForm = 'natural' | 'harmonic' | 'melodic';

export const keySpecSchema = z.union([letterSchema, keySchema]);
export const keyListSchema = z.array(keySpecSchema).min(1).max(18);
export const minorFormsSchema = z.array(z.enum(['natural', 'harmonic', 'melodic'])).min(1).max(3);

/** The most sharps or flats a key object may have at Grades 2 and 3: every scale note stays within one sharp or flat. */
export const MAX_KEY_SIGNATURE = 4;

const major = (letter: Letter, accidental: -1 | 0 | 1 = 0): Key => ({ tonic: { letter, accidental }, mode: 'major' });
const minor = (letter: Letter, accidental: -1 | 0 | 1 = 0): Key => ({ tonic: { letter, accidental }, mode: 'minor' });

/** Grade lists, for tests and authors; never used as defaults. Signatures: engine-checked (docs/generators-grades-2-3.md 0.2). */
export const GRADE_2_MAJOR: Key[] = [major('C'), major('G'), major('D'), major('F'), major('A'), major('B', -1), major('E', -1)];
export const GRADE_2_MINOR: Key[] = [minor('A'), minor('E'), minor('D')];
export const GRADE_3_MAJOR: Key[] = [...GRADE_2_MAJOR, major('E'), major('A', -1)];
export const GRADE_3_MINOR: Key[] = [...GRADE_2_MINOR, minor('B'), minor('F', 1), minor('C', 1), minor('G'), minor('C'), minor('F')];

/**
 * Issues for a list of keys: no repeats (compared by key name, so "A" and A major as an object
 * are the same key) and every key object within MAX_KEY_SIGNATURE sharps or flats. Letters are
 * accepted as they always were. The repeat message and path are the ones the Grade 1 schemas gave.
 */
export function checkKeys(keys: readonly (Letter | Key)[], ctx: z.RefinementCtx, path = 'keys'): void {
  const seen = new Set<string>();
  keys.forEach((spec, i) => {
    const key = toKey(spec);
    const name = pitch.keyName(key);
    if (seen.has(name)) ctx.addIssue({ code: 'custom', path: [path], message: 'No repeats' });
    seen.add(name);
    if (typeof spec === 'string') return;
    let signature: number | null = null;
    try {
      signature = pitch.keySignature(key);
    } catch {
      signature = null;
    }
    if (signature === null || Math.abs(signature) > MAX_KEY_SIGNATURE) {
      ctx.addIssue({ code: 'custom', path: [path, i], message: `${name} has more than ${MAX_KEY_SIGNATURE} sharps or flats, which is more than Grades 2 and 3 use` });
    }
  });
}

/** Issues for a list that must not repeat an item. */
export function checkNoRepeats(items: readonly unknown[], ctx: z.RefinementCtx, path: string): void {
  if (new Set(items).size !== items.length) ctx.addIssue({ code: 'custom', path: [path], message: 'No repeats' });
}

export const clefChoiceSchema = z.enum(['treble', 'bass']);

/**
 * Issues for a pool of durations: different lengths, quarter-beat lengths, rests undotted. With `eighths` a length may
 * also be a whole number of eighth beats (demisemiquaver, dotted semiquaver); only the three note-value generators
 * pass it (docs/generators-grades-2-3.md section 4).
 */
export function checkPool(values: Duration[], ctx: z.RefinementCtx, path: string, opts: { rest?: boolean; eighths?: boolean } = {}): void {
  if (!distinctLengths(values)) {
    ctx.addIssue({ code: 'custom', path: [path], message: 'The note values must all have different lengths' });
  }
  values.forEach((v, i) => {
    if (!(opts.eighths ? isEighthBeat(v) : isQuarterBeat(v))) {
      ctx.addIssue({ code: 'custom', path: [path, i], message: `Lengths must be a whole number of ${opts.eighths ? 'eighth' : 'quarter'} beats` });
    }
    if (opts.rest && v.dots !== 0) {
      ctx.addIssue({ code: 'custom', path: [path, i], message: 'Rests are not dotted at this grade' });
    }
    if (crotchetBeats(v) > 8) {
      ctx.addIssue({ code: 'custom', path: [path, i], message: 'Too long: at most a breve is not needed here' });
    }
  });
}

export const D = (value: Duration['value'], dots: 0 | 1 | 2 = 0): Duration => ({ value, dots });
