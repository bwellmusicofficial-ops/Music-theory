/**
 * The lesson page loads only the generators and question types its lesson uses (load-modules.ts). These tests prove
 * that changes nothing: for every content lesson, seed and terminology the player resolves exactly the same practice
 * and challenge items with the loaded registries as with the full ones, and every item's type has its module loaded.
 */
import { describe, expect, it } from 'vitest';
import type { Terminology } from '@/engine/types';
import { generators } from '../generators';
import { questionTypes } from '../questions';
import type { GeneratorRegistry } from '../contracts';
import type { Lesson } from '../schema';
import { loadLessonModules, lessonModuleIds } from './load-modules';
import { createInitialState, reduce, type MachineContext } from './machine';
import { loadContentLessons, SEEDS, TERMINOLOGIES } from './resolve-fixtures';

const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function viaMachine(lesson: Lesson, registry: GeneratorRegistry, seed: number, terminology: Terminology) {
  const ctx: MachineContext = { lesson, generators: registry, terminology };
  const at = (step: 'practice' | 'challenge') =>
    createInitialState(ctx, {
      attemptBase: seed,
      now: 0,
      progress: { lessonId: lesson.id, state: 'in-progress', step, questionIndex: 0, bestScore: null, updatedAt: '2026-01-01T00:00:00.000Z' },
    });
  const practice = at('practice').practice?.items ?? [];
  const started = reduce(at('challenge'), { type: 'START_CHALLENGE', now: 0, timed: false }, ctx);
  return { practice: plain(practice), challenge: plain(started.challenge.items) };
}

describe('loadLessonModules', () => {
  const lessons = loadContentLessons();

  it('names each generator and question type a lesson uses, once', () => {
    const lesson = lessons.find((l) => [...l.steps.practice.questions, ...l.steps.challenge.questions].some((q) => q.source === 'generated'))!;
    const ids = lessonModuleIds(lesson);
    expect(new Set(ids.generatorIds).size).toBe(ids.generatorIds.length);
    expect(new Set(ids.questionTypes).size).toBe(ids.questionTypes.length);
    expect(ids.generatorIds.length).toBeGreaterThan(0);
  });

  for (const lesson of lessons) {
    it(`${lesson.id}: resolves exactly as with the full registries, and loads every type it shows`, async () => {
      const loaded = await loadLessonModules(lesson);
      for (const [id, g] of Object.entries(loaded.generators)) expect(g).toBe(generators[id]);
      for (const seed of SEEDS) {
        for (const t of TERMINOLOGIES) {
          const got = viaMachine(lesson, loaded.generators, seed, t);
          expect(got, `${lesson.id}|${seed}|${t}`).toEqual(viaMachine(lesson, generators, seed, t));
          for (const item of [...got.practice, ...got.challenge]) {
            expect(loaded.questionTypes[item.type], `${lesson.id} ${item.questionId}: ${item.type}`).toBe(questionTypes[item.type]);
          }
        }
      }
    });
  }
});
