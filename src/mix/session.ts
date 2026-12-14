/**
 * The Daily Mix session: a pure reducer with no React and no clock (every action carries `now`).
 * It plays a `MixPlan`'s items one at a time with the lesson player's practice rules
 * (src/lesson/player/machine.ts, header comment):
 *
 * - A first wrong answer shows the hint and gives a second attempt; the second result stands. A question
 *   without a hint gets no second attempt.
 * - Every answer given (including a first wrong one) is one AttemptEvent, recorded exactly as a practice
 *   answer is: the source lesson's id, step 'practice', the question id, and the seed of a generated
 *   question. Skipped questions give no event.
 * - Mix rule 4.4: two questions in a row on one skill that end wrong drop that skill's remaining questions.
 * - Stopping early is fine: nothing here can fail. The outcomes so far are what is saved.
 */

import type { AttemptEvent, MarkResult } from '../lesson/contracts';
import type { QuestionRun } from '../lesson/player/machine';
import type { MixItem } from '../mastery/types';
import type { MixOutcome } from './types';

export type QuestionOutcome = 'correct' | 'wrong' | 'retry' | 'skipped';

export interface SessionState {
  items: readonly MixItem[];
  /** One per item: how it ended, 'dropped', or null while still to come. */
  outcomes: readonly (MixOutcome | null)[];
  /** Index of the question on screen; `items.length` when the mix is over. */
  position: number;
  run: QuestionRun;
  /** Every AttemptEvent made in this page's life, in order. */
  events: readonly AttemptEvent[];
  /** Epoch ms the last question was left, or null while it is going. */
  finishedAt: number | null;
}

export type SessionAction =
  | { type: 'ANSWER'; result: MarkResult; now: number }
  | { type: 'CONTINUE'; now: number }
  | { type: 'SKIP'; now: number };

const freshRun = (now: number): QuestionRun => ({ phase: 'answering', attempt: 1, startedAt: now, result: null, outcome: null });

/** Index of the first question still to come (not answered, skipped or dropped). `outcomes.length` when none. */
export function firstUnsettled(outcomes: readonly (MixOutcome | null)[]): number {
  const i = outcomes.findIndex((o) => o === null);
  return i < 0 ? outcomes.length : i;
}

/**
 * Starts (or resumes) a mix. `outcomes` is what a saved mix already holds. Questions already settled are not
 * asked again; the first one still to come is shown from its first attempt.
 */
export function createSession(
  items: readonly MixItem[],
  now: number,
  outcomes?: readonly (MixOutcome | null)[],
  finishedAt?: number | null,
): SessionState {
  const settled = outcomes && outcomes.length === items.length ? outcomes : items.map(() => null);
  const position = firstUnsettled(settled);
  return {
    items,
    outcomes: settled,
    position,
    run: freshRun(now),
    events: [],
    finishedAt: position >= items.length ? (finishedAt ?? now) : null,
  };
}

export function isFinished(state: SessionState): boolean {
  return state.position >= state.items.length;
}

function makeEvent(item: MixItem, run: QuestionRun, result: MarkResult, now: number): AttemptEvent {
  const event: AttemptEvent = {
    lessonId: item.lessonId,
    step: 'practice',
    questionId: item.questionId,
    skill: item.skill,
    type: item.question.type,
    correct: result.correct,
    score: Math.min(1, Math.max(0, result.score)),
    msTaken: Math.max(0, Math.round(now - run.startedAt)),
    at: new Date(now).toISOString(),
  };
  if (item.question.seed !== undefined) event.seed = item.question.seed;
  return event;
}

/** How many questions on `skill` have ended wrong in a row, counting back from the latest one settled. */
export function wrongStreak(items: readonly MixItem[], outcomes: readonly (MixOutcome | null)[], skill: string): number {
  let streak = 0;
  items.forEach((item, i) => {
    if (item.skill !== skill) return;
    const o = outcomes[i];
    if (o === 'missed') streak += 1;
    else if (o === 'first' || o === 'hinted') streak = 0;
  });
  return streak;
}

/** Skills whose later questions were dropped, with the lesson that teaches them (for "Look at this again"). */
export function droppedSkills(items: readonly MixItem[], outcomes: readonly (MixOutcome | null)[]): { skill: string; lessonId: string }[] {
  const seen = new Map<string, string>();
  items.forEach((item, i) => {
    if (outcomes[i] === 'dropped' && !seen.has(item.skill)) seen.set(item.skill, item.lessonId);
  });
  // The question that was missed is the better pointer: the lesson of the latest missed question on that skill.
  items.forEach((item, i) => {
    if (outcomes[i] === 'missed' && seen.has(item.skill)) seen.set(item.skill, item.lessonId);
  });
  return [...seen].map(([skill, lessonId]) => ({ skill, lessonId }));
}

export function reduceSession(state: SessionState, action: SessionAction): SessionState {
  if (isFinished(state)) return state;
  const item = state.items[state.position]!;
  const { run } = state;

  switch (action.type) {
    case 'ANSWER': {
      if (run.phase !== 'answering') return state;
      const { result, now } = action;
      const outcome: QuestionOutcome = result.correct ? 'correct' : run.attempt === 1 && item.question.hint ? 'retry' : 'wrong';
      const events = [...state.events, makeEvent(item, run, result, now)];
      let outcomes = state.outcomes.slice();
      if (outcome !== 'retry') {
        outcomes[state.position] = result.correct ? (run.attempt === 1 ? 'first' : 'hinted') : 'missed';
        if (wrongStreak(state.items, outcomes, item.skill) >= 2) {
          outcomes = outcomes.map((o, i) => (o === null && i > state.position && state.items[i]!.skill === item.skill ? 'dropped' : o));
        }
      }
      return { ...state, events, outcomes, run: { ...run, phase: 'feedback', result, outcome } };
    }

    case 'CONTINUE': {
      if (run.phase !== 'feedback') return state;
      if (run.outcome === 'retry') {
        return { ...state, run: { phase: 'answering', attempt: 2, startedAt: action.now, result: null, outcome: null } };
      }
      return advance(state, action.now);
    }

    case 'SKIP': {
      if (run.phase !== 'answering') return state;
      const outcomes = state.outcomes.slice();
      outcomes[state.position] = 'skipped';
      return advance({ ...state, outcomes }, action.now);
    }
  }
}

function advance(state: SessionState, now: number): SessionState {
  const position = firstUnsettled(state.outcomes);
  return {
    ...state,
    position,
    run: freshRun(now),
    finishedAt: position >= state.items.length ? now : null,
  };
}

/** Questions that count towards "3 of 12": everything not dropped. */
export function totalQuestions(state: Pick<SessionState, 'outcomes'>): number {
  return state.outcomes.filter((o) => o !== 'dropped').length;
}

/** The 1-based number of the question on screen among those still in the mix. */
export function questionNumber(state: Pick<SessionState, 'outcomes' | 'position'>): number {
  let n = 1;
  for (let i = 0; i < state.position; i++) if (state.outcomes[i] !== 'dropped') n += 1;
  return Math.min(n, Math.max(1, totalQuestions(state)));
}

/** 0..1 for the bar: questions finished over questions in the mix. */
export function progressOf(state: Pick<SessionState, 'outcomes' | 'position' | 'items' | 'run'>): number {
  const total = totalQuestions(state);
  if (total === 0) return 1;
  const done = state.outcomes.filter((o) => o !== null && o !== 'dropped').length;
  return Math.min(1, done / total);
}
