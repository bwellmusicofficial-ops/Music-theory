import { pitch } from '@/engine/pitch';
import type { Degree, Rng, Terminology } from '@/engine/types';
import type { GeneratedQuestion, QuestionGenerator } from '@/lesson/contracts';
import { GRADE_1_TONICS, type MinorForm } from '../shared/params';
import { degreeIn, linkedKeyLabel, signAccidental, toKey } from '../shared/pitch-utils';
import { ordinal, term } from '../shared/terms';
import { paramsSchema, type IntervalPlaceParams } from './params';

/**
 * docs/generators-grade-1.md 3.17 and docs/generators-grades-2-3.md 6.2. Rng calls: (1) pick the key spec;
 * (2) pick the number; (3) only for a minor key: pick the form.
 */
export function generate(params: IntervalPlaceParams, rng: Rng, t: Terminology): GeneratedQuestion {
  const spec = rng.pick(params.keys ?? GRADE_1_TONICS);
  const n = rng.pick(params.numbers ?? [2, 3, 4, 5, 6, 7]);
  const key = toKey(spec);
  const minor = key.mode === 'minor';
  const form: MinorForm = minor ? rng.pick(params.forms ?? ['harmonic']) : 'harmonic';
  const target = minor ? degreeIn(key, form, n) : pitch.degree(key, n as Degree);
  const tonicName = typeof spec === 'string' ? spec : pitch.displayPitchClass(key.tonic);
  // A minor key names its form, because the note is asked for (owner ruling 10); a major key names itself as before.
  const label = minor ? linkedKeyLabel(key, form) : pitch.keyName(key);
  return {
    type: 'note-on-stave',
    prompt: `In ${label}, put the note that is a ${ordinal(n)} above the key note, ${tonicName}, on the ${term('stave', t)}.`,
    payload: {
      mode: 'place',
      clef: params.clef ?? 'treble',
      key,
      target: { letter: target.letter, accidental: target.accidental as -1 | 0 | 1 },
      // A signature, or a note that is not the signature's own (the raised 7th of A minor needs a sharp).
      accidentals: pitch.keySignature(key) !== 0 || target.accidental !== signAccidental(key, target.letter),
    },
  };
}

export const intervalPlace: QuestionGenerator<IntervalPlaceParams> = {
  id: 'interval-place',
  paramsSchema,
  generate: (params, rng, t) => generate(params, rng, t),
};
