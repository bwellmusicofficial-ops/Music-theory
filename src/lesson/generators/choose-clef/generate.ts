import { pitch } from '@/engine/pitch';
import type { Clef, Rng, Terminology } from '@/engine/types';
import type { GeneratedQuestion, QuestionGenerator } from '@/lesson/contracts';
import { where } from '@/lesson/questions/notation/reason-helpers';
import type { Face } from '@/lesson/questions/shared';
import { semibreveBar } from '../shared/pitch-utils';
import { term } from '../shared/terms';
import { paramsSchema, type ChooseClefParams } from './params';

/** Lowest and highest stave position a range allows. */
const POSITIONS = { 'two-ledger': [-4, 12], 'three-ledger': [-6, 14] } as const;

/**
 * docs/generators-grades-2-3.md 5.4. Rng calls: (1) pick the right clef; (2) pick the stave position.
 * No final shuffle: the options are always treble, then bass. The two clefs name a given stave
 * position with different letters (they are two letters apart), so the letter alone names the note.
 */
export function generate(params: ChooseClefParams, rng: Rng, t: Terminology): GeneratedQuestion {
  const [lo, hi] = POSITIONS[params.range ?? 'two-ledger'];
  const clef: Clef = rng.pick(['treble', 'bass'] as const);
  const candidates = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  const pos = rng.pick(candidates);

  const stave = term('stave', t);
  const placeText = where(pos).replaceAll('[[stave|stave]]', stave);
  const noteIn = (c: Clef) => pitch.pitchAtStavePosition(pos, c);
  const wanted = noteIn(clef).letter;
  const otherClef: Clef = clef === 'treble' ? 'bass' : 'treble';
  const otherLetter = noteIn(otherClef).letter;

  const face = (c: Clef): Face => ({ kind: 'passage', passage: semibreveBar([noteIn(c)], c) });
  const reasonFor = (wrong: Clef): string | undefined =>
    wrong === clef
      ? undefined
      : `With a ${wrong} clef, the note ${placeText} is ${otherLetter}, not ${wanted}. The ${clef} clef makes it ${wanted}.`;
  const option = (id: string, c: Clef) => {
    const reason = reasonFor(c);
    return reason === undefined ? { id, face: face(c) } : { id, face: face(c), reason };
  };

  return {
    type: 'multiple-choice',
    prompt: `Which ${stave} shows the note ${wanted}?`,
    payload: { options: [option('a', 'treble'), option('b', 'bass')], correct: clef === 'treble' ? 'a' : 'b' },
  };
}

export const chooseClef: QuestionGenerator<ChooseClefParams> = {
  id: 'choose-clef',
  paramsSchema,
  generate: (params, rng, t) => generate(params, rng, t),
};
