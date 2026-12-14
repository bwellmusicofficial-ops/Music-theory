import { CURATED_DECKS } from '@/games/term-blitz/deck-data';
import { termBank, termName } from './terms';

/** UK names of the ids of a curated deck. */
export function termsOf(deck: keyof typeof CURATED_DECKS): string[] {
  const { byId } = termBank();
  return CURATED_DECKS[deck].flatMap((id) => (byId.has(id) ? [termName(byId.get(id)!, 'uk')] : []));
}
export const GLOSSARY_IDS_FOR_TEST = () => [...termBank().ids];
