import { TheoryError } from '@/engine/api';
import type { Bar, Rng, Terminology, TimeSignature } from '@/engine/types';
import type { GeneratedQuestion, QuestionGenerator } from '@/lesson/contracts';
import type { Face } from '@/lesson/questions/shared';
import { rhythmPassage } from '../shared/bars';
import { placeOptions } from '../shared/options';
import { noteLink, plainTerm, term } from '../shared/terms';
import { DEFAULT_VALUES, paramsSchema, type RewriteValuesParams } from './params';
import { buildCase, pairedTime, sourcesFor, timeText, wrongBars, type Direction } from './rewrite';

const text = (s: string): Face => ({ kind: 'text', text: s });

/** The wrong time signatures of `ask: 'time'`, in the order of spec 4.6: (a) to (d). */
function wrongTimes(source: TimeSignature, correct: TimeSignature, direction: Direction, t: Terminology): { time: TimeSignature; reason: string }[] {
  const bar = term('bar', t);
  const newT = timeText(correct);
  const word = direction === 'half' ? 'half' : 'twice';
  const out: { time: TimeSignature; reason: string }[] = [
    { time: source, reason: `${timeText(source)} is the old ${plainTerm('time-signature', 'time signature')}. Notes of ${word} the value need a beat of ${word} the value too: ${newT}.` },
  ];
  const opposite = direction === 'half' ? 'double' : 'half';
  const other = pairedTime(source, opposite);
  if (other) out.push({ time: other, reason: `${timeText(other)} ${direction === 'half' ? 'doubles' : 'halves'} the beat, the opposite way. ${newT} is right.` });
  const bottom = direction === 'half' ? correct.beatUnit * 2 : correct.beatUnit / 2;
  if (bottom === 2 || bottom === 4 || bottom === 8 || bottom === 16) {
    const wrongBottom: TimeSignature = { beats: correct.beats, beatUnit: bottom };
    out.push({
      time: wrongBottom,
      reason: `${timeText(wrongBottom)} would hold ${direction === 'half' ? 'only half' : 'twice'} the new ${bar}. The top number stays ${correct.beats}: ${newT}.`,
    });
  }
  // Ruling 14: 4/8 appears only as a wrong answer, and only after halving 2/2.
  if (newT === '2/4') {
    out.push({ time: { beats: 4, beatUnit: 8 }, reason: `4/8 does fit four ${noteLink({ value: 'quaver', dots: 0 }, t, { plural: true })}, but halving 2/2 keeps two beats in a ${bar}: 2/4.` });
  }
  return out;
}

/**
 * docs/generators-grades-2-3.md 4.6. Rng calls: (1) `pick` of the source signatures; (2) the source bar, one `pick`
 * per note, retried up to 50 times; (3) nothing for either `ask`: the wrong options are fixed; (4) one final shuffle.
 * `options` is a most: a bar or a source with fewer wrong answers to offer shows fewer options.
 */
export function generate(params: RewriteValuesParams, rng: Rng, t: Terminology): GeneratedQuestion {
  const direction = params.direction ?? 'half';
  const ask = params.ask ?? 'rhythm';
  const options = params.options ?? 3;
  const times = params.times ?? sourcesFor(direction);
  const values = params.values ?? DEFAULT_VALUES;
  const made = buildCase(rng, direction, times, values, ask === 'rhythm' ? options - 1 : 0);
  if (!made) throw new TheoryError('rewrite-values could not build a bar from these params');
  const { source, target, original, rewritten } = made;
  const bar = term('bar', t);
  const word = direction === 'half' ? 'half' : 'twice';

  if (ask === 'time') {
    const seen = new Set([timeText(target)]);
    const wrong = wrongTimes(source, target, direction, t)
      .filter((w) => !seen.has(timeText(w.time)) && seen.add(timeText(w.time)))
      .slice(0, options - 1);
    const placed = placeOptions<Face>(
      rng,
      text(timeText(target)),
      wrong.map((w) => ({ face: text(timeText(w.time)), reason: w.reason })),
    );
    const passage = rhythmPassage(target, [rewritten]);
    return {
      type: 'multiple-choice',
      payload: { ...placed, exhibit: { kind: 'passage', passage, hideTime: true } },
      prompt: `This ${bar} is a ${timeText(source)} ${bar} rewritten in notes of ${word} the value. Which ${plainTerm('time-signature', 'time signature')} does it need?`,
    };
  }

  // Options are drawn without the clef (the exhibit above keeps it): it saves width in a narrow option card.
  const face = (b: Bar): Face => ({ kind: 'passage', passage: rhythmPassage(target, [b]), hideClef: true });
  const reasons = {
    swap: (w: ReturnType<typeof wrongBars>[number]) => `That ${bar} has the right notes in the wrong order: the ${noteLink(w.x, t)} and the ${noteLink(w.y, t)} are swapped.`,
    split: (w: ReturnType<typeof wrongBars>[number]) => `That ${bar} splits the ${noteLink(w.x, t)} into two ${noteLink(w.y, t, { plural: true })}. Each note should be rewritten as one note of ${word} its value.`,
    merge: (w: ReturnType<typeof wrongBars>[number]) => `That ${bar} joins two ${noteLink(w.y, t, { plural: true })} into one ${noteLink(w.x, t)}. Each note should be rewritten as one note of ${word} its value.`,
  };
  const placed = placeOptions<Face>(
    rng,
    face(rewritten),
    wrongBars(rewritten, target)
      .slice(0, options - 1)
      .map((w) => ({ face: face(w.bar), reason: reasons[w.kind](w) })),
  );
  return {
    type: 'multiple-choice',
    payload: { ...placed, exhibit: { kind: 'passage', passage: rhythmPassage(source, [original]) } },
    prompt: `Which ${bar} is this rhythm in notes of ${word} the value?`,
  };
}

export const rewriteValues: QuestionGenerator<RewriteValuesParams> = {
  id: 'rewrite-values',
  paramsSchema,
  generate: (params, rng, t) => generate(params, rng, t),
};
