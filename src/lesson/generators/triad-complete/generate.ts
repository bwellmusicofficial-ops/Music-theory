import { pitch } from '@/engine/pitch';
import type { Rng } from '@/engine/types';
import type { GeneratedQuestion, QuestionGenerator } from '@/lesson/contracts';
import type { PlaceNotesBlank, PlaceNotesPayload } from '@/lesson/questions/place-notes';
import { GRADE_1_TONICS } from '../shared/params';
import { drawnKey, needsAccidentals } from '../shared/place-notes';
import { semibreveBar, tonicOctave, toKey } from '../shared/pitch-utils';
import { paramsSchema, type TriadCompleteParams } from './params';

/**
 * docs/generators-grades-2-3.md 6.5. Rng calls: (1) pick the key spec; (2) pick which note is missing. Nothing else.
 * One semibreve chord, root shown, the third and/or fifth blank.
 */
export function generate(params: TriadCompleteParams, rng: Rng): GeneratedQuestion {
  const clef = params.clef ?? 'treble';
  const signature = params.signature ?? 'accidentals';
  const spec = rng.pick(params.keys ?? GRADE_1_TONICS);
  const key = toKey(spec);
  const which = rng.pick(params.missing ?? ['third', 'fifth']);
  const octave = tonicOctave(key, clef);
  const chord = pitch.triadPitches({ root: key.tonic, quality: key.mode, inversion: 0 }, octave);
  const [root, third, fifth] = [chord[0]!, chord[1]!, chord[2]!];
  const tonicName = pitch.displayPitchClass(key.tonic);
  const shown = drawnKey(key, signature);

  const heads = which === 'both' ? [1, 2] : which === 'third' ? [1] : [2];
  const blanks: PlaceNotesBlank[] = heads.map((head) => {
    if (head === 1) {
      const why = `The 3rd is note 3 counting up from ${tonicName}, in ${key.mode === 'major' ? 'a [[major-triad|major triad]]' : 'a [[minor-triad|minor triad]]'}: ${pitch.displayPitchClass(third)}.`;
      return { bar: 0, event: 0, head, role: 'the 3rd of the triad', why };
    }
    return { bar: 0, event: 0, head, role: 'the 5th of the triad', why: `The 5th is note 5 counting up from ${tonicName}: ${pitch.displayPitchClass(fifth)}.` };
  });

  const payload: PlaceNotesPayload = {
    passage: semibreveBar([root, third, fifth], clef, shown),
    blanks,
    accidentals: needsAccidentals(key),
    speech: 'names',
  };
  const triad = key.mode === 'major' ? '[[major-triad|major triad]]' : '[[minor-triad|minor triad]]';
  return {
    type: 'place-notes',
    prompt: `Add the missing ${heads.length === 1 ? 'note' : 'notes'} to make the tonic ${triad} of ${pitch.keyName(key)}.`,
    payload,
  };
}

export const triadComplete: QuestionGenerator<TriadCompleteParams> = {
  id: 'triad-complete',
  paramsSchema,
  generate: (params, rng) => generate(params, rng),
};
