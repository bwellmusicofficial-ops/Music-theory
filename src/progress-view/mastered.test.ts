import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LessonProgress, LessonState } from '@/lesson/contracts';
import { createLocalProgressSink, PROGRESS_KEY } from '@/lesson/progress';
import { emptyCheckpoint } from '@/mastery/checkpoint';
import { MASTERY_KEY } from '@/mastery/store';
import type { SkillState } from '@/mastery/types';
import { placedProgress } from '@/placement/commit';
import { masteredUpgrades, upgradeCandidates } from './mastered';
import { upgradeMasteredLessons } from './mastered-run';
import { toProgressMap } from './progress';

const NOW = Date.parse('2026-12-10T12:00:00Z');
const lesson = { id: 'l1', skills: ['a', 'b'] };
const row = (state: LessonState, over: Partial<LessonProgress> = {}): LessonProgress => ({
  lessonId: 'l1', state, step: 'practice', questionIndex: 2, bestScore: 0.8, updatedAt: '2026-12-01T10:00:00.000Z', ...over,
});
const mastered = { masteredAt: NOW };
const both = { a: mastered, b: mastered };

describe('masteredUpgrades', () => {
  it('upgrades a complete lesson when every skill is mastered, keeping everything else', () => {
    expect(masteredUpgrades([lesson], toProgressMap([row('complete')]), both)).toEqual([row('mastered')]);
  });

  it('waits until every skill is mastered', () => {
    const map = toProgressMap([row('complete')]);
    expect(masteredUpgrades([lesson], map, { a: mastered })).toEqual([]);
    expect(masteredUpgrades([lesson], map, { a: mastered, b: { masteredAt: null } })).toEqual([]);
  });

  it('leaves unfinished and already mastered lessons alone, so it can never downgrade or write twice', () => {
    for (const state of ['not-started', 'in-progress', 'mastered'] as const) {
      expect(masteredUpgrades([lesson], toProgressMap([row(state)]), both)).toEqual([]);
      expect(masteredUpgrades([lesson], toProgressMap([row(state)]), {})).toEqual([]);
    }
    expect(masteredUpgrades([lesson], new Map(), both)).toEqual([]);
  });

  it('never masters a lesson that teaches no skill', () => {
    expect(upgradeCandidates([{ id: 'l1', skills: [] }], toProgressMap([row('complete')]))).toEqual([]);
  });
});

describe('upgradeMasteredLessons', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  function seedSkills() {
    const state = (skill: string): SkillState => ({ skill, halfLifeDays: 32, accuracy: 0.95, lastAt: NOW - 1000, sessions: 4, lapses: 0, masteredAt: NOW - 1000, source: 'practice' });
    localStorage.setItem(MASTERY_KEY, JSON.stringify({ ...emptyCheckpoint(), settledThrough: NOW - 500, skills: { a: state('a'), b: state('b') } }));
  }
  const stored = () => JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? '{}') as Record<string, LessonProgress>;

  it('saves the upgrade once; running it again writes nothing', async () => {
    seedSkills();
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ l1: row('complete') }));
    const sink = createLocalProgressSink();
    const save = vi.spyOn(sink, 'saveLessonProgress');
    expect(await upgradeMasteredLessons([lesson], { sink, now: NOW })).toEqual([row('mastered')]);
    expect(stored().l1).toEqual(row('mastered'));
    expect(await upgradeMasteredLessons([lesson], { sink, now: NOW })).toEqual([]);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('works for a lesson marked complete by the placement test', async () => {
    seedSkills();
    const placed = placedProgress(['l1'], [], NOW);
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ l1: placed[0] }));
    await upgradeMasteredLessons([lesson], { now: NOW });
    expect(stored().l1).toMatchObject({ state: 'mastered', bestScore: null });
    // A retake of the test leaves it mastered.
    expect(placedProgress(['l1'], Object.values(stored()), NOW)).toEqual([]);
  });

  it('writes nothing for a learner with no skills yet', async () => {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ l1: row('complete') }));
    expect(await upgradeMasteredLessons([lesson], { now: NOW })).toEqual([]);
    expect(stored().l1!.state).toBe('complete');
  });
});
