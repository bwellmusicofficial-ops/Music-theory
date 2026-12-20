/**
 * The placement test's 12 minute stop counts time spent on the test, not time since it started: a learner who
 * leaves it overnight and comes back must not find it already over. Each wait between two answers (and the wait
 * for the one on screen) counts at most `MAX_GAP_MS`.
 */

import type { AttemptEvent } from '../lesson/contracts';

export const MAX_GAP_MS = 3 * 60_000;

export function activeMs(startedAt: number, answers: readonly Pick<AttemptEvent, 'at'>[], now: number): number {
  let sum = 0;
  let last = startedAt;
  for (const a of answers) {
    const t = Date.parse(a.at);
    if (!Number.isFinite(t)) continue;
    sum += Math.min(MAX_GAP_MS, Math.max(0, t - last));
    last = Math.max(last, t);
  }
  return sum + Math.min(MAX_GAP_MS, Math.max(0, now - last));
}

/** The `startedAt` to give the engine so that `now - startedAt` is the active time. */
export function engineStart(startedAt: number, answers: readonly Pick<AttemptEvent, 'at'>[], now: number): number {
  return now - activeMs(startedAt, answers, now);
}
