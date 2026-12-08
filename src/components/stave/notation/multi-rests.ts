import type { Passage } from '@/engine/types';

/**
 * The multi-bar rests of a passage that can be drawn as one: first bar of each range, mapped to its bar count.
 * An entry is ignored (its bars are drawn as ordinary whole-bar rests) when it is shorter than two bars, runs
 * past the end, overlaps another, or holds a bar that is not a single rest (docs/grades-2-3-platform.md 2.7, rule 13).
 */
export function multiRestRanges(passage: Passage): Map<number, number> {
  const out = new Map<number, number>();
  const taken = new Set<number>();
  for (const m of passage.expression?.multiBarRests ?? []) {
    if (!Number.isInteger(m.bar) || !Number.isInteger(m.count) || m.count < 2 || m.bar < 0 || m.bar + m.count > passage.bars.length) continue;
    let ok = true;
    for (let k = 0; k < m.count; k++) {
      const b = passage.bars[m.bar + k];
      if (taken.has(m.bar + k) || b.events.length !== 1 || b.events[0].kind !== 'rest') ok = false;
    }
    if (!ok) continue;
    for (let k = 0; k < m.count; k++) taken.add(m.bar + k);
    out.set(m.bar, m.count);
  }
  return out;
}

/** Bars that are drawn inside an earlier bar's multi-bar rest (every bar of a range but its first). */
export function hiddenRestBars(ranges: Map<number, number>): Set<number> {
  const hidden = new Set<number>();
  ranges.forEach((count, first) => {
    for (let k = 1; k < count; k++) hidden.add(first + k);
  });
  return hidden;
}
