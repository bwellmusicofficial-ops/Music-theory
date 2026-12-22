/** The imaginary learners: how often they turn up, how they learn, how they behave. All invented. */

import type { Rng } from '../../engine/types';
import type { Ability } from './forgetting';

export interface Profile {
  id: string;
  name: string;
  describe: string;
  ability: Ability;
  /** Whether the learner opens the site on day `day` (0 is a Monday). */
  active(day: number, rng: Rng): boolean;
  /** Chance of also doing a new lesson on an active day (after the mix). */
  lessonChance: number;
  /** Chance of abandoning the mix after any given question. */
  quitChance: number;
  /** Follows the soft ordering strictly: no new lesson on a day the mix reports a backlog. */
  waitsForBacklog?: boolean;
}

export const AVERAGE: Ability = { startDays: 3, growth: 1.2, lapseKeep: 0.7, inLesson: 0.82, slip: 0.05, guessBonus: 0, slowShare: 0.2 };
const FAST: Ability = { startDays: 6, growth: 1.8, lapseKeep: 0.8, inLesson: 0.92, slip: 0.03, guessBonus: 0, slowShare: 0.1 };
const SLOW: Ability = { startDays: 1.5, growth: 0.7, lapseKeep: 0.6, inLesson: 0.68, slip: 0.08, guessBonus: 0, slowShare: 0.35 };
const GUESSER: Ability = { startDays: 0.8, growth: 0.5, lapseKeep: 0.6, inLesson: 0.5, slip: 0.1, guessBonus: 0.2, slowShare: 0.02 };

/** Never forgets, never slips, never slow: what is left is the delay built into the rules themselves. */
export const PERFECT: Ability = { startDays: 1e6, growth: 1, lapseKeep: 1, inLesson: 1, slip: 0, guessBonus: 0, slowShare: 0 };

/** `n` days a week, on fixed weekdays spread through the week. */
const WEEKDAYS: Record<number, readonly number[]> = { 2: [5, 6], 3: [0, 2, 4], 5: [0, 1, 2, 3, 4], 7: [0, 1, 2, 3, 4, 5, 6] };
const perWeek = (n: 2 | 3 | 5 | 7) => (day: number) => WEEKDAYS[n]!.includes(day % 7);

const base = { ability: AVERAGE, lessonChance: 0.8, quitChance: 0.01 };

export const PROFILES: readonly Profile[] = [
  { ...base, id: 'daily', name: 'Diligent daily', describe: '7 days a week', active: perWeek(7) },
  { ...base, id: 'keen', name: 'Keen', describe: '5 days a week', active: perWeek(5) },
  { ...base, id: 'regular', name: 'Regular', describe: '3 days a week', active: perWeek(3) },
  { ...base, id: 'weekend', name: 'Weekend only', describe: 'Saturday and Sunday', active: perWeek(2), lessonChance: 1 },
  { ...base, id: 'onoff', name: 'On-off', describe: '2 weeks at 5 days, 1 week off', active: (d) => Math.floor(d / 7) % 3 !== 2 && d % 7 < 5 },
  {
    ...base,
    id: 'lapsing',
    name: 'Lapsing',
    describe: '5 days a week for 3 weeks, then tails off to about 1',
    active: (d, rng) => (d < 21 ? d % 7 < 5 : rng.next() < (d < 49 ? 0.3 : 0.12)),
    quitChance: 0.05,
  },
  {
    ...base,
    id: 'returner',
    name: 'Month away',
    describe: '5 days a week, away days 28 to 57, then back',
    active: (d) => (d < 28 || d >= 58) && d % 7 < 5,
  },
  { ...base, id: 'fast', name: 'Slow forgetter (quick learner)', describe: '5 days a week', ability: FAST, active: perWeek(5) },
  { ...base, id: 'slow', name: 'Fast forgetter (slow learner)', describe: '5 days a week', ability: SLOW, active: perWeek(5) },
  { ...base, id: 'guesser', name: 'Guesser', describe: '5 days a week, learns little, guesses a lot', ability: GUESSER, active: perWeek(5), quitChance: 0.03 },
];

export function profile(id: string): Profile {
  const p = PROFILES.find((x) => x.id === id);
  if (!p) throw new Error(`no profile ${id}`);
  return p;
}
