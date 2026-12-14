import { z } from 'zod';
import { CURATED_DECKS } from '@/games/term-blitz/deck-data';
import { GRADES, STRANDS, type Grade, type Strand } from '@/lesson/vocab';
import { askable, directionsFor } from './pool';
import { termBank } from './terms';

/** docs/generators-grade-1.md 3.24 */
export interface TermMeaningParams {
  /** Grades the asked terms come from. Default `["1"]`; not applied when `terms` is given. */
  grades?: Grade[];
  /** Keep only terms of these strands (Italian words and signs are all `terms`). */
  strands?: Strand[];
  /** Keep only terms in this language (`it`: the Italian words). Default: any. */
  language?: 'en' | 'it' | 'fr' | 'de';
  /** Keep only terms in one of Term Blitz's curated decks, such as `tempo` or `dynamics`. */
  deck?: DeckId;
  /** Ask only about these glossary ids, whatever their grade. */
  terms?: string[];
  /** `meaning`: given a term, choose its meaning (default). `term`: given a meaning, choose the term. `mixed`: either. */
  direction?: 'meaning' | 'term' | 'mixed';
  /** Choices, 2 to 4. Default 4. */
  options?: number;
}

export type DeckId = keyof typeof CURATED_DECKS;
const DECK_IDS = Object.keys(CURATED_DECKS) as [DeckId, ...DeckId[]];

const base = z.strictObject({
  grades: z.array(z.enum(GRADES)).min(1).max(GRADES.length).optional(),
  strands: z.array(z.enum(STRANDS)).min(1).max(STRANDS.length).optional(),
  language: z.enum(['en', 'it', 'fr', 'de']).optional(),
  deck: z.enum(DECK_IDS).optional(),
  terms: z.array(z.string().min(1)).min(1).max(60).optional(),
  direction: z.enum(['meaning', 'term', 'mixed']).optional(),
  options: z.number().int().min(2).max(4).optional(),
});

export const paramsSchema: z.ZodType<TermMeaningParams> = base.superRefine((params, ctx) => {
  const { byId } = termBank();
  for (const id of params.terms ?? []) {
    const info = byId.get(id);
    if (!info) ctx.addIssue({ code: 'custom', path: ['terms'], message: `"${id}" is not a glossary id` });
    else if (!info.usable) ctx.addIssue({ code: 'custom', path: ['terms'], message: `"${id}" cannot be asked: its meaning names the term or is too long` });
  }
  for (const list of ['grades', 'strands', 'terms'] as const) {
    const items = params[list];
    if (items && new Set(items).size !== items.length) ctx.addIssue({ code: 'custom', path: [list], message: 'No repeats' });
  }
  if (ctx.issues.length > 0) return;
  const usable = directionsFor(params).flatMap((d) => askable(params, d));
  if (usable.length === 0) {
    ctx.addIssue({ code: 'custom', message: 'No glossary term fits these params and has enough fair wrong answers; widen grades, strands or language, or use fewer options' });
  }
});
