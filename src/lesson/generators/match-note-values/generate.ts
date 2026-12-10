import type { Duration, Rng, Terminology } from '@/engine/types';
import type { GeneratedQuestion, QuestionGenerator } from '@/lesson/contracts';
import { T44, dur, lengthOf, plain } from '../shared/bars';
import { beatsText } from '../shared/beats-text';
import { glyphLink, noteLink } from '../shared/terms';
import { demis, usesDemis } from '../shared/value-text';
import { countOf, paramsSchema, type MatchNoteValuesParams } from './params';

const idOf = (kind: 'note' | 'rest', d: Duration): string =>
  `${d.value}${d.dots === 1 ? '-dotted' : d.dots === 2 ? '-double-dotted' : ''}${kind === 'rest' ? '-rest' : ''}`;

/**
 * docs/generators-grade-1.md 3.2 and docs/generators-grades-2-3.md 4.4. Rng calls: (1) shuffle(values) is the left
 * order; (2) shuffle(rights), repeated up to 10 times until at least two differ from the matching order, then a
 * deterministic rotation by one place. `count` draws the same calls as `name` and `beats`.
 */
export function generate(params: MatchNoteValuesParams, rng: Rng, t: Terminology): GeneratedQuestion {
  const kind = params.kind ?? 'note';
  const values = params.values ?? [dur('crotchet'), dur('minim'), dur('semibreve')];
  const match = params.match ?? 'beats';
  const time = params.time ?? T44;
  const unit = params.unit;
  // A pool with an eighth-beat value writes every length as demisemiquavers (spec 4), never as "1/8 beat".
  const inDemis = match === 'name' && usesDemis(values, T44);
  const length = (d: Duration): string => (match === 'beats' ? beatsText(lengthOf(d), time, t) : demis(lengthOf(d), t));
  const rightText = (d: Duration): string =>
    match === 'count' ? `${countOf(d, unit!)!} ${noteLink(unit!, t, { plural: true })}` : match === 'beats' ? length(d) : glyphLink(kind, d, t);
  const reasonFor = (d: Duration): string => {
    if (match === 'beats') return `The ${glyphLink(kind, d, t)} lasts ${length(d)}, so it belongs with ${length(d)}.`;
    if (match === 'count') return `The ${glyphLink(kind, d, t)} lasts as long as ${rightText(d)}.`;
    return inDemis
      ? `This symbol is as long as ${length(d)}, so it is the ${glyphLink(kind, d, t)}.`
      : `This symbol lasts ${beatsText(lengthOf(d), T44, t)}, so it is the ${glyphLink(kind, d, t)}.`;
  };

  const lefts = rng.shuffle(values);
  const rights = lefts.map((d) => ({
    id: `r-${idOf(kind, d)}`,
    face: { kind: 'text' as const, text: rightText(d) },
  }));
  const differs = (order: typeof rights) => order.filter((r, i) => r.id !== rights[i]!.id).length >= 2;
  let right = rng.shuffle(rights);
  for (let attempt = 1; attempt < 10 && !differs(right); attempt += 1) right = rng.shuffle(rights);
  if (!differs(right)) right = [...right.slice(1), right[0]!];

  return {
    type: 'match-up',
    prompt:
      match === 'beats'
        ? 'Match each symbol with how long it lasts.'
        : match === 'count'
          ? `Match each symbol with how many ${noteLink(unit!, t, { plural: true })} last as long.`
          : 'Match each symbol with its name.',
    payload: {
      left: lefts.map((d) => ({
        id: idOf(kind, d),
        face: { kind: 'glyph' as const, glyph: { kind, duration: plain(d) } },
        match: `r-${idOf(kind, d)}`,
        reason: reasonFor(d),
      })),
      right,
    },
  };
}

export const matchNoteValues: QuestionGenerator<MatchNoteValuesParams> = {
  id: 'match-note-values',
  paramsSchema,
  generate: (params, rng, t) => generate(params, rng, t),
};
