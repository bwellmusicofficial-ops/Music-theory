import type { Passage } from '../types';
import { layoutOf, resolve } from './util';

/**
 * api.ts `ExpressionEngine.octaveShifts` (docs/grades-2-3-platform.md 2.5).
 * Pitches in a passage are WRITTEN pitches. Under an 8va sign they sound an
 * octave higher, so every event from `from` to `to` (inclusive) gets 1.
 */
export function octaveShifts(passage: Passage): number[][] {
  const layout = layoutOf(passage);
  const out = passage.bars.map((bar) => bar.events.map(() => 0));
  for (const o of passage.expression?.ottava ?? []) {
    const a = resolve(layout, o.from);
    const b = resolve(layout, o.to);
    if (a === undefined || b === undefined || b < a) continue;
    const shift = o.kind === '8va' ? 1 : 0;
    for (let k = a; k <= b; k++) out[layout.flat[k]!.bar]![layout.flat[k]!.event] = shift;
  }
  return out;
}
