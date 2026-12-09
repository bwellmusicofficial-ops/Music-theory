import { TheoryError } from '@/engine/api';
import type { Rng, TimeSignature } from '@/engine/types';
import type { GeneratedQuestion, QuestionGenerator } from '@/lesson/contracts';
import { T44, dur, rhythmPassage } from '../shared/bars';
import { stepwiseTune, withPitches, noteCount } from '../shared/tune';
import { findBars, paramsSchema, type PlaceBarLinesParams } from './params';

/**
 * docs/generators-grade-1.md 3.21. Rng calls: the bars of each attempt (`findBars`, one pick per note). After a good
 * attempt, for `melody: 'tune'`: the stepwise tune (`int`, then one `pick` per further note).
 */
export function generate(params: PlaceBarLinesParams, rng: Rng): GeneratedQuestion {
  const time: TimeSignature = params.time ?? T44;
  const values = params.values ?? [dur('crotchet'), dur('minim')];
  const barCount = params.bars ?? 3;
  const bars = findBars(rng, time, values, barCount);
  if (!bars) throw new TheoryError('place-bar-lines could not build bars from these params');
  const written = params.melody === 'tune' ? withPitches(bars, stepwiseTune(rng, noteCount(bars))) : bars;
  return {
    type: 'place-bar-lines',
    prompt: 'Tap the gaps where the missing [[bar-line|bar lines]] go.',
    payload: { passage: rhythmPassage(time, written) },
  };
}

export const placeBarLines: QuestionGenerator<PlaceBarLinesParams> = {
  id: 'place-bar-lines',
  paramsSchema,
  generate: (params, rng) => generate(params, rng),
};
