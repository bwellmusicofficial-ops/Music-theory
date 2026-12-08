import type { Passage } from '../types';
import { exprOf, layoutOf, resolve } from './util';

/**
 * Owner question 1 (docs/grades-2-3-platform.md 7): which printed forms count as
 * semi-staccato. Default (until the owner rules): both. Set one to false to drop it.
 */
export const SEMI_STACCATO_FORMS: { staccatoWithTenuto: boolean; dotsUnderSlur: boolean } = {
  staccatoWithTenuto: true,
  dotsUnderSlur: true,
};

/**
 * api.ts `ExpressionEngine.semiStaccato` (docs/grades-2-3-platform.md 2.2).
 * Semi-staccato is written in one of two printed ways, and both count:
 * - staccato and tenuto on the same note;
 * - staccato dots under a slur, when EVERY note the slur covers (tie
 *   continuations aside) carries staccato. A slur that only ends on a staccato
 *   note is a phrase ending, not semi-staccato.
 */
export function semiStaccato(passage: Passage): boolean[][] {
  const layout = layoutOf(passage);
  const x = exprOf(passage);
  const out = passage.bars.map((bar) => bar.events.map(() => false));
  const isStaccato = (k: number) => {
    const ev = layout.flat[k]!.ev;
    return ev.kind === 'note' && (ev.articulations ?? []).includes('staccato');
  };

  layout.flat.forEach((f) => {
    if (f.ev.kind !== 'note') return;
    const arts = f.ev.articulations ?? [];
    if (SEMI_STACCATO_FORMS.staccatoWithTenuto && arts.includes('staccato') && arts.includes('tenuto')) out[f.bar]![f.event] = true;
  });

  for (const s of SEMI_STACCATO_FORMS.dotsUnderSlur ? x.slurs : []) {
    const a = resolve(layout, s.from);
    const b = resolve(layout, s.to);
    if (a === undefined || b === undefined || b < a) continue;
    const notes: number[] = [];
    for (let k = a; k <= b; k++) {
      if (layout.flat[k]!.ev.kind === 'note' && !layout.continuation[k]) notes.push(k);
    }
    if (notes.length < 2 || !notes.every(isStaccato)) continue;
    for (const k of notes) out[layout.flat[k]!.bar]![layout.flat[k]!.event] = true;
  }
  return out;
}
