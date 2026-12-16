'use client';

/**
 * React hooks over the device store (src/mastery/store.ts). Nothing here throws into the UI: the store is
 * defensive and a failed read gives an empty model. Reads happen after mount (never during server render),
 * so first paint is `status: 'loading'`, not zeros dressed up as data.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { setAttemptTrimmer } from '../lesson/progress/local';
import { emptyCheckpoint } from './checkpoint';
import { createMasteryStore, localDayClock, type MasteryStore, type OpenResult, type StoredMix } from './store';
import type { DayClock } from './types';

export interface LearnerModelState extends Pick<OpenResult, 'model' | 'mistakes' | 'attempts' | 'checkpoint' | 'opts'> {
  /** 'loading' on the server and during hydration. */
  status: 'loading' | 'ready';
  /** Epoch ms the data was read; fixed per read so renders are stable. */
  now: number;
  /** Local day index of `now`. */
  today: number;
  /** Re-reads storage now (call after an answer or a mix is recorded). */
  refresh(): void;
}

export interface UseLearnerModelOptions {
  store?: MasteryStore;
  clock?: DayClock;
  /** Injected for tests; defaults to Date.now. */
  nowFn?: () => number;
}

function emptyState(clock: DayClock): Omit<LearnerModelState, 'refresh'> {
  const cp = emptyCheckpoint();
  return {
    status: 'loading',
    model: { skills: {}, totals: cp.totals, settledThrough: 0 },
    mistakes: [],
    attempts: [],
    checkpoint: cp,
    opts: { untimed: false },
    now: 0,
    today: clock.dayIndex(0),
  };
}

/** Re-read when another tab writes, or when the page comes back from the background. */
function useReloadTick(): [number, () => void] {
  const [tick, setTick] = useState(0);
  const bump = useCallback(() => setTick((n) => n + 1), []);
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') bump();
    };
    window.addEventListener('storage', bump);
    window.addEventListener('pageshow', bump);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('storage', bump);
      window.removeEventListener('pageshow', bump);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [bump]);
  return [tick, bump];
}

/**
 * The learner's model, the mistake bank and the answers held. Opening settles old answers into the
 * checkpoint (once; opening again changes nothing) and makes the store settle before the device trims
 * stored answers.
 */
export function useLearnerModel(options: UseLearnerModelOptions = {}): LearnerModelState {
  const clock = options.clock ?? localDayClock;
  const store = useMemo(() => options.store ?? createMasteryStore({ clock }), [options.store, clock]);
  const nowFn = options.nowFn;
  const [tick, refresh] = useReloadTick();
  const [state, setState] = useState(() => emptyState(clock));

  useEffect(() => {
    setAttemptTrimmer(store.trimmer());
  }, [store]);

  useEffect(() => {
    let cancelled = false;
    // Read after mount, off the effect's own turn (no server render, no state set synchronously in the effect).
    void Promise.resolve().then(() => {
      if (cancelled) return;
      let r: OpenResult;
      try {
        r = store.open(nowFn ? nowFn() : Date.now());
      } catch {
        return;
      }
      setState({
        status: 'ready',
        model: r.model,
        mistakes: r.mistakes,
        attempts: r.attempts,
        checkpoint: r.checkpoint,
        opts: r.opts,
        now: r.now,
        today: clock.dayIndex(r.now),
      });
    });
    return () => {
      cancelled = true;
    };
  }, [store, clock, nowFn, tick]);

  return { ...state, refresh };
}

export interface MixProgress {
  loaded: boolean;
  /** Today's saved plan and where the learner got to, or null (build one). */
  saved: StoredMix | null;
  save(mix: StoredMix): void;
  clear(): void;
}

/**
 * A half-done Daily Mix for local day `today` (a plan from an earlier day reads as none, and is deleted).
 * Pass `null` until the real day is known (`useLearnerModel` is `'ready'`): while it is null nothing is read,
 * so a mix saved today cannot be thrown away for being compared with a placeholder day. `loaded` stays false.
 */
export function useMixProgress(today: number | null, options: { store?: MasteryStore } = {}): MixProgress {
  const store = useMemo(() => options.store ?? createMasteryStore(), [options.store]);
  const [saved, setSaved] = useState<StoredMix | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (today === null) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      setSaved(store.readMix(today));
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [store, today]);
  const save = useCallback(
    (mix: StoredMix) => {
      store.writeMix(mix);
      setSaved(mix);
    },
    [store],
  );
  const clear = useCallback(() => {
    store.clearMix();
    setSaved(null);
  }, [store]);
  return { loaded, saved, save, clear };
}
