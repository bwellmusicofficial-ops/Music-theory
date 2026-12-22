/**
 * The simulated learner's "true" memory. It is deliberately NOT the app's model: it has its own stability per
 * skill, its own growth rule, per-skill difficulty the app cannot see, and two curve shapes. Every number here
 * is invented, so only comparisons between runs mean anything.
 */

import type { Rng } from '../../engine/types';
import type { QuestionTypeId } from '../../lesson/schema';
import { DAY_MS } from '../params';

/** Both curves give 50% recall after one stability. 'power' forgets fast at first and has a much longer tail. */
export type Curve = 'exponential' | 'power';

export interface Ability {
  /** Days to 50% recall straight after a lesson. */
  startDays: number;
  /** How much one well-spaced successful recall adds: stability x (1 + growth). */
  growth: number;
  /** Stability kept after failing to recall (the feedback teaches it again). */
  lapseKeep: number;
  /** Chance of a right first answer during the lesson that teaches the skill. */
  inLesson: number;
  /** Chance of a wrong answer despite remembering. */
  slip: number;
  /** Added to the pure-chance guess rate (educated or persistent guessing). */
  guessBonus: number;
  /** Chance a right answer on a quick type takes longer than the slow threshold. */
  slowShare: number;
}

export interface Trace {
  stability: number;
  last: number;
  /** Local day of the last change to stability: more practice the same day adds nothing. */
  day: number;
}

export function trueRecall(t: Trace, now: number, curve: Curve): number {
  const x = Math.max(0, now - t.last) / DAY_MS / t.stability;
  return curve === 'exponential' ? Math.pow(2, -x) : 1 / (1 + x);
}

/** Chance of a right answer by blind guessing, by question type. */
export function guessRate(type: QuestionTypeId): number {
  switch (type) {
    case 'multiple-choice':
    case 'by-ear':
      return 0.3;
    case 'spot-mistake':
    case 'find-in-passage':
      return 0.2;
    case 'note-on-stave':
    case 'play-keyboard':
      return 0.14;
    default:
      return 0.08; // ordering, matching, tapping, writing: hard to fluke
  }
}

export function learn(ability: Ability, difficulty: number, now: number, day: number): Trace {
  return { stability: ability.startDays * difficulty, last: now, day };
}

/**
 * One exposure to a skill (a question answered, with feedback). The first exposure of a day changes stability:
 * a successful recall grows it, more the closer to being forgotten it was; a failure shrinks it. Later
 * exposures the same day only refresh the memory.
 */
export function practise(t: Trace, ability: Ability, recalled: boolean, now: number, day: number, curve: Curve): void {
  if (day !== t.day) {
    const r = trueRecall(t, now, curve);
    if (recalled) t.stability *= 1 + ability.growth * Math.min(1, (1 - r) / 0.3);
    else t.stability = Math.max(0.3, t.stability * ability.lapseKeep);
    t.day = day;
  }
  t.last = now;
}

export function drawDifficulty(rng: Rng): number {
  return 0.6 + rng.next();
}
