import { describe, expect, it } from 'vitest';
import { BADGE } from '../mastery/motivation';
import { createMasteryStore, MASTERY_KEY } from '../mastery/store';
import { clearDeviceData } from '../app/(site)/settings/clear-device-data';
import { recordFinishedMix } from './finished';

describe('recordFinishedMix', () => {
  it('keeps the First mix badge once, through a later open, until the device is cleared', () => {
    localStorage.clear();
    const store = createMasteryStore({ storage: localStorage });
    recordFinishedMix(store);
    const saved = localStorage.getItem(MASTERY_KEY);
    recordFinishedMix(store);
    expect(localStorage.getItem(MASTERY_KEY)).toBe(saved);
    expect(store.open(Date.now() + 40 * 86_400_000).model.totals.badges).toEqual([BADGE.firstMix]);
    clearDeviceData(localStorage);
    expect(store.readCheckpoint()).toBeNull();
  });

  it('keeps the badges already held', () => {
    localStorage.clear();
    const store = createMasteryStore({ storage: localStorage });
    recordFinishedMix(store);
    const cp = store.readCheckpoint()!;
    store.writeCheckpoint({ ...cp, totals: { ...cp.totals, xp: 120, badges: ['first-steps'] } });
    recordFinishedMix(store);
    expect(store.readCheckpoint()!.totals).toMatchObject({ xp: 120, badges: ['first-mix', 'first-steps'] });
  });
});
