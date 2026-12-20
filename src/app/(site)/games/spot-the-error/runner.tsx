'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { SpotTheError, type GameResult } from '@/games/spot-the-error';
import { useSettings } from '@/settings';
import { syncGameBest } from '@/sync';

/** One entry per variant, e.g. `{ "grade-1:timed": 340 }` (see `variantOf`). */
export const BEST_SCORE_KEY = 'mtn:v1:spot-the-error-best';

const listeners = new Set<() => void>();

function readRaw(): string {
  try {
    return localStorage.getItem(BEST_SCORE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function parseBests(raw: string): Record<string, number> {
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(value)) if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[k] = v;
    return out;
  } catch {
    return {};
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

export function SpotTheErrorRunner() {
  const router = useRouter();
  const { settings, loaded } = useSettings();
  const raw = useSyncExternalStore(subscribe, readRaw, () => '');
  const bests = useMemo(() => parseBests(raw), [raw]);

  const onFinish = useCallback((result: GameResult, variant: string) => {
    const current = parseBests(readRaw());
    if (result.score <= (current[variant] ?? 0)) return;
    try {
      localStorage.setItem(BEST_SCORE_KEY, JSON.stringify({ ...current, [variant]: result.score }));
    } catch {
      // Storage unavailable: the best score lasts for this page only.
    }
    syncGameBest('spot-the-error', variant, result.score);
    for (const listener of listeners) listener();
  }, []);

  if (!loaded) {
    return (
      <div className="flex flex-1 items-center justify-center text-fg-secondary" role="status">
        Loading game
      </div>
    );
  }
  // Test hook (dev routes only): ?e2eSeconds=3 shortens the time on every passage so a browser test can see a timeout.
  const e2eSeconds = process.env.NEXT_PUBLIC_ENABLE_DEV_ROUTES === '1' ? Number(new URLSearchParams(window.location.search).get('e2eSeconds')) : 0;
  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-3 py-3">
      <SpotTheError settings={settings} bests={bests} config={e2eSeconds > 0 ? { passageMs: e2eSeconds * 1000 } : undefined} onFinish={onFinish} onExit={() => router.push('/')} />
    </div>
  );
}
