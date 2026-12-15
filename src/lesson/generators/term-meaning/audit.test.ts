import { describe, expect, it } from 'vitest';
import { createRng } from '@/engine/rng';
import type { Terminology } from '@/engine/types';
import { stripRichText } from '@/lesson/player/rich-text';
import { EQUIVALENTS } from '@/games/term-blitz/deck-data';
import { areEquivalent, EXTRA_EQUIVALENTS } from './equivalents';
import { paramsSchema, termMeaning } from './index';
import { confusable, containsTerm, gradeRank, meaningMentions, spellings, termBank, termName, type TermInfo } from './terms';

/**
 * "Never arguably right": the checks that keep a wrong option from being a fair answer.
 *
 * 1. Every pair of entries whose meanings share most of their words is either listed as equivalent
 *    (so never offered against each other) or in REVIEWED_DISTINCT (looked at by hand: the two differ
 *    in one fact, a number or an opposite, which is what the question is testing).
 * 2. Across all grades, hundreds of seeds, both directions and both terminologies, no wrong option is
 *    equivalent to the right one, from another language, from a later grade, or says the asked term.
 */

const { byId } = termBank();
const usable = [...byId.values()].filter((i) => i.usable);

const STOP = new Set('a an the of and or with to in on as by for that than but so if at from is it its are be such one two more other each their them this which who how when where not no into up down over under between you your'.split(' '));
const stem = (w: string) => (w.length > 4 ? w.replace(/(ing|ly|ed|es|s)$/, '') : w);
const content = (s: string): Set<string> => new Set((s.toLowerCase().match(/[a-z]+/g) ?? []).filter((w) => !STOP.has(w)).map(stem));
const overlap = (a: TermInfo, b: TermInfo): number => {
  const A = content(a.plain.uk);
  const B = content(b.plain.uk);
  return [...A].filter((w) => B.has(w)).length / new Set([...A, ...B]).size;
};

/**
 * Groups of entries whose meanings differ in one fact on purpose: every pair inside a group was read by hand
 * and judged not arguable. A wrong option from the same group is a real test of that fact.
 */
const REVIEWED_DISTINCT: readonly (readonly string[])[] = [
  // Heads and hooks: "hollow head and a stem" is not "hollow head and no stem"; one hook is not two or three.
  ['crotchet', 'minim', 'semibreve', 'quaver', 'semiquaver', 'demisemiquaver', 'breve'],
  // Rests: each lasts a different number of beats.
  ['semibreve-rest', 'minim-rest', 'crotchet-rest', 'quaver-rest', 'semiquaver-rest', 'breve-rest'],
  // Time: two, three or four beats; two or three parts to a beat.
  ['duple-time', 'triple-time', 'quadruple-time', 'compound-time', 'simple-time'],
  ['semibreve-rest', 'duple-time'],
  ['triple-time', 'compound-time'],
  // Intervals: a different number of letter names.
  ['2nd', '3rd', '4th', '5th', '6th', '7th', '8th', 'note-name'],
  // Opposites: higher and lower, wider and narrower, major and minor.
  ['treble-clef', 'bass-clef'],
  ['relative-minor', 'relative-major'],
  ['major-interval', 'minor-interval'],
  ['piu-mosso', 'meno-mosso'],
  // Gradual changes: faster, slower, louder, quieter. The learner must tell which.
  ['accelerando', 'ritardando', 'crescendo', 'decrescendo', 'diminuendo'],
  // Loudness steps: "Loud" is not "Moderately loud" or "Very loud".
  ['forte', 'mezzo-forte', 'fortissimo'],
  ['piano', 'mezzo-piano', 'pianissimo'],
];
const reviewedKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const REVIEWED = new Set(
  REVIEWED_DISTINCT.flatMap((g) => g.flatMap((a, i) => g.slice(i + 1).map((b) => reviewedKey(a, b)))),
);

describe('equivalents data', () => {
  it('every id in the extra groups is a glossary entry (a typo would silently allow a bad pair)', () => {
    for (const id of [...EXTRA_EQUIVALENTS.flat(), ...REVIEWED_DISTINCT.flat()]) expect(byId.has(id), id).toBe(true);
  });

  it('the groups of Term Blitz are kept: its pairs are still equivalent here', () => {
    for (const group of EQUIVALENTS) {
      for (let i = 0; i < group.length; i += 1) {
        for (let j = i + 1; j < group.length; j += 1) expect(areEquivalent(group[i]!, group[j]!)).toBe(true);
      }
    }
  });

  it('the pairs the glossary wording makes arguable are all caught', () => {
    for (const [a, b] of [
      ['largo', 'lento'], ['vivo', 'vivace'], ['allegro', 'vivace'], ['vivo', 'animato'], ['giocoso', 'scherzando'],
      ['presto', 'prestissimo'], ['andante', 'moderato'], ['staccato', 'staccatissimo'], ['tenuto', 'sostenuto'],
      ['accent', 'strong-accent'], ['slur', 'tie'], ['octave', '8th'], ['hairpin', 'crescendo'], ['poco', 'poco-a-poco'],
    ] as const) {
      expect(areEquivalent(a, b), `${a} / ${b}`).toBe(true);
    }
  });

  it('opposites are not equivalent: crescendo and decrescendo make a good pair of choices', () => {
    expect(areEquivalent('crescendo', 'decrescendo')).toBe(false);
    expect(areEquivalent('forte', 'piano')).toBe(false);
  });
});

describe('the glossary audit', () => {
  it('every pair of same-language entries with 34 percent of their words in common is listed or reviewed', () => {
    const open: string[] = [];
    for (let i = 0; i < usable.length; i += 1) {
      for (let j = i + 1; j < usable.length; j += 1) {
        const a = usable[i]!;
        const b = usable[j]!;
        if (a.language !== b.language || confusable(a, b)) continue;
        if (overlap(a, b) >= 0.34 && !REVIEWED.has(reviewedKey(a.id, b.id))) {
          open.push(`${a.id} / ${b.id}: "${a.plain.uk}" || "${b.plain.uk}"`);
        }
      }
    }
    expect(open, 'review each pair: add it to EXTRA_EQUIVALENTS (arguable) or REVIEWED_DISTINCT (a fair test)').toEqual([]);
  });

  it('no two entries have word-for-word the same meaning without being listed (the audit would not see them)', () => {
    // They are equivalent by `confusable` anyway; this documents the ones that exist today.
    const seen = new Map<string, string[]>();
    for (const i of usable) seen.set(i.plain.uk.toLowerCase(), [...(seen.get(i.plain.uk.toLowerCase()) ?? []), i.id]);
    const same = [...seen.values()].filter((ids) => ids.length > 1);
    expect(same).toEqual([['decrescendo', 'diminuendo'], ['vivo', 'animato']]);
  });
});

function entryOfName(name: string): TermInfo {
  const found = usable.filter((i) => spellings(i).some((s) => s.toLowerCase() === name.toLowerCase()));
  expect(found.length, name).toBe(1);
  return found[0]!;
}

/** Every entry whose meaning reads as this text, in this terminology. */
function entriesWithMeaning(text: string, t: Terminology): TermInfo[] {
  return usable.filter((i) => i.plain[t].toLowerCase() === stripRichText(text).toLowerCase());
}

const SEEDS = 500;
const ALL = ['start', '1', '2', '3'] as const;

describe('no arguable wrong option, every grade', () => {
  for (const direction of ['meaning', 'term'] as const) {
    for (const t of ['uk', 'us'] as const) {
      it(`${direction} questions, ${t}: ${SEEDS} seeds over each grade, all grades together, and options 4`, () => {
        const sets = [...ALL.map((g) => ({ grades: [g] })), { grades: [...ALL] }, { grades: [...ALL], language: 'it' as const }];
        const askedSeen = new Set<string>();
        for (const set of sets) {
          const params = paramsSchema.safeParse({ ...set, direction, options: 4 });
          if (!params.success) continue; // a grade with too few terms of a kind is rejected, not asked
          for (let seed = 0; seed < SEEDS; seed += 1) {
            const q = termMeaning.generate(params.data, createRng(seed), t);
            const payload = q.payload as { options: { id: string; face: { text: string } }[]; correct: string };
            const right = payload.options.find((o) => o.id === payload.correct)!;
            const wrongs = payload.options.filter((o) => o.id !== payload.correct);
            expect(wrongs).toHaveLength(3);
            // Who is asked, and who is behind each button.
            const asked = direction === 'meaning' ? entryOfName(/“(.+)”/.exec(q.prompt!)![1]!) : entryOfName(right.face.text);
            askedSeen.add(asked.id);
            const behind = (o: { face: { text: string } }): TermInfo[] =>
              direction === 'meaning' ? entriesWithMeaning(o.face.text, t) : [entryOfName(o.face.text)];
            expect(behind(right).map((i) => i.id)).toContain(asked.id);
            const texts = new Set<string>();
            for (const w of wrongs) {
              expect(texts.has(w.face.text.toLowerCase()), `${asked.id}: repeated option`).toBe(false);
              texts.add(w.face.text.toLowerCase());
              const candidates = behind(w);
              expect(candidates.length, `${asked.id}: ${w.face.text}`).toBeGreaterThan(0);
              // Two entries can share a button text (vivo and animato read the same): at least one must be of a grade allowed.
              const top = Math.max(...(set.grades as readonly string[]).map(gradeRank));
              expect(candidates.some((c) => gradeRank(c.grade) <= top), `${asked.id}: ${w.face.text}: later grade`).toBe(true);
              for (const c of candidates) {
                const where = `${direction}/${t} seed ${seed}: ${asked.id} asked, ${c.id} offered`;
                expect(areEquivalent(asked.id, c.id), `${where}: listed as equivalent`).toBe(false);
                expect(confusable(asked, c), `${where}: confusable`).toBe(false);
                expect(c.language, `${where}: language`).toBe(asked.language);
                if (direction === 'meaning') expect(meaningMentions(c, asked), `${where}: names the asked term`).toBe(false);
              }
            }
            // No two wrong options are look-alikes of each other either (largo and lento): a button read by one entry only.
            const single = wrongs.map(behind).filter((x) => x.length === 1).map((x) => x[0]!);
            for (let a = 0; a < single.length; a += 1) {
              for (let b = a + 1; b < single.length; b += 1) {
                expect(confusable(single[a]!, single[b]!), `${direction}/${t} seed ${seed}: ${asked.id} asked, ${single[a]!.id} and ${single[b]!.id} both offered`).toBe(false);
              }
            }
            if (direction === 'meaning') {
              // The right meaning does not spell the term, and no link on the screen opens the asked term's own entry.
              expect(containsTermAny(right.face.text, asked), `${asked.id}: meaning spells the term`).toBe(false);
            }
          }
        }
        expect(askedSeen.size).toBeGreaterThan(40);
      }, 60_000);
    }
  }

  it('every entry that can be asked is asked about, and each question holds up (singleton filter, both directions)', () => {
    let asked = 0;
    for (const info of usable) {
      for (const direction of ['meaning', 'term'] as const) {
        const parsed = paramsSchema.safeParse({ terms: [info.id], direction, options: 4 });
        if (!parsed.success) continue;
        asked += 1;
        for (let seed = 0; seed < 6; seed += 1) {
          const q = termMeaning.generate(parsed.data, createRng(seed), seed % 2 ? 'us' : 'uk');
          const payload = q.payload as { options: { id: string; face: { text: string } }[]; correct: string };
          expect(payload.options).toHaveLength(4);
          const shown = payload.options.map((o) => o.face.text.toLowerCase());
          expect(new Set(shown).size).toBe(4);
          const t: Terminology = seed % 2 ? 'us' : 'uk';
          const wrongs = payload.options.filter((o) => o.id !== payload.correct);
          const behind = wrongs.map((o) => (direction === 'meaning' ? entriesWithMeaning(o.face.text, t) : [entryOfName(o.face.text)]));
          for (const x of behind) for (const c of x) expect(confusable(info, c), `${info.id} asked, ${c.id} offered`).toBe(false);
          const single = behind.filter((x) => x.length === 1).map((x) => x[0]!);
          for (let a = 0; a < single.length; a += 1) {
            for (let b = a + 1; b < single.length; b += 1) {
              expect(confusable(single[a]!, single[b]!), `${info.id} asked, ${single[a]!.id} and ${single[b]!.id} both offered`).toBe(false);
            }
          }
        }
      }
    }
    // Both directions for nearly every usable entry: the short list of exceptions is the long meanings, and terms
    // with too few fair wrong answers left after the equivalents.
    expect(asked).toBeGreaterThan(usable.length * 1.6);
  }, 60_000);

  it('the pairs the task names are never together, over every seed of every deck', () => {
    const banned: [string, string][] = [['largo', 'lento'], ['vivo', 'vivace'], ['allegro', 'vivace'], ['vivo', 'animato']];
    for (const direction of ['meaning', 'term'] as const) {
      for (const deck of ['tempo', 'speed-2-3', 'character-2-3', 'force-2-3'] as const) {
        const parsed = paramsSchema.safeParse({ grades: [...ALL], deck, direction, options: 4 });
        if (!parsed.success) continue;
        for (let seed = 0; seed < SEEDS; seed += 1) {
          const q = termMeaning.generate(parsed.data, createRng(seed), 'uk');
          const payload = q.payload as { options: { face: { text: string } }[] };
          const behind = payload.options.map((o) => (direction === 'term' ? [entryOfName(o.face.text).id] : entriesWithMeaning(o.face.text, 'uk').map((i) => i.id)));
          for (const [a, b] of banned) {
            const together = behind.some((x, i) => x.includes(a) && behind.some((y, j) => j !== i && y.includes(b)));
            expect(together, `${a}/${b} ${direction} ${deck} ${seed}`).toBe(false);
          }
        }
      }
    }
  }, 60_000);
});

function containsTermAny(text: string, asked: TermInfo): boolean {
  return spellings(asked).some((s) => containsTerm(text, s));
}

void termName;
