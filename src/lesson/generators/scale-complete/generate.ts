import { pitch } from '@/engine/pitch';
import type { Key, Pitch, Rng } from '@/engine/types';
import type { GeneratedQuestion, QuestionGenerator } from '@/lesson/contracts';
import type { PlaceNotesBlank, PlaceNotesPayload } from '@/lesson/questions/place-notes';
import { GRADE_1_TONICS, type KeySpec, type MinorForm } from '../shared/params';
import { drawnKey, needsAccidentals, scalePassage, scaleSpot } from '../shared/place-notes';
import { describeSignature, linkedKeyLabel, scaleType, signAccidental, tonicOctave, toKey } from '../shared/pitch-utils';
import { paramsSchema, type ScaleCompleteParams } from './params';

const LOWEST = -6;
const HIGHEST = 14;

/** The octave of the scale: letters keep spot-scale-note's, key objects use `tonicOctave`; a letter whose scale would pass three ledger lines uses `tonicOctave` too. */
function scaleOf(spec: KeySpec, key: Key, form: MinorForm, clef: 'treble' | 'bass', down: boolean): Pitch[] {
  const make = (octave: number): Pitch[] => pitch.scale(key.tonic, scaleType(key, form), octave, down ? 'descending' : 'ascending');
  const octave = typeof spec === 'string' ? (clef === 'treble' ? 4 : 3) : tonicOctave(key, clef);
  const scale = make(octave);
  const fits = scale.every((p) => pitch.stavePosition(p, clef) >= LOWEST && pitch.stavePosition(p, clef) <= HIGHEST);
  return fits ? scale : make(tonicOctave(key, clef));
}

/**
 * docs/generators-grades-2-3.md 6.6. Rng calls: (1) pick the key spec; (2) only for a minor key: pick the form;
 * (3) only for direction `either`: pick up or down; (4) only for a number of blanks: `rng.shuffle([1, 2, 3, 4, 5, 6])`,
 * the first `blanks` indexes kept (sorted). `blanks: 'raised'` draws nothing more.
 */
export function generate(params: ScaleCompleteParams, rng: Rng): GeneratedQuestion {
  const clef = params.clef ?? 'treble';
  const signature = params.signature ?? 'key';
  const spec = rng.pick(params.keys ?? GRADE_1_TONICS);
  const key = toKey(spec);
  const minor = key.mode === 'minor';
  const form: MinorForm = minor ? rng.pick(params.forms ?? ['harmonic']) : 'harmonic';
  const direction = params.direction ?? 'up';
  const dir = direction === 'either' ? rng.pick(['up', 'down'] as const) : direction;
  const down = dir === 'down';
  const scale = scaleOf(spec, key, form, clef, down);
  const blanksParam = params.blanks ?? 2;

  /** The note's number counted from the tonic, so going down the first note is note 8. */
  const degreeOf = (index: number): number => (down ? 8 - index : index + 1);
  // A raised note is one whose sign is not the key signature's: the 6th and 7th of a minor scale.
  const isRaised = (p: Pitch): boolean => minor && p.accidental !== signAccidental(key, p.letter);

  let indexes: number[];
  if (blanksParam === 'raised') {
    indexes = scale.flatMap((p, i) => (i > 0 && i < 7 && isRaised(p) ? [i] : []));
  } else {
    indexes = rng.shuffle([1, 2, 3, 4, 5, 6]).slice(0, blanksParam).sort((a, b) => a - b);
  }

  const why = (p: Pitch): string | undefined => {
    if (isRaised(p)) return form === 'melodic' ? 'The melodic minor raises the 6th and 7th going up.' : 'The harmonic minor raises the 7th note.';
    if (signature === 'accidentals' && p.accidental !== 0) return `${pitch.keyName(key)} has ${describeSignature(key)}.`;
    return undefined;
  };
  const blanks: PlaceNotesBlank[] = indexes.map((index) => {
    const reason = why(scale[index]!);
    return { ...scaleSpot(index), role: `note ${degreeOf(index)}`, ...(reason ? { why: reason } : {}) };
  });

  const payload: PlaceNotesPayload = {
    passage: scalePassage(scale, clef, drawnKey(key, signature)),
    blanks,
    accidentals: needsAccidentals(key),
    speech: 'names',
  };
  return {
    type: 'place-notes',
    prompt: `Complete the scale of ${linkedKeyLabel(key, minor ? form : undefined)}, going ${down ? 'down' : 'up'}.`,
    payload,
  };
}

export const scaleComplete: QuestionGenerator<ScaleCompleteParams> = {
  id: 'scale-complete',
  paramsSchema,
  generate: (params, rng) => generate(params, rng),
};
