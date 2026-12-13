/**
 * Question resolution: turning a lesson item (authored, or generated with a seed) into a concrete
 * question ready to show. Moved out of machine.ts by task M3 (docs/mastery-and-retention.md section 10)
 * with no change in behaviour, so the lesson player, the Daily Mix and the placement test all use
 * exactly the same code. Pure: no React, no clock, no storage.
 */

import { createRng } from '@/engine/rng';
import type { Terminology } from '@/engine/types';
import type { GeneratorRegistry } from '../contracts';
import type { Lesson, Question, QuestionTypeId } from '../schema';

/** A question ready to show: generated ones already drawn with a stored seed. */
export interface ResolvedQuestion {
  /** Position in its list (practice index, or challenge slot). */
  slot: number;
  questionId: string;
  skill: string;
  type: QuestionTypeId;
  payload: unknown;
  prompt: string;
  hint?: string;
  /** Present for generated questions. */
  seed?: number;
  /** Set when the question could not be built (unknown generator, bad params). */
  error?: string;
}

/** What resolution needs. The player's `MachineContext` satisfies this. */
export interface ResolveContext {
  lesson: Pick<Lesson, 'id'>;
  generators: GeneratorRegistry;
  terminology: Terminology;
}

/** FNV-1a over "lessonId:questionId:counter", as an unsigned 32-bit integer. */
export function deriveSeed(lessonId: string, questionId: string, counter: number): number {
  const text = `${lessonId}:${questionId}:${counter}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * Resolves one question with an explicit seed. An authored question ignores the seed; a generated
 * one is drawn with it and the result carries it. A generator that is missing, rejects its params or
 * throws gives a result with `error` set and no payload, never an exception.
 */
export function resolveQuestionWithSeed(
  ctx: ResolveContext,
  q: Question,
  slot: number,
  seed: number,
): ResolvedQuestion {
  const base = { slot, questionId: q.id, skill: q.skill, hint: q.hint };
  if (q.source === 'authored') {
    return { ...base, type: q.type, payload: q.payload, prompt: q.prompt };
  }
  const failed = (error: string): ResolvedQuestion => ({
    ...base,
    type: q.type,
    payload: undefined,
    prompt: q.prompt,
    seed,
    error,
  });
  const generator = ctx.generators[q.generator.id];
  if (!generator) return failed(`No generator is registered with id "${q.generator.id}".`);
  const params = generator.paramsSchema.safeParse(q.generator.params);
  if (!params.success) {
    return failed(`Generator "${q.generator.id}" rejected its params: ${params.error.message}`);
  }
  try {
    const made = generator.generate(params.data, createRng(seed), ctx.terminology);
    return { ...base, type: made.type, payload: made.payload, prompt: made.prompt ?? q.prompt, seed };
  } catch (e) {
    return failed(`Generator "${q.generator.id}" threw: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/** The player's way: the seed of a generated question is derived from the lesson id, question id and a counter. */
export function resolveQuestion(ctx: ResolveContext, q: Question, slot: number, counter: number): ResolvedQuestion {
  return resolveQuestionWithSeed(ctx, q, slot, q.source === 'generated' ? deriveSeed(ctx.lesson.id, q.id, counter) : 0);
}

/** Resolves a list, drawing one counter value per generated question. */
export function resolveAll(
  ctx: ResolveContext,
  questions: Question[],
  counter: number,
): { items: ResolvedQuestion[]; counter: number } {
  let c = counter;
  const items = questions.map((q, slot) => {
    const item = resolveQuestion(ctx, q, slot, c);
    if (q.source === 'generated') c += 1;
    return item;
  });
  return { items, counter: c };
}

/**
 * The questions for one challenge round: `count` entries sampled from `pool`.
 * The pool is shuffled with a seed from the lesson id and the attempt counter
 * and dealt out; no entry repeats until the whole pool has been dealt, then it
 * is shuffled again (with the next seed) and dealt on. When the pool has two or
 * more question types, the round always contains at least two of them.
 * Deterministic for the same arguments.
 */
export function drawChallengeQuestions(
  pool: readonly Question[],
  count: number,
  lessonId: string,
  attemptCounter: number,
): Question[] {
  const drawn: Question[] = [];
  for (let pass = 0; drawn.length < count; pass += 1) {
    const rng = createRng(deriveSeed(lessonId, 'challenge-draw', attemptCounter + pass));
    drawn.push(...rng.shuffle(pool));
  }
  drawn.length = count;
  const types = new Set(drawn.map((q) => q.type));
  if (types.size < 2) {
    // Only possible when count is below the pool size, so every entry of another type is still undrawn.
    const other = pool.find((q) => !types.has(q.type));
    if (other && drawn.length > 0) drawn[drawn.length - 1] = other;
  }
  return drawn;
}

// --- resolving a single item (Daily Mix, placement) ----------------------------------------------

/** The two question pools a lesson offers for review. */
export type ItemPool = 'practice' | 'challenge';

/** Finds a question by pool and id; undefined when the lesson has no such question. */
export function findQuestion(lesson: Lesson, pool: ItemPool, questionId: string): Question | undefined {
  const list = pool === 'practice' ? lesson.steps.practice.questions : lesson.steps.challenge.questions;
  return list.find((q) => q.id === questionId);
}

/**
 * Resolves one item of a lesson on its own: the lesson, the pool and question id, and a seed (used by
 * generated questions, ignored by authored ones). Returns null when the lesson has no such question.
 * `slot` is 0. Same code and same result as the player gives for that question and seed.
 */
export function resolveItem(
  lesson: Lesson,
  pool: ItemPool,
  questionId: string,
  seed: number,
  generators: GeneratorRegistry,
  terminology: Terminology,
): ResolvedQuestion | null {
  const q = findQuestion(lesson, pool, questionId);
  if (!q) return null;
  return resolveQuestionWithSeed({ lesson, generators, terminology }, q, 0, seed);
}
