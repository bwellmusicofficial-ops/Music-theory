import { stripRichText, displayTerm } from '@/lesson/player/rich-text';
import type { Terminology } from '@/engine/types';
import type { GlossaryEntry } from '@/lesson/schema';
import { CURATED_DECKS, FAMILIES } from '@/games/term-blitz/deck-data';
import start from '../../../../content/glossary/start.json';
import grade1 from '../../../../content/glossary/1.json';
import grade2 from '../../../../content/glossary/2.json';
import grade3 from '../../../../content/glossary/3.json';
import { areEquivalent } from './equivalents';

/**
 * The glossary as the generator sees it. A generator is pure and synchronous, so the glossary files are
 * imported, not read with fs. A new grade's glossary file needs one import line here (`generate.test.ts`
 * fails until it is added).
 */
export const GLOSSARY_FILES = { start, '1': grade1, '2': grade2, '3': grade3 } as unknown as Readonly<
  Record<string, readonly GlossaryEntry[]>
>;

/** Grades in teaching order. A distractor is never from a later grade than the grades being asked. */
const GRADE_RANK: Readonly<Record<string, number>> = { start: 0, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8 };
export const gradeRank = (grade: string): number => GRADE_RANK[grade] ?? 99;

/** The most words a meaning may have: it is an answer button on a phone, and it is quoted in a marking reason (40 words). */
export const MAX_MEANING_WORDS = 20;

export interface TermInfo {
  id: string;
  /** UK name, as the glossary writes it. */
  term: string;
  us?: string;
  language: GlossaryEntry['language'];
  grade: GlossaryEntry['grade'];
  strand: GlossaryEntry['strand'];
  /** Term Blitz's family (`deck-data.ts`), or the strand when the entry has none. */
  family: string;
  /** The glossary's first sentence, RichText with its links, in each terminology. No abbreviations, never cut. */
  meaning: Record<Terminology, string>;
  /** The same, with markers removed (for comparing and counting words). */
  plain: Record<Terminology, string>;
  /** True when the meaning contains the term itself, in either terminology (it would give the answer away). */
  selfReferring: boolean;
  /** Fit for a question: not self-referring and short enough. */
  usable: boolean;
}

/**
 * UK note, bar and step words. A US learner must never read one: the glossary gives a `us` name for each term,
 * and its definitions link them so they swap. Text where one is left over (an entry with no `us` name, or a
 * definition that writes the word without a link) is not usable for US learners, so the entry is left out.
 */
const UK_ONLY = /\b(crotchets?|minims?|semibreves?|quavers?|semiquavers?|bars?|staves|stave|tones?|semitones?)\b/i;
const US_ONLY = /\b(quarter (note|rest)s?|half (note|rest|step)s?|whole (note|rest|step)s?|eighth (note|rest)s?|sixteenth (note|rest)s?|measures?|staff)\b/i;
const readsRight = (name: { uk: string; us: string }, meaning: { uk: string; us: string }): boolean => {
  const clean = (x: string) => x.replace(/bar lines?/gi, '');
  return !UK_ONLY.test(clean(name.us)) && !UK_ONLY.test(clean(meaning.us)) && !US_ONLY.test(clean(name.uk)) && !US_ONLY.test(clean(meaning.uk));
};

const wordCount = (s: string): number => s.trim().split(/\s+/).filter(Boolean).length;

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** True when `text` contains `term` as whole words, allowing a plural "s" or "es". */
export function containsTerm(text: string, term: string): boolean {
  const t = term.trim();
  if (!t) return false;
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegExp(t)}(s|es)?(?![\\p{L}\\p{N}])`, 'iu').test(text);
}

/** First sentence: it ends at ".", "!" or "?" followed by a space and a capital, a digit or a link, or at the end. */
function firstSentence(text: string): string {
  const t = text.trim();
  const m = /^[\s\S]*?[.!?](?=\s+(?:\[\[|\*)?[A-Z0-9♩]|\s+\[\[|\s*$)/.exec(t);
  return (m ? m[0] : t).trim();
}

/** Abbreviation brackets such as " (cresc.)" are left out: letters and dots only, so "(2/4)" stays. */
const ABBREVIATION = /\s*\(([A-Za-z][A-Za-z.]{0,9})\)/g;

function richMeaning(definition: string, t: Terminology, lookup: (id: string) => GlossaryEntry | undefined): string {
  const bare = definition.replace(ABBREVIATION, '').replace(/\s+([.,;:!?])/g, '$1');
  return firstSentence(bare)
    .replace(/\[\[([^\]|]+)\|([^\]]*)\]\]/g, (_m, id: string, shown: string) => `[[${id}|${displayTerm(shown, lookup(id.trim()), t)}]]`)
    .replace(/\[\[([^\]|]+)\]\]/g, (_m, id: string) => `[[${id}|${displayTerm(id, lookup(id.trim()), t)}]]`);
}

let cache: { entries: readonly GlossaryEntry[]; byId: ReadonlyMap<string, TermInfo>; ids: readonly string[] } | null = null;

/** Every glossary entry in glossary order (start, 1, 2, 3), worked out once. */
export function termBank(): { entries: readonly GlossaryEntry[]; byId: ReadonlyMap<string, TermInfo>; ids: readonly string[] } {
  if (cache) return cache;
  const entries = Object.values(GLOSSARY_FILES).flat();
  const lookupMap = new Map(entries.map((e) => [e.id, e]));
  const lookup = (id: string) => lookupMap.get(id);
  const byId = new Map<string, TermInfo>();
  for (const e of entries) {
    const meaning = { uk: richMeaning(e.definition, 'uk', lookup), us: richMeaning(e.definition, 'us', lookup) };
    const plain = { uk: stripRichText(meaning.uk), us: stripRichText(meaning.us) };
    const spellings = e.us ? [e.term, e.us] : [e.term];
    // The meaning gives the answer away if it spells the term, links to the term's own entry (a tap would show the
    // definition), or only repeats the entry's name ("Ottava, meaning eighth." for 8va: the real meaning is in the next sentence).
    const linksToSelf = [...meaning.uk.matchAll(/\[\[([^\]|]+)/g)].some((m) => m[1]!.trim() === e.id);
    const onlyNamesIt = plain.uk.toLowerCase().startsWith(e.id.toLowerCase());
    const selfReferring =
      linksToSelf || onlyNamesIt || spellings.some((s) => containsTerm(plain.uk, s) || containsTerm(plain.us, s));
    const short = wordCount(plain.uk) <= MAX_MEANING_WORDS && wordCount(plain.us) <= MAX_MEANING_WORDS;
    byId.set(e.id, {
      id: e.id,
      term: e.term,
      us: e.us,
      language: e.language,
      grade: e.grade,
      strand: e.strand,
      family: FAMILIES[e.id] ?? e.strand,
      meaning,
      plain,
      selfReferring,
      usable: !selfReferring && short && readsRight({ uk: e.term, us: e.us ?? e.term }, plain),
    });
  }
  cache = { entries, byId, ids: entries.map((e) => e.id) };
  return cache;
}

/** The name a learner sees for the term: the US word for a US learner when the glossary gives one. */
export const termName = (info: TermInfo, t: Terminology): string => (t === 'us' && info.us ? info.us : info.term);

export const capitalFirst = (s: string): string => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

/** The spellings a learner could see for this term, so a check works in either terminology. */
export const spellings = (info: TermInfo): string[] => (info.us ? [info.term, info.us] : [info.term]);

const mentionCache = new Map<string, boolean>();

/** True when the meaning of `holder` spells `asked` or links to its entry. Remembered: it is asked thousands of times. */
export function meaningMentions(holder: TermInfo, asked: TermInfo): boolean {
  const key = `${holder.id}|${asked.id}`;
  let found = mentionCache.get(key);
  if (found === undefined) {
    const linked = [...holder.meaning.uk.matchAll(/\[\[([^\]|]+)/g)].some((m) => m[1]!.trim() === asked.id);
    found = linked || spellings(asked).some((s) => containsTerm(holder.plain.uk, s) || containsTerm(holder.plain.us, s));
    mentionCache.set(key, found);
  }
  return found;
}

/** Two entries that could not fairly be told apart from each other's meaning: listed pairs, or word for word the same. */
export function confusable(a: TermInfo, b: TermInfo): boolean {
  if (areEquivalent(a.id, b.id)) return true;
  return a.plain.uk.toLowerCase() === b.plain.uk.toLowerCase() || a.plain.us.toLowerCase() === b.plain.us.toLowerCase();
}

export { CURATED_DECKS };
