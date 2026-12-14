import type { DayClock, MixItem } from '../mastery/types';
import { skillLabel } from './summary';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "yesterday", "on Tuesday", or "a while ago" once it is more than a week back. */
function whenWord(missedAt: number, now: number, clock: DayClock): string {
  const days = clock.dayIndex(now) - clock.dayIndex(missedAt);
  if (days <= 1) return 'yesterday';
  if (days < 7) return `on ${WEEKDAYS[new Date(missedAt).getDay()]}`;
  return 'a while ago';
}

/** The small tag above each question (doc 9): what kind of question this is, and the skill in words. */
export function questionTag(item: MixItem, now: number, clock: DayClock): string {
  const label = skillLabel(item.skill);
  switch (item.kind) {
    case 'fixup':
      return item.fixup && !item.fixup.fresh
        ? `Fix-up: you missed this ${whenWord(item.fixup.missedAt, now, clock)}`
        : `Fix-up: a fresh one on ${label}`;
    case 'due':
      return `Review: ${label}`;
    case 'weak':
      return `Firm up: ${label}`;
    case 'warmup':
      return `Warm-up: ${label}`;
  }
}
