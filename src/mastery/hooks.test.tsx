import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ATTEMPTS_KEY } from '../lesson/progress/local';
import { MASTERY_KEY, createMasteryStore, type StoredMix } from './store';
import { useLearnerModel, useMixProgress } from './hooks';
import { attempt, DAY, MIN, randomAttempts, T0, utcClock } from './test-util';

function storageWith(data: Record<string, string>): Storage {
  const map = new Map(Object.entries(data));
  return {
    get length() { return map.size; },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => void map.delete(k),
    setItem: (k, v) => void map.set(k, v),
  };
}

describe('useLearnerModel', () => {
  it('starts loading, then gives the model, mistakes and answers', async () => {
    const attempts = [
      ...randomAttempts(2, 30, 200),
      attempt({ lessonId: 'lx', questionId: 'qx', correct: false, score: 0, atMs: T0 + 44 * DAY }),
    ];
    const s = storageWith({ [ATTEMPTS_KEY]: JSON.stringify(attempts) });
    const store = createMasteryStore({ storage: s, clock: utcClock });
    const now = T0 + 45 * DAY;
    const { result } = renderHook(() => useLearnerModel({ store, clock: utcClock, nowFn: () => now }));
    expect(result.current.status === 'loading' || result.current.status === 'ready').toBe(true);
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(Object.keys(result.current.model.skills).length).toBeGreaterThan(0);
    expect(result.current.model.totals.xp).toBeGreaterThan(0);
    expect(result.current.mistakes.some((m) => m.lessonId === 'lx')).toBe(true);
    expect(result.current.today).toBe(utcClock.dayIndex(now));
    expect(s.getItem(MASTERY_KEY)).not.toBeNull();
  });

  it('survives an empty or corrupt store without throwing', async () => {
    const s = storageWith({ [ATTEMPTS_KEY]: 'garbage', [MASTERY_KEY]: '{' });
    const store = createMasteryStore({ storage: s, clock: utcClock });
    const { result } = renderHook(() => useLearnerModel({ store, clock: utcClock, nowFn: () => T0 }));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.model.skills).toEqual({});
  });

  it('refresh picks up new answers and re-opening keeps the same checkpoint', async () => {
    const s = storageWith({ [ATTEMPTS_KEY]: JSON.stringify(randomAttempts(5, 30, 150)) });
    const store = createMasteryStore({ storage: s, clock: utcClock });
    const now = T0 + 50 * DAY;
    const { result } = renderHook(() => useLearnerModel({ store, clock: utcClock, nowFn: () => now }));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    const first = result.current.checkpoint;
    const xp = result.current.model.totals.xp;
    s.setItem(ATTEMPTS_KEY, JSON.stringify([...randomAttempts(5, 30, 150), attempt({ skill: 'skill.z', atMs: now - MIN })]));
    act(() => result.current.refresh());
    await waitFor(() => expect(result.current.model.skills['skill.z']).toBeDefined());
    expect(result.current.checkpoint).toEqual(first);
    expect(result.current.model.totals.xp).toBeGreaterThan(xp);
  });
});

describe('useMixProgress', () => {
  const mix: StoredMix = {
    day: 7, seed: 3, position: 0,
    plan: { status: 'all-caught-up', mode: 'daily', items: [], budgetSeconds: 300, plannedSeconds: 0, backlog: false, fixupsOpen: 0 },
  };
  it('saves, reloads for the same day and clears', async () => {
    const store = createMasteryStore({ storage: storageWith({}), clock: utcClock });
    const a = renderHook(() => useMixProgress(7, { store }));
    await waitFor(() => expect(a.result.current.loaded).toBe(true));
    expect(a.result.current.saved).toBeNull();
    act(() => a.result.current.save(mix));
    expect(a.result.current.saved).toEqual(mix);
    const b = renderHook(() => useMixProgress(7, { store }));
    await waitFor(() => expect(b.result.current.saved).toEqual(mix));
    const c = renderHook(() => useMixProgress(8, { store }));
    await waitFor(() => expect(c.result.current.loaded).toBe(true));
    expect(c.result.current.saved).toBeNull();
    act(() => b.result.current.clear());
    expect(b.result.current.saved).toBeNull();
  });

  it('does not read, and so never deletes, a saved mix while the day is not known', async () => {
    const s = storageWith({});
    const store = createMasteryStore({ storage: s, clock: utcClock });
    store.writeMix(mix);
    const { result, rerender } = renderHook(({ day }: { day: number | null }) => useMixProgress(day, { store }), { initialProps: { day: null as number | null } });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.loaded).toBe(false);
    expect(result.current.saved).toBeNull();
    expect(store.readMix(7)).toEqual(mix); // still on the device
    rerender({ day: 7 });
    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.saved).toEqual(mix);
  });
});
