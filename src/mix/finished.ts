/**
 * What a finished Daily Mix leaves behind for good: the "First mix" badge, in the learner's totals
 * (`mtn:v1:mastery`, so it syncs, exports and is cleared with the rest of the progress). The badge is the whole
 * record; the half-done mix itself is only kept for its day. Added once and never removed. Never throws.
 */

import { emptyCheckpoint } from '../mastery/checkpoint';
import { BADGE } from '../mastery/motivation';
import { createMasteryStore, type MasteryStore } from '../mastery/store';

export function recordFinishedMix(store: MasteryStore = createMasteryStore()): void {
  try {
    const cp = store.readCheckpoint() ?? emptyCheckpoint();
    if (cp.totals.badges.includes(BADGE.firstMix)) return;
    const badges = [...cp.totals.badges, BADGE.firstMix].sort();
    store.writeCheckpoint({ ...cp, totals: { ...cp.totals, badges } });
  } catch {
    // Best effort: the next finished mix records it.
  }
}
