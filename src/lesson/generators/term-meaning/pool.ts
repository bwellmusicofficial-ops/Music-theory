import type { Terminology } from '@/engine/types';
import { CURATED_DECKS } from '@/games/term-blitz/deck-data';
import type { TermMeaningParams } from './params';
import { confusable, gradeRank, meaningMentions, termBank, type TermInfo } from './terms';

export type Direction = 'meaning' | 'term';
export const DEFAULT_GRADES = ['1'] as const;
export const DEFAULT_OPTIONS = 4;

const keyOf = (params: TermMeaningParams): string => JSON.stringify(params);
const askedCache = new Map<string, TermInfo[]>();

/** Usable entries the params ask about, in glossary order. */
export function resolveAsked(params: TermMeaningParams): TermInfo[] {
  const key = keyOf(params);
  let found = askedCache.get(key);
  if (!found) {
    found = computeAsked(params);
    askedCache.set(key, found);
  }
  return found;
}

function computeAsked(params: TermMeaningParams): TermInfo[] {
  const { byId, ids } = termBank();
  const explicit = params.terms ? new Set(params.terms) : null;
  const grades = new Set<string>(params.grades ?? (explicit ? [] : DEFAULT_GRADES));
  const strands = params.strands ? new Set<string>(params.strands) : null;
  const deck = params.deck ? new Set<string>(CURATED_DECKS[params.deck]) : null;
  const out: TermInfo[] = [];
  for (const id of ids) {
    const info = byId.get(id)!;
    if (!info.usable) continue;
    if (explicit && !explicit.has(id)) continue;
    if (grades.size > 0 && !grades.has(info.grade)) continue;
    if (strands && !strands.has(info.strand)) continue;
    if (params.language && info.language !== params.language) continue;
    if (deck && !deck.has(id)) continue;
    out.push(info);
  }
  return out;
}

/**
 * Wrong answers for one asked entry, in preference tiers (best first). A candidate is never:
 * the entry itself or one that could fairly be argued to be right too (`confusable`), a different
 * language (an Italian word among English ones gives the answer away), unusable, or from a later grade
 * than the asked set. For a meaning question a candidate whose meaning names the asked term is out too.
 * Tiers: in the asked set before outside it; inside each, same family, then same strand, then the rest.
 * For a term question a candidate named in the shown meaning ("faster than allegro") goes last.
 */
export function distractorTiers(asked: readonly TermInfo[], correct: TermInfo, direction: Direction): TermInfo[][] {
  const { byId, ids } = termBank();
  const inSet = new Set(asked.map((a) => a.id));
  const top = Math.max(gradeRank(correct.grade), ...asked.map((a) => gradeRank(a.grade)));
  const tiers: TermInfo[][] = Array.from({ length: 7 }, () => []);
  for (const id of ids) {
    const c = byId.get(id)!;
    if (!c.usable || c.language !== correct.language || gradeRank(c.grade) > top || confusable(correct, c)) continue;
    if (direction === 'meaning' && meaningMentions(c, correct)) continue;
    const near = c.family === correct.family ? 0 : c.strand === correct.strand ? 1 : 2;
    let tier = (inSet.has(id) ? 0 : 3) + near;
    if (direction === 'term' && meaningMentions(correct, c)) tier = 6;
    tiers[tier]!.push(c);
  }
  return tiers;
}

const countOf = (tiers: TermInfo[][]): number => tiers.reduce((n, t) => n + t.length, 0);

/**
 * Entries that can make a question in this direction: they have enough wrong answers, and (for a term
 * question) a meaning short enough to sit in a prompt of 20 words in either terminology.
 */
const askableCache = new Map<string, TermInfo[]>();
export function askable(params: TermMeaningParams, direction: Direction): TermInfo[] {
  const key = `${keyOf(params)}|${direction}`;
  let found = askableCache.get(key);
  if (!found) {
    found = computeAskable(params, direction);
    askableCache.set(key, found);
  }
  return found;
}

function computeAskable(params: TermMeaningParams, direction: Direction): TermInfo[] {
  const asked = resolveAsked(params);
  const options = params.options ?? DEFAULT_OPTIONS;
  return asked.filter((a) => {
    if (direction === 'term' && !fitsPrompt(a)) return false;
    return countOf(distractorTiers(asked, a, direction)) >= options - 1;
  });
}

const words = (s: string): number => s.trim().split(/\s+/).filter(Boolean).length;

/** "Which Italian term means “…”?" has five words besides the meaning. */
const PROMPT_FRAME_WORDS = 5;
export function fitsPrompt(info: TermInfo): boolean {
  return (['uk', 'us'] as Terminology[]).every((t) => words(info.plain[t]) + PROMPT_FRAME_WORDS <= 20);
}

export function directionsFor(params: TermMeaningParams): Direction[] {
  const d = params.direction ?? 'meaning';
  return d === 'mixed' ? ['meaning', 'term'] : [d];
}
