import { EQUIVALENTS } from '@/games/term-blitz/deck-data';

/**
 * Groups of glossary entries that must never be offered as wrong answers for each other. Every pair inside a
 * group counts. These come on top of Term Blitz's `EQUIVALENTS` (reused as it stands), which was written for
 * the Grade 1 deck and missed many Grade 2 and 3 words: `allegro` and `vivace` read "Quick and lively" and
 * "Lively and quick", and `vivo` and `animato` read word for word the same.
 *
 * The test is whether a fair learner could argue the wrong option is also right, from the glossary wording.
 * It is deliberately generous: leaving out a good distractor costs a little variety, while keeping an arguable
 * one costs a learner marked wrong for a defensible answer. `audit.test.ts` finds pairs whose meanings share
 * most of their words and fails until each is listed here or reviewed in `REVIEWED_DISTINCT`.
 * An id that is not in the glossary fails `audit.test.ts`.
 */
export const EXTRA_EQUIVALENTS: readonly (readonly string[])[] = [
  // Slow words: "Slow", "Slow and calm", "Slow and broad, with a stately feel", "Very slow and solemn".
  ['adagio', 'lento', 'largo', 'grave'],
  ['adagio', 'tranquillo', 'dolce'],
  ['largo', 'maestoso'],
  // Middle speeds: a walking pace is a moderate speed.
  ['andante', 'moderato', 'andantino'],
  // Quick and lively words.
  ['allegro', 'allegretto', 'vivace', 'vivo', 'animato', 'con-moto', 'presto', 'prestissimo'],
  ['animato', 'vivo', 'giocoso', 'scherzando', 'energico'],
  // Strong, bold, heavy and forceful playing.
  ['energico', 'con-forza', 'risoluto', 'agitato', 'pesante', 'alla-marcia', 'maestoso', 'marcato', 'animato', 'vivo'],
  ['sforzando', 'accent', 'strong-accent', 'marcato'],
  // Soft, light and gentle playing.
  ['dolce', 'piano', 'leggiero', 'grazioso'],
  ['cantabile', 'espressivo'],
  // Slowing down and speeding up.
  ['ritardando', 'rallentando', 'ritenuto', 'allargando', 'meno-mosso'],
  ['accelerando', 'piu-mosso'],
  // The hairpin is the sign for crescendo and for decrescendo (but those two are opposites, so not paired).
  ['hairpin', 'crescendo'],
  ['hairpin', 'decrescendo'],
  ['hairpin', 'diminuendo'],
  // Little words.
  ['poco', 'poco-a-poco'],
  ['piu', 'piu-mosso'],
  ['meno', 'meno-mosso'],
  ['piu', 'molto'],
  ['meno', 'poco'],
  ['non-troppo', 'poco'],
  ['con', 'con-forza'],
  ['con', 'con-moto'],
  // Touch and articulation.
  ['staccato', 'staccatissimo', 'semi-staccato'],
  ['tenuto', 'sostenuto', 'semi-staccato', 'legato'],
  ['accent', 'strong-accent', 'marcato'],
  ['slur', 'tie'],
  // Repeats and navigation.
  ['repeat-marks', 'da-capo', 'dal-segno', 'volta-bracket'],
  ['segno', 'dal-segno'],
  ['multi-bar-rest', 'rest', 'semibreve-rest', 'breve-rest'],
  // Pitch and rhythm basics.
  ['octave', '8th'],
  ['musical-alphabet', 'note-name'],
  ['accidental', 'sharp', 'flat', 'natural'],
  ['pulse', 'beat'],
  ['crotchet', 'demisemiquaver'],
  // Time signatures and time words.
  ['common-time', 'quadruple-time'],
  ['alla-breve', 'duple-time'],
  ['time-signature', 'common-time'],
  ['time-signature', 'alla-breve'],
  ['simple-time', 'duple-time'],
  ['simple-time', 'triple-time'],
  ['simple-time', 'quadruple-time'],
  // Keys, scales and intervals: a general entry and its specific kinds.
  ['minor', 'minor-key', 'minor-triad', 'natural-minor-scale', 'harmonic-minor-scale', 'melodic-minor-scale', 'relative-minor', 'minor-interval'],
  ['key', 'minor-key'],
  ['scale', 'natural-minor-scale'],
  ['scale', 'harmonic-minor-scale'],
  ['scale', 'melodic-minor-scale'],
  ['interval', 'perfect-interval'],
  ['interval', 'major-interval'],
  ['interval', 'minor-interval'],
  ['interval', '8th'],
  ['perfect-interval', '4th', '5th', '8th'],
  ['major-interval', '2nd', '3rd', '6th', '7th'],
  ['minor-interval', '2nd', '3rd', '6th', '7th'],
  ['chord', 'major-triad'],
  ['chord', 'minor-triad'],
  ['triad', 'major-triad'],
  ['triad', 'minor-triad'],
];

const pairKey = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`);

const PAIRS: ReadonlySet<string> = (() => {
  const pairs = new Set<string>();
  for (const group of [...EQUIVALENTS, ...EXTRA_EQUIVALENTS]) {
    for (let i = 0; i < group.length; i += 1) {
      for (let j = i + 1; j < group.length; j += 1) pairs.add(pairKey(group[i]!, group[j]!));
    }
  }
  return pairs;
})();

/** True when the two ids are the same entry or must never be offered against each other. */
export const areEquivalent = (a: string, b: string): boolean => a === b || PAIRS.has(pairKey(a, b));
