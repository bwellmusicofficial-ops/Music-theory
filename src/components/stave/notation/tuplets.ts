import type { Bar } from '@/engine/types';
import type { Engines } from '../types';

export interface TupletChunk {
  start: number;
  count: number;
  actual: number;
  normal: number;
}

/** Consecutive events with the same ratio, chunked into groups of `actual` events. Display only. */
export function tupletChunks(bar: Bar): TupletChunk[] {
  const chunks: TupletChunk[] = [];
  let i = 0;
  while (i < bar.events.length) {
    const t = bar.events[i].duration.tuplet;
    if (!t) {
      i++;
      continue;
    }
    let j = i;
    while (
      j < bar.events.length &&
      j - i < t.actual &&
      bar.events[j].duration.tuplet?.actual === t.actual &&
      bar.events[j].duration.tuplet?.normal === t.normal
    ) {
      j++;
    }
    chunks.push({ start: i, count: j - i, actual: t.actual, normal: t.normal });
    i = j;
  }
  return chunks;
}

/**
 * Where tuplet brackets go: the groups `rhythm.tupletGroups` finds by length, so a crotchet-and-quaver
 * triplet is one bracket over its two notes. An incomplete group (never in a valid passage) draws a bracket
 * over what is there. If the rhythm engine refuses the bar, the older chunking is used so something still draws.
 */
export function tupletBrackets(e: Engines, bar: Bar): TupletChunk[] {
  try {
    return e.rhythm.tupletGroups(bar).map((g) => ({ start: g.from, count: g.to - g.from + 1, actual: g.actual, normal: g.normal }));
  } catch {
    return tupletChunks(bar);
  }
}
