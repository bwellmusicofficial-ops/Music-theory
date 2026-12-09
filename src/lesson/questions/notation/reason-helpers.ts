import type { Terminology } from '@/engine/types';
/**
 * Helpers for building `reason` text (docs/question-payloads.md 1.4).
 *
 * Reasons are written in UK terms and every term with a US equivalent is a
 * glossary link, so the player's renderer can swap it.
 */

import { TheoryError } from '@/engine/api';
import { pitch } from '@/engine/pitch';
import { rhythm } from '@/engine/rhythm';
import type { Duration, Fraction, PitchClass, TimeSignature } from '@/engine/types';

/** `[[bar|bar]]` and `[[bar|Bar]]`. */
export const BAR = '[[bar|bar]]';
export const BAR_CAP = '[[bar|Bar]]';

function dotWord(d: Duration): string {
  return d.dots === 1 ? 'dotted ' : d.dots === 2 ? 'double-dotted ' : '';
}

/** `dotted [[minim|minim]]`. The glossary id is the engine note value id. */
export function nv(d: Duration): string {
  return `${dotWord(d)}[[${d.value}|${d.value}]]`;
}

/** As `nv` with an `s` added inside the shown text: `[[crotchet|crotchets]]`. */
export function nvs(d: Duration): string {
  return `${dotWord(d)}[[${d.value}|${d.value}s]]`;
}

/** `pitch.displayPitchClass`, e.g. `F♯`. */
export function pitchName(pc: PitchClass): string {
  return pitch.displayPitchClass(pc);
}

const LINES_AND_SPACES: Record<number, string> = {
  0: 'on the bottom line',
  1: 'in the bottom space',
  2: 'on the second line',
  3: 'in the second space',
  4: 'on the middle line',
  5: 'in the third space',
  6: 'on the fourth line',
  7: 'in the top space',
  8: 'on the top line',
  9: 'just above the top line',
  [-1]: 'just below the bottom line',
  10: 'on the first ledger line above the [[stave|stave]]',
  [-2]: 'on the first ledger line below the [[stave|stave]]',
  11: 'just above the first ledger line above the [[stave|stave]]',
  [-3]: 'just below the first ledger line below the [[stave|stave]]',
  12: 'on the second ledger line above the [[stave|stave]]',
  [-4]: 'on the second ledger line below the [[stave|stave]]',
  // Grade 3 reaches three ledger lines (owner ruling 19, 7 Dec 2026).
  13: 'just above the second ledger line above the [[stave|stave]]',
  [-5]: 'just below the second ledger line below the [[stave|stave]]',
  14: 'on the third ledger line above the [[stave|stave]]',
  [-6]: 'on the third ledger line below the [[stave|stave]]',
};

/** A stave position (`pitch.stavePosition`) in words. "stave" is a glossary link so US learners see "staff". */
export function where(pos: number): string {
  if (!Number.isInteger(pos)) throw new TheoryError(`where: stave position must be an integer, got ${pos}`);
  if (pos < -6) return 'far below the [[stave|stave]]';
  if (pos > 14) return 'far above the [[stave|stave]]';
  return LINES_AND_SPACES[pos] as string;
}

const QUARTER_TEXT = ['', '¼', '½', '¾'];
const THIRD_TEXT = ['', '⅓', '⅔'];

/** `[[crotchet|crotchet]]` or, plural, `[[crotchet|crotchets]]`: the glossary id is the note value. */
function valueLink(value: Duration['value'], plural: boolean, terminology: Terminology = 'uk'): string {
  // The glossary id is always the UK name; the shown word follows the terminology switch.
  return `[[${value}|${rhythm.noteValueName({ value, dots: 0 }, terminology)}${plural ? 's' : ''}]]`;
}

/** The plain note value whose length is exactly `len`, if there is one. */
function plainValueOf(len: Fraction): Duration['value'] | undefined {
  return rhythm.noteValues().find((value) => rhythm.compareFractions(rhythm.durationLength({ value, dots: 0 }), len) === 0);
}

/**
 * `count` as a number: whole part then ¼ ½ ¾ (or ⅓ ⅔ for triplet lengths), or
 * `null` when it is neither a whole number of quarters nor of thirds.
 */
function countText(count: Fraction): { text: string; plural: boolean } | null {
  for (const [parts, symbols] of [
    [4, QUARTER_TEXT],
    [3, THIRD_TEXT],
  ] as const) {
    const total = (count.n * parts) / count.d;
    if (!Number.isInteger(total)) continue;
    const whole = Math.floor(total / parts);
    const symbol = symbols[total % parts] as string;
    const text = whole === 0 && symbol !== '' ? symbol : `${whole}${symbol}`;
    return { text, plural: total > parts };
  }
  return null;
}

/**
 * A length in words, counted the way the time signature is counted (owner
 * ruling 7, 7 Dec 2026):
 *
 * - x/4: beats, as ever ("2 beats", "1½ beats").
 * - 2/2, 3/2, 4/2: "{n} minim beats". 3/8 (and other simple x/8, x/16): "{n} quaver beats".
 * - Compound time (6/8, 9/8, 12/8 and the x/16 and x/4 forms): the length in
 *   the division by name, "7 quavers", "1 quaver".
 *
 * Whole numbers are digits; quarters are ¼ ½ ¾ after the whole part, and
 * triplet lengths are ⅓ ⅔. Never a decimal: a length that is neither (a
 * demisemiquaver in 4/4 is ⅛ beat) is written in the smallest note value that
 * divides it ("1 demisemiquaver", "3 demisemiquavers"). The singular is used
 * for a count of 1 or less.
 */
export function beats(len: Fraction, time: TimeSignature, terminology: Terminology = 'uk'): string {
  const kind = rhythm.metreKind(time);
  // Irregular metres have no felt beat: count the written beat unit.
  const unit: Duration = kind === 'irregular' ? { value: plainValueOf({ n: 1, d: time.beatUnit }) ?? 'crotchet', dots: 0 } : rhythm.beatInfo(time).countUnit;
  const unitLen = rhythm.durationLength(unit);
  const count = { n: len.n * unitLen.d, d: len.d * unitLen.n };
  const counted = countText(count);
  if (counted) {
    const { text, plural } = counted;
    if (kind === 'compound') return `${text} ${valueLink(unit.value, plural, terminology)}`;
    if (unit.value === 'crotchet') return `${text} ${plural ? 'beats' : 'beat'}`;
    return `${text} ${valueLink(unit.value, false, terminology)} ${plural ? 'beats' : 'beat'}`;
  }
  // Not a count the reader can say in beats: the smallest note value that divides the length.
  const least = [...rhythm.noteValues()]
    .map((value) => ({ value, length: rhythm.durationLength({ value, dots: 0 }) }))
    .sort((a, b) => rhythm.compareFractions(a.length, b.length))
    .find(({ length }) => Number.isInteger((len.n * length.d) / (len.d * length.n)));
  if (least) {
    const n = (len.n * least.length.d) / (len.d * least.length.n);
    return `${n} ${valueLink(least.value, n > 1, terminology)}`;
  }
  throw new TheoryError(`beats: no way to put ${len.n}/${len.d} of a semibreve into words`);
}

/**
 * The pulse by name, for a template that says "each ... beat": "beat" in x/4,
 * "[[minim|minim]] beat" in x/2, "[[quaver|quaver]] beat" in x/8 simple time,
 * "dotted [[crotchet|crotchet]] beat" in compound time.
 */
export function beatName(time: TimeSignature, terminology: Terminology = 'uk'): string {
  if (rhythm.metreKind(time) === 'irregular') return 'beat';
  const { beat } = rhythm.beatInfo(time);
  const dotted = beat.dots === 1 ? 'dotted ' : '';
  return beat.value === 'crotchet' && dotted === '' ? 'beat' : `${dotted}${valueLink(beat.value, false, terminology)} beat`;
}

/** 1st, 2nd, 3rd, 4th ... */
export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`;
}

/** "a", "a and b", "a, b and c". */
export function joinList(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** The difference between two lengths, always positive. */
export function absDiff(a: Fraction, b: Fraction): Fraction {
  const [hi, lo] = rhythm.compareFractions(a, b) >= 0 ? [a, b] : [b, a];
  return rhythm.addFractions(hi, { n: -lo.n, d: lo.d });
}
