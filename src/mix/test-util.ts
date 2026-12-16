import type { MarkResult } from '../lesson/contracts';
import type { MixItem } from '../mastery/types';

export const RIGHT: MarkResult = { correct: true, score: 1, reason: 'Yes.' } as MarkResult;
export const WRONG: MarkResult = { correct: false, score: 0, reason: 'No.' } as MarkResult;

/** A mix item with just what the reducer and summary read. `hint` false gives a question with no second try. */
export function item(skill: string, over: { id?: string; hint?: boolean; seed?: number; lessonId?: string; kind?: MixItem['kind'] } = {}): MixItem {
  const id = over.id ?? `${skill}-q`;
  return {
    kind: over.kind ?? 'due',
    skill,
    lessonId: over.lessonId ?? `lesson-${skill}`,
    pool: 'challenge',
    questionId: id,
    generated: over.seed !== undefined,
    step: 'practice',
    seconds: 20,
    question: {
      slot: 0,
      questionId: id,
      skill,
      type: 'multiple-choice',
      payload: {},
      prompt: 'Which?',
      ...(over.hint === false ? {} : { hint: 'Think.' }),
      ...(over.seed !== undefined ? { seed: over.seed } : {}),
    },
  };
}
