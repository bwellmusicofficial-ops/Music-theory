/**
 * What the home page's "Today's mix" card says, as plain data (docs/mastery-and-retention.md 4.4, 4.5, 9).
 * `describeToday` is pure: the plan, the half-done mix saved on the device, and the next lesson go in; the
 * props of `TodayCard` come out. The card never shows a count of overdue items (4.4), only what is in today's mix.
 */

import type { MixItemKind, MixPlan } from '../mastery/types';
import type { StoredMix } from '../mastery/store';
import { parseSessionRecord } from './types';

export interface NextTarget {
  title: string;
  href: string;
}

export interface MixChip {
  kind: MixItemKind;
  count: number;
  /** "4 reviews", "2 fix-ups". Always words, never only a number or a colour. */
  label: string;
}

export type TodayCardProps =
  | { state: 'ready'; minutes: number; chips: MixChip[]; startHref: string }
  | { state: 'in-progress'; done: number; total: number; startHref: string }
  | { state: 'all-caught-up'; next: NextTarget | null; warmupHref: string | null }
  | { state: 'nothing-available'; next: NextTarget | null }
  | { state: 'new-learner'; next: NextTarget | null }
  | { state: 'done'; anotherHref: string | null };

export const MIX_HREF = '/mix';
export const ANOTHER_ROUND_HREF = '/mix?mode=another-round';
export const QUICK_WARMUP_HREF = '/mix?mode=quick-warmup';

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

const CHIP_ORDER: MixItemKind[] = ['fixup', 'due', 'weak', 'warmup'];
const CHIP_LABEL: Record<MixItemKind, (n: number) => string> = {
  fixup: (n) => plural(n, 'fix-up', 'fix-ups'),
  due: (n) => plural(n, 'review', 'reviews'),
  weak: (n) => `${n} to firm up`,
  warmup: (n) => plural(n, 'warm-up', 'warm-ups'),
};

export function chipsOf(plan: Pick<MixPlan, 'items'>): MixChip[] {
  const counts = new Map<MixItemKind, number>();
  for (const item of plan.items) counts.set(item.kind, (counts.get(item.kind) ?? 0) + 1);
  return CHIP_ORDER.filter((k) => counts.has(k)).map((kind) => ({ kind, count: counts.get(kind)!, label: CHIP_LABEL[kind](counts.get(kind)!) }));
}

/** "About 5 minutes": the plan's length rounded to whole minutes, at least 1. */
export function minutesOf(plan: Pick<MixPlan, 'plannedSeconds'>): number {
  return Math.max(1, Math.round(plan.plannedSeconds / 60));
}

/** How far a saved mix has got: questions finished and questions in it (dropped ones are not counted). */
export function savedProgress(saved: StoredMix): { done: number; total: number; finished: boolean } {
  const items = saved.plan.items.length;
  const record = parseSessionRecord((saved.plan as { session?: unknown }).session, items);
  if (record) {
    const total = record.outcomes.filter((o) => o !== 'dropped').length;
    const done = record.outcomes.filter((o) => o !== null && o !== 'dropped').length;
    return { done, total, finished: record.outcomes.every((o) => o !== null) };
  }
  return { done: saved.position, total: items, finished: saved.position >= items };
}

export interface TodayInput {
  plan: MixPlan;
  saved: StoredMix | null;
  /** A quick warm-up has at least one question. */
  warmupAvailable: boolean;
  next: NextTarget | null;
}

export function describeToday({ plan, saved, warmupAvailable, next }: TodayInput): TodayCardProps {
  if (saved && saved.plan.items.length > 0) {
    const p = savedProgress(saved);
    if (p.finished) return { state: 'done', anotherHref: ANOTHER_ROUND_HREF };
    if (p.done > 0) return { state: 'in-progress', done: p.done, total: p.total, startHref: MIX_HREF };
  }
  switch (plan.status) {
    case 'ready':
      return { state: 'ready', minutes: minutesOf(plan), chips: chipsOf(plan), startHref: MIX_HREF };
    case 'new-learner':
      return { state: 'new-learner', next };
    case 'nothing-available':
      return { state: 'nothing-available', next };
    case 'all-caught-up':
      return { state: 'all-caught-up', next, warmupHref: warmupAvailable ? QUICK_WARMUP_HREF : null };
  }
}
