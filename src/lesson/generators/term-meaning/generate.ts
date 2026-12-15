import type { Rng, Terminology } from '@/engine/types';
import type { GeneratedQuestion, QuestionGenerator } from '@/lesson/contracts';
import type { Face } from '@/lesson/questions/shared';
import { placeOptions } from '../shared/options';
import { askable, DEFAULT_OPTIONS, directionsFor, distractorTiers, resolveAsked, type Direction } from './pool';
import { paramsSchema, type TermMeaningParams } from './params';
import { capitalFirst, confusable, termName, type TermInfo } from './terms';

const text = (s: string): Face => ({ kind: 'text', text: s });

/** The language word for a prompt: "the Italian term" or "the term". */
const LANGUAGE_NAME: Record<TermInfo['language'], string> = { en: '', it: 'Italian ', fr: 'French ', de: 'German ' };

/** A glossary link whose shown text is the name for this terminology: for marking reasons, which come after the answer. */
const linked = (info: TermInfo, t: Terminology): string => `[[${info.id}|${capitalFirst(termName(info, t))}]]`;

/** The meaning in quotes, without its closing full stop. */
const quoted = (info: TermInfo, t: Terminology): string => `“${info.meaning[t].replace(/\.$/, '')}”`;

/**
 * Rng calls, in order:
 * 1. `mixed` only: pick the direction (from those that have a question to ask);
 * 2. pick the asked entry;
 * 3. for each preference tier reached, shuffle it (stop once enough wrong answers are chosen);
 * 4. the final option shuffle (`placeOptions`).
 * Wrong answers are taken from the tiers of `distractorTiers` in order, skipping a button text already used.
 */
export function generate(params: TermMeaningParams, rng: Rng, t: Terminology): GeneratedQuestion {
  const options = params.options ?? DEFAULT_OPTIONS;
  const directions = directionsFor(params).filter((d) => askable(params, d).length > 0);
  const direction = directions.length > 1 ? rng.pick(directions) : directions[0]!;
  const correct = rng.pick(askable(params, direction));

  const asked = resolveAsked(params);
  const buttonText = (info: TermInfo): string[] =>
    direction === 'meaning'
      ? [info.plain.uk.toLowerCase(), info.plain.us.toLowerCase()]
      : [termName(info, 'uk').toLowerCase(), termName(info, 'us').toLowerCase()];
  const used = new Set(buttonText(correct));
  const wrongs: TermInfo[] = [];
  const tiers = distractorTiers(asked, correct, direction);
  const take = (candidate: TermInfo, strict: boolean): boolean => {
    const texts = buttonText(candidate);
    if (texts.some((x) => used.has(x))) return false;
    // No two choices a learner could mix up with each other (largo and lento): none of them could then be argued right.
    if (strict && wrongs.some((w) => confusable(w, candidate))) return false;
    texts.forEach((x) => used.add(x));
    wrongs.push(candidate);
    return true;
  };
  for (const tier of tiers) {
    if (wrongs.length === options - 1) break;
    if (tier.length === 0) continue;
    for (const candidate of rng.shuffle(tier)) {
      take(candidate, true);
      if (wrongs.length === options - 1) break;
    }
  }
  // Rare: the strict rule left too few (a small pool made of look-alikes). Fill from the nearest tiers in order, with no rng call.
  for (const tier of tiers) {
    for (const candidate of tier) {
      if (wrongs.length < options - 1) take(candidate, false);
    }
  }

  const language = LANGUAGE_NAME[correct.language];
  const name = (info: TermInfo) => termName(info, t);
  if (direction === 'meaning') {
    const placed = placeOptions(
      rng,
      text(correct.meaning[t]),
      wrongs.map((w) => ({
        face: text(w.meaning[t]),
        reason: `That describes ${linked(w, t)}. ${linked(correct, t)} means ${quoted(correct, t)} instead.`,
      })),
    );
    return {
      type: 'multiple-choice',
      prompt: `What does the ${language}term “${name(correct)}” mean?`,
      payload: placed,
    };
  }
  const placed = placeOptions(
    rng,
    text(capitalFirst(name(correct))),
    wrongs.map((w) => ({
      face: text(capitalFirst(name(w))),
      reason: `${linked(w, t)} means ${quoted(w, t)}. The question gives the meaning of ${linked(correct, t)}.`,
    })),
  );
  return {
    type: 'multiple-choice',
    prompt: `Which ${language}term means “${correct.meaning[t].replace(/\.$/, '')}”?`,
    payload: placed,
  };
}

export const termMeaning: QuestionGenerator<TermMeaningParams> = {
  id: 'term-meaning',
  paramsSchema,
  generate: (params, rng, t) => generate(params, rng, t),
};
