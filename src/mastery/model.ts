/**
 * The mastery model (docs/mastery-and-retention.md, section 2): answers to runs,
 * runs to a quality, runs to sessions, sessions to a per-skill half-life.
 *
 * Pure and deterministic. No clock (time is passed in), no storage, no React,
 * no randomness. Time is epoch milliseconds; attempt timestamps (ISO strings)
 * are parsed here and attempts with an unreadable time are ignored.
 */

import {
  ACCURACY_OLD_WEIGHT,
  DAY_MS,
  DUE_FRACTION_OF_HALF_LIFE,
  FIRST_HALF_LIFE_DAYS,
  MASTERED,
  MAX_HALF_LIFE_DAYS,
  MIN_HALF_LIFE_DAYS,
  QUALITY,
  RUN_WINDOW_MS,
  SESSION_GAP_MS,
  SHAKY_MIN_Q,
  SLOW_MS_BY_TYPE,
  STATUS,
  SUCCESS_MIN_Q,
} from './params';
import type {
  AttemptEvent,
  DayClock,
  Evidence,
  MockEvidenceInput,
  ModelOptions,
  Run,
  SkillState,
  StatusWord,
} from './types';

export type { DayClock, Evidence, MockEvidenceInput, ModelOptions, Run, StatusWord };

// --- helpers -----------------------------------------------------------------------

/** Epoch ms of an attempt, or NaN when its `at` cannot be read. */
export function attemptTime(a: AttemptEvent): number {
  return Date.parse(a.at);
}

function cmp(a: string | number, b: string | number): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** The database's dedupe key for an answer (lesson, step, question, time), with the time normalised. */
export function attemptKey(a: AttemptEvent): string {
  return `${a.lessonId}\u0000${a.step}\u0000${a.questionId}\u0000${attemptTime(a)}`;
}

/** Total order on attempts so every result is independent of input order. */
function compareAttempts(a: AttemptEvent, b: AttemptEvent): number {
  return (
    cmp(attemptTime(a), attemptTime(b)) ||
    cmp(a.lessonId, b.lessonId) ||
    cmp(a.step, b.step) ||
    cmp(a.questionId, b.questionId) ||
    cmp(a.seed ?? -Infinity, b.seed ?? -Infinity) ||
    cmp(Number(a.correct), Number(b.correct)) ||
    cmp(a.msTaken, b.msTaken) ||
    cmp(a.skill, b.skill) ||
    cmp(a.type, b.type) ||
    cmp(a.score, b.score)
  );
}

function compareRuns(a: Run, b: Run): number {
  return (
    cmp(a.at, b.at) ||
    cmp(a.lessonId, b.lessonId) ||
    cmp(a.step, b.step) ||
    cmp(a.questionId, b.questionId) ||
    cmp(a.seed ?? -Infinity, b.seed ?? -Infinity) ||
    cmp(a.skill, b.skill)
  );
}

/** Epoch ms of the last answer in a run. */
export function runEnd(run: Run): number {
  return run.second ? attemptTime(run.second) : run.at;
}

// --- step 1: runs ------------------------------------------------------------------

/**
 * Groups answers into runs: one question asked. A wrong first answer in
 * practice may be followed, within 10 minutes and with the same lesson, step,
 * question id and seed, by a second answer (the retry after the hint).
 *
 * Judgement calls: only practice has a hint and a second try (challenge and
 * placement answers never pair); a second answer is attached only after a
 * wrong first one; exact duplicate rows (the database's dedupe key) are
 * dropped so a sync duplicate cannot pose as a retry.
 */
export function runsOf(attempts: readonly AttemptEvent[]): Run[] {
  const sorted = attempts.filter((a) => Number.isFinite(attemptTime(a))).sort(compareAttempts);
  const seen = new Set<string>();
  const open = new Map<string, Run>();
  const runs: Run[] = [];
  for (const a of sorted) {
    const dedupe = attemptKey(a);
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    const at = attemptTime(a);
    const group = `${a.lessonId}\u0000${a.step}\u0000${a.questionId}\u0000${a.seed ?? ''}`;
    const current = open.get(group);
    if (
      current &&
      !current.second &&
      a.step === 'practice' &&
      !current.first.correct &&
      at - current.at < RUN_WINDOW_MS
    ) {
      current.second = a;
      continue;
    }
    const run: Run = {
      lessonId: a.lessonId,
      step: a.step,
      questionId: a.questionId,
      skill: a.skill,
      type: a.type,
      at,
      first: a,
    };
    if (a.seed !== undefined) run.seed = a.seed;
    open.set(group, run);
    runs.push(run);
  }
  return runs.sort(compareRuns);
}

// --- step 2: quality ---------------------------------------------------------------

/** Run quality, 0..1 (2.2). */
export function runQuality(run: Run, opts: ModelOptions): number {
  if (run.first.correct) {
    const slowAfter = SLOW_MS_BY_TYPE[run.type];
    if (!opts.untimed && slowAfter !== undefined && run.first.msTaken > slowAfter) {
      return QUALITY.slowRight;
    }
    return QUALITY.rightFirstTime;
  }
  return run.second?.correct ? QUALITY.rightAfterHint : QUALITY.wrong;
}

// --- step 3: sessions --------------------------------------------------------------

/** A session with its first and last answer times, which settling needs. */
export interface SessionSpan extends Evidence {
  start: number;
}

/** Sessions with their spans, ordered by end time (then skill). */
export function sessionSpansOf(runs: readonly Run[], opts: ModelOptions): SessionSpan[] {
  const bySkill = new Map<string, Run[]>();
  for (const r of runs) {
    const list = bySkill.get(r.skill);
    if (list) list.push(r);
    else bySkill.set(r.skill, [r]);
  }
  const out: SessionSpan[] = [];
  for (const [skill, list] of bySkill) {
    list.sort(compareRuns);
    let cur: { start: number; end: number; sum: number; n: number } | null = null;
    const flush = (): void => {
      if (cur) out.push({ skill, at: cur.end, start: cur.start, quality: cur.sum / cur.n, runs: cur.n });
    };
    for (const r of list) {
      const q = runQuality(r, opts);
      if (cur && r.at - cur.end < SESSION_GAP_MS) {
        cur.end = Math.max(cur.end, runEnd(r));
        cur.sum += q;
        cur.n += 1;
      } else {
        flush();
        cur = { start: r.at, end: runEnd(r), sum: q, n: 1 };
      }
    }
    flush();
  }
  return out.sort((a, b) => cmp(a.at, b.at) || cmp(a.skill, b.skill) || cmp(a.start, b.start));
}

/** Runs on one skill with gaps under 30 minutes form one session; `quality` is the mean run quality. */
export function sessionsOf(runs: readonly Run[], opts: ModelOptions): Evidence[] {
  return sessionSpansOf(runs, opts).map(({ skill, at, quality, runs: n }) => ({ skill, at, quality, runs: n }));
}

/**
 * A mock test is one session per skill it tested, q = correct / total.
 * `runs` is the number of questions asked. Skills with no questions are skipped.
 * Results are clamped to 0..1.
 */
export function mockEvidence(mock: MockEvidenceInput): Evidence[] {
  const out: Evidence[] = [];
  for (const s of mock.skills) {
    if (!(s.total > 0) || !Number.isFinite(s.correct) || !Number.isFinite(mock.at)) continue;
    out.push({
      skill: s.skill,
      at: mock.at,
      quality: Math.min(1, Math.max(0, s.correct / s.total)),
      runs: Math.floor(s.total),
    });
  }
  return out.sort((a, b) => cmp(a.skill, b.skill));
}

// --- the skill state ---------------------------------------------------------------

/** Applies one session to a skill state (2.4, 2.6). Returns a new object; the input is untouched. */
export function applyEvidence(state: SkillState | undefined, ev: Evidence): SkillState {
  const q = Math.min(1, Math.max(0, ev.quality));
  const kind = q >= SUCCESS_MIN_Q ? 'success' : q >= SHAKY_MIN_Q ? 'shaky' : 'lapse';

  let next: SkillState;
  if (!state) {
    // First session. A lapse here is a bad start, not forgetting, so it is not counted in `lapses`.
    next = {
      skill: ev.skill,
      halfLifeDays: FIRST_HALF_LIFE_DAYS[kind],
      accuracy: q,
      lastAt: ev.at,
      sessions: 1,
      lapses: 0,
      masteredAt: null,
      source: 'practice',
    };
  } else {
    const gapDays = Math.max(0, ev.at - state.lastAt) / DAY_MS;
    const spacing = Math.min(1, gapDays / (state.halfLifeDays * DUE_FRACTION_OF_HALF_LIFE));
    let halfLifeDays = state.halfLifeDays;
    let lapses = state.lapses;
    if (kind === 'success') halfLifeDays = Math.min(MAX_HALF_LIFE_DAYS, halfLifeDays * (1 + spacing));
    else if (kind === 'lapse') {
      halfLifeDays = Math.max(MIN_HALF_LIFE_DAYS, halfLifeDays / 2);
      lapses += 1;
    }
    next = {
      ...state,
      halfLifeDays,
      accuracy: ACCURACY_OLD_WEIGHT * state.accuracy + (1 - ACCURACY_OLD_WEIGHT) * q,
      // Out-of-order evidence never moves the last-practised time backwards.
      lastAt: Math.max(state.lastAt, ev.at),
      sessions: state.sessions + 1,
      lapses,
    };
  }

  if (
    next.masteredAt === null &&
    next.halfLifeDays >= MASTERED.minHalfLifeDays &&
    next.accuracy >= MASTERED.minAccuracy &&
    ev.runs >= MASTERED.minRuns &&
    q >= MASTERED.minSessionQuality
  ) {
    next.masteredAt = ev.at;
  }
  return next;
}

// --- recall, strength, due, status -------------------------------------------------

/** Predicted recall at `now`, 0..1: 2 ^ (-days since lastAt / half-life). 1 at or before `lastAt`. */
export function recallAt(s: SkillState, now: number): number {
  const days = Math.max(0, now - s.lastAt) / DAY_MS;
  return Math.pow(2, -days / s.halfLifeDays);
}

/** Accuracy times predicted recall, 0..1. For meters and ordering, never shown as a bare percentage. */
export function strengthAt(s: SkillState, now: number): number {
  return s.accuracy * recallAt(s, now);
}

/** Epoch ms when a review is due: half the half-life after the last session. */
export function dueAt(s: SkillState): number {
  return s.lastAt + s.halfLifeDays * DUE_FRACTION_OF_HALF_LIFE * DAY_MS;
}

export function isDue(s: SkillState, now: number): boolean {
  return now >= dueAt(s);
}

/** The status word (2.5). Mastered stays once earned; "ready for review" is `isDue`, a separate flag. */
export function statusOf(s: SkillState | undefined): StatusWord {
  if (!s) return 'not-started';
  if (s.masteredAt !== null) return 'mastered';
  if (s.halfLifeDays < STATUS.learningBelowHalfLifeDays || s.accuracy < STATUS.learningBelowAccuracy) {
    return 'learning';
  }
  if (s.halfLifeDays < STATUS.gettingThereBelowHalfLifeDays) return 'getting-there';
  return 'strong';
}
