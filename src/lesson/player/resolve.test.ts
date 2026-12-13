import { describe, expect, it } from 'vitest';
import { buildItemIndex } from '../../mastery/review';
import { generators } from '../generators';
import { deriveSeed, findQuestion, resolveAll, resolveItem, resolveQuestion } from './resolve';
import { loadContentLessons } from './resolve-fixtures';

const lessons = loadContentLessons();

describe('resolveItem and buildItemIndex', () => {
  const index = buildItemIndex(lessons);

  it('indexes every question of every lesson under its own skill', () => {
    const total = lessons.reduce((n, l) => n + l.steps.practice.questions.length + l.steps.challenge.questions.length, 0);
    expect(Object.values(index).reduce((n, items) => n + items.length, 0)).toBe(total);
    for (const [skill, items] of Object.entries(index)) for (const it of items) expect(it.skill).toBe(skill);
  });

  it('resolves every indexed item, and matches the player path at the counter that gives the same seed', () => {
    const byId = new Map(lessons.map((l) => [l.id, l]));
    for (const items of Object.values(index)) {
      for (const it of items) {
        const lesson = byId.get(it.lessonId)!;
        const seed = deriveSeed(lesson.id, it.questionId, 7);
        const single = resolveItem(lesson, it.pool, it.questionId, seed, generators, 'uk');
        expect(single, `${it.lessonId}/${it.questionId}`).not.toBeNull();
        expect(single!.error).toBeUndefined();
        expect(single!.seed).toBe(it.generated ? seed : undefined);
        const q = findQuestion(lesson, it.pool, it.questionId)!;
        expect(single).toEqual(resolveQuestion({ lesson, generators, terminology: 'uk' }, q, 0, 7));
        expect(resolveItem(lesson, it.pool, it.questionId, seed, generators, 'uk')).toEqual(single);
      }
    }
  });

  it('returns null for an unknown question and respects the pool', () => {
    const lesson = lessons[0]!;
    expect(resolveItem(lesson, 'practice', 'no-such-question', 1, generators, 'uk')).toBeNull();
    const challengeOnly = lesson.steps.challenge.questions.find((q) => !lesson.steps.practice.questions.some((p) => p.id === q.id));
    if (challengeOnly) expect(resolveItem(lesson, 'practice', challengeOnly.id, 1, generators, 'uk')).toBeNull();
  });

  it('reports an unknown generator as an error result, not an exception', () => {
    const lesson = lessons.find((l) => l.steps.practice.questions.some((q) => q.source === 'generated'))!;
    const q = lesson.steps.practice.questions.find((x) => x.source === 'generated')!;
    const out = resolveItem(lesson, 'practice', q.id, 3, {}, 'uk')!;
    expect(out.error).toMatch(/No generator/);
    expect(out.seed).toBe(3);
  });

  it('resolveAll advances the counter once per generated question', () => {
    const lesson = lessons[0]!;
    const gen = lesson.steps.practice.questions.filter((q) => q.source === 'generated').length;
    expect(resolveAll({ lesson, generators, terminology: 'uk' }, lesson.steps.practice.questions, 10).counter).toBe(10 + gen);
  });
});
