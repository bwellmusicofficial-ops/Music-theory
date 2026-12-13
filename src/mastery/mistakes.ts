/**
 * The mistake bank (docs/mastery-and-retention.md section 5). Derived from the stored answers on every
 * call: no new storage. Pure and deterministic: time is passed in.
 *
 * Judgement calls (see the report that came with this file):
 * - A mistake is one question identity (lesson, question id, seed). Wrong again on a later day keeps one entry,
 *   with `missedAgain` set, instead of two.
 * - "Two later sessions on that skill, on different days, are successes": a session counts when it starts after
 *   the mistaken run ended (so it is not the session the mistake was in), has quality at least 0.8, and the two
 *   sessions start on different local days.
 * - The 30 days run from the latest wrong first answer on that question.
 */

import { DAY_MS, MISTAKE_CLEAR_SUCCESS_SESSIONS, MISTAKE_LIFETIME_DAYS, MISTAKES_MAX_OPEN, SUCCESS_MIN_Q } from './params';
import { runEnd, runsOf, sessionSpansOf } from './model';
import type { AttemptEvent, DayClock, Mistake, ModelOptions, Run } from './types';

export type { Mistake };

function identity(r: Run): string {
  return `${r.lessonId}\u0000${r.questionId}\u0000${r.seed ?? ''}`;
}

/**
 * Open mistakes at `now`, oldest first. Timed-out challenge questions leave no answer, and mock test
 * answers are not attempts, so neither appears here (5, "What is kept").
 */
export function mistakeBank(
  attempts: readonly AttemptEvent[],
  clock: DayClock,
  now: number,
  opts: ModelOptions = { untimed: false },
): Mistake[] {
  const runs = runsOf(attempts).filter((r) => r.at <= now);
  if (runs.length === 0) return [];

  const byIdentity = new Map<string, Run[]>();
  for (const r of runs) {
    const list = byIdentity.get(identity(r));
    if (list) list.push(r);
    else byIdentity.set(identity(r), [r]);
  }

  const sessionsBySkill = new Map<string, { start: number; day: number; quality: number }[]>();
  for (const s of sessionSpansOf(runs, opts)) {
    const list = sessionsBySkill.get(s.skill) ?? [];
    list.push({ start: s.start, day: clock.dayIndex(s.start), quality: s.quality });
    sessionsBySkill.set(s.skill, list);
  }

  const oldest = now - MISTAKE_LIFETIME_DAYS * DAY_MS;
  const out: Mistake[] = [];
  for (const list of byIdentity.values()) {
    // `runs` is already in time order.
    const wrong = list.filter((r) => !r.first.correct);
    if (wrong.length === 0) continue;
    const latest = wrong[wrong.length - 1]!;
    if (latest.at <= oldest) continue;
    // Cleared by the same question answered right first time later.
    if (list.some((r) => r.at > latest.at && r.first.correct)) continue;
    // Cleared by two later successful sessions on the skill, on different days.
    const end = runEnd(latest);
    const days = new Set<number>();
    for (const s of sessionsBySkill.get(latest.skill) ?? []) {
      if (s.start > end && s.quality >= SUCCESS_MIN_Q) days.add(s.day);
    }
    if (days.size >= MISTAKE_CLEAR_SUCCESS_SESSIONS) continue;

    const first = wrong[0]!;
    const missedDays = new Set(wrong.map((r) => clock.dayIndex(r.at)));
    const m: Mistake = {
      lessonId: latest.lessonId,
      questionId: latest.questionId,
      step: latest.step,
      skill: latest.skill,
      type: latest.type,
      at: latest.at,
      firstAt: first.at,
      missedAgain: missedDays.size >= 2,
    };
    if (latest.seed !== undefined) m.seed = latest.seed;
    out.push(m);
  }
  out.sort(
    (a, b) =>
      a.at - b.at ||
      (a.lessonId < b.lessonId ? -1 : a.lessonId > b.lessonId ? 1 : 0) ||
      (a.questionId < b.questionId ? -1 : a.questionId > b.questionId ? 1 : 0) ||
      (a.seed ?? -1) - (b.seed ?? -1),
  );
  // At most 30 open: the oldest drop out.
  return out.length > MISTAKES_MAX_OPEN ? out.slice(out.length - MISTAKES_MAX_OPEN) : out;
}

/** A mistake can come back as a fix-up from the day after it was missed, never the same day (5, "How they come back"). */
export function fixupReady(m: Mistake, clock: DayClock, now: number): boolean {
  return clock.dayIndex(now) > clock.dayIndex(m.at);
}
