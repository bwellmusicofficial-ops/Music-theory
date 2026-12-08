import type { Passage } from '../types';
import { exprOf } from './util';

/**
 * Owner question 4 (docs/grades-2-3-platform.md 7): after a D.C. or D.S., a volta group is
 * passed through on its final pass, so only the bracket with the highest ending number
 * is played. Set to false to play no bracket of a group after a jump.
 */
export const PLAY_LAST_ENDING_AFTER_JUMP = true;

export interface VoltaBracket {
  fromBar: number;
  toBar: number;
  endings: number[];
}

/** Brackets, each starting on the bar after the previous one ends, form one group (docs/grades-2-3-platform.md 2.6). */
export function voltaGroups(passage: Passage): VoltaBracket[][] {
  const n = passage.bars.length;
  const brackets = exprOf(passage)
    .voltas.filter((v) => Number.isInteger(v.fromBar) && Number.isInteger(v.toBar) && v.fromBar >= 0 && v.toBar >= v.fromBar && v.toBar < n)
    .map((v) => ({ fromBar: v.fromBar, toBar: v.toBar, endings: v.endings }))
    .sort((a, b) => a.fromBar - b.fromBar);
  const groups: VoltaBracket[][] = [];
  for (const b of brackets) {
    const group = groups[groups.length - 1];
    const last = group?.[group.length - 1];
    if (group && last && b.fromBar === last.toBar + 1) group.push(b);
    else if (!last || b.fromBar > last.toBar) groups.push([b]);
  }
  return groups;
}

/**
 * Bar indexes in playing order (docs/expression.md section 3, "Repeats and navigation").
 *
 * - A `repeat-end` sends playing back to the nearest `repeatStart` at or before
 *   that bar (or bar 0 when there is none); each repeat is taken once.
 * - A `dc` / `dc-al-fine` bar sends playing to bar 0, `ds` / `ds-al-fine` to the
 *   segno bar. The jump happens after the marked bar is played, once only.
 * - After either jump no repeat is taken, and with "al fine" playing stops after
 *   the bar marked `fine`. A plain dc/ds met a second time is simply played on.
 * - Volta brackets (`expression.voltas`): the repeated section starts at the nearest
 *   `repeatStart` before the group (or bar 0). On pass p, only the bracket whose
 *   `endings` contains p is played; if its last bar ends with `repeat-end` playing goes
 *   back to the section start for pass p + 1, otherwise on after the group. After a
 *   D.C./D.S. only the bracket with the highest ending number is played (see
 *   PLAY_LAST_ENDING_AFTER_JUMP). `|: A | B (1.) :| C (2.) |` plays A B A C.
 * - A ds with no segno, or any other problem that `validateExpression` reports,
 *   never makes this loop: every jump is taken at most once.
 */
export function performanceOrder(passage: Passage): number[] {
  const bars = passage.bars;
  const out: number[] = [];
  const segno = bars.findIndex((b) => b.marker === 'segno');
  const taken = new Set<number>();
  let jumped = false;
  let stopAtFine = false;
  const groups = voltaGroups(passage);
  const groupAt = (bar: number) => groups.find((g) => bar >= g[0]!.fromBar && bar <= g[g.length - 1]!.toBar);
  const arrivals = new Map<number, number>();
  /** The bracket being played, while inside a volta group. */
  let active: { bracket: VoltaBracket; group: VoltaBracket[] } | null = null;
  let i = 0;
  while (i < bars.length) {
    const group = groupAt(i);
    if (group && !active) {
      // Arriving at a volta group: choose the bracket for this pass (only ever reached at its first bar).
      const first = group[0]!.fromBar;
      const pass = (arrivals.get(first) ?? 0) + 1;
      arrivals.set(first, pass);
      const highest = Math.max(...group.flatMap((v) => v.endings));
      const wanted = jumped ? (PLAY_LAST_ENDING_AFTER_JUMP ? highest : -1) : pass;
      const chosen = group.find((v) => v.endings.includes(wanted));
      if (!chosen) {
        i = group[group.length - 1]!.toBar + 1;
        continue;
      }
      active = { bracket: chosen, group };
      i = chosen.fromBar;
    }
    const bar = bars[i]!;
    out.push(i);
    if (jumped) {
      if (stopAtFine && bar.marker === 'fine') break;
      if (active && i === active.bracket.toBar) {
        i = active.group[active.group.length - 1]!.toBar + 1;
        active = null;
      } else {
        i += 1;
      }
      continue;
    }
    if (active && i === active.bracket.toBar) {
      const { group: g } = active;
      active = null;
      if (bar.endBarline === 'repeat-end') {
        let back = g[0]!.fromBar - 1;
        while (back > 0 && !bars[back]!.repeatStart) back -= 1;
        i = Math.max(back, 0);
        continue;
      }
      i = g[g.length - 1]!.toBar + 1;
      // A jump written on the last bar of the bracket still applies (below).
      const m = bar.marker;
      if (m === 'dc' || m === 'dc-al-fine') {
        jumped = true;
        stopAtFine = m === 'dc-al-fine';
        i = 0;
      } else if ((m === 'ds' || m === 'ds-al-fine') && segno >= 0) {
        jumped = true;
        stopAtFine = m === 'ds-al-fine';
        i = segno;
      }
      continue;
    }
    if (bar.endBarline === 'repeat-end' && !taken.has(i)) {
      taken.add(i);
      let back = i;
      while (back > 0 && !bars[back]!.repeatStart) back -= 1;
      i = back;
      continue;
    }
    const m = bar.marker;
    if (m === 'dc' || m === 'dc-al-fine') {
      jumped = true;
      stopAtFine = m === 'dc-al-fine';
      i = 0;
      continue;
    }
    if ((m === 'ds' || m === 'ds-al-fine') && segno >= 0) {
      jumped = true;
      stopAtFine = m === 'ds-al-fine';
      i = segno;
      continue;
    }
    i += 1;
  }
  return out;
}
