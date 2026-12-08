import { pitch } from '@/engine/pitch';
import type { Pitch, Rng } from '@/engine/types';
import type { GeneratedQuestion, QuestionGenerator } from '@/lesson/contracts';
import { GRADE_1_TONICS, type MinorForm } from '../shared/params';
import { linkedKeyLabel, nat, scaleType, toKey, whiteAbove, whiteBelow } from '../shared/pitch-utils';
import { plainTerm } from '../shared/terms';
import { paramsSchema, type PlayScaleOrTriadParams } from './params';

/**
 * docs/generators-grade-1.md 3.11 and docs/generators-grades-2-3.md 2.3. Rng calls: (1) pick the
 * key spec; (2) only for a minor key and `scale` or `degree`: pick the form; (3) only for
 * `degree`: pick the degree.
 */
export function generate(params: PlayScaleOrTriadParams, rng: Rng): GeneratedQuestion {
  const key = toKey(rng.pick(params.keys ?? GRADE_1_TONICS));
  const keyName = pitch.keyName(key);
  const { tonic } = key;
  const natural = tonic.accidental === 0;
  // A sharp or flat tonic sits on a black key, so the keyboard runs between the white keys around it.
  const low: Pitch = natural ? nat(tonic.letter, 4) : whiteBelow({ ...tonic, octave: 4 });
  const high: Pitch = natural ? nat(tonic.letter, 5) : whiteAbove({ ...tonic, octave: 5 });
  const keyboard = { low, high, showLabels: params.showLabels ?? false };

  if (params.ask === 'scale' || params.ask === 'degree') {
    const form: MinorForm = key.mode === 'minor' ? rng.pick(params.forms ?? ['harmonic']) : 'harmonic';
    const label = linkedKeyLabel(key, key.mode === 'minor' ? form : undefined);
    const type = scaleType(key, form);
    if (params.ask === 'scale') {
      const down = params.direction === 'down';
      return {
        type: 'play-keyboard',
        prompt: `Play the scale of ${label}, going ${down ? 'down' : 'up'}.`,
        payload: { ...keyboard, targets: pitch.scale(tonic, type, 4, down ? 'descending' : 'ascending'), mode: 'sequence', octave: 'exact' },
      };
    }
    const n = rng.pick(params.degrees ?? [2, 3, 4, 5, 6, 7, 8]);
    return {
      type: 'play-keyboard',
      prompt: `Play note ${n} of the scale of ${label}.`,
      payload: { ...keyboard, targets: [pitch.scale(tonic, type, 4)[n - 1]!], mode: 'sequence', octave: 'exact' },
    };
  }
  return {
    type: 'play-keyboard',
    prompt: `Play the tonic ${plainTerm('triad')} of ${keyName}.`,
    payload: {
      ...keyboard,
      targets: pitch.triadPitches({ root: tonic, quality: key.mode, inversion: 0 }, 4),
      mode: 'together',
      octave: 'exact',
    },
  };
}

export const playScaleOrTriad: QuestionGenerator<PlayScaleOrTriadParams> = {
  id: 'play-scale-or-triad',
  paramsSchema,
  generate: (params, rng) => generate(params, rng),
};
