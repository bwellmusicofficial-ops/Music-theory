import { describe, expect, it } from 'vitest';
import { listLessons } from '@/content/load';
import { generators } from '../lesson/generators';
import { questionTypes } from '../lesson/questions';
import { createMasteryStore } from '../mastery/store';
import { PROGRESS_KEY } from '../lesson/progress/local';
import { seedScenario, SCENARIOS } from './dev-seed';
import { mixLessonIds } from './lesson-data';
import { loadPlanQuestionTypes, planMixLoading } from './modules';
import { planMix } from './plan';
import { mixLessons } from './slim';
import { toLessonMeta } from '../progress-view';

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => void map.delete(k),
    setItem: (k, v) => void map.set(k, v),
  } as Storage;
}
// `Object.keys(storage)` is how seedScenario clears old keys; give the fake real own properties for it.
function storage(): Storage {
  return new Proxy(memoryStorage(), { ownKeys: () => [], getOwnPropertyDescriptor: () => undefined });
}

const lessons = mixLessons(listLessons());

describe('a mix planned with on-demand generators is the mix the full registry gives', () => {
  for (const scenario of SCENARIOS.filter((s) => s !== 'in-progress' && s !== 'done')) {
    it(scenario, async () => {
      const s = storage();
      const now = Date.now();
      seedScenario(scenario, lessons, now, s);
      const open = createMasteryStore({ storage: s }).open(now);
      const completed = new Set(Object.keys(JSON.parse(s.getItem(PROGRESS_KEY) ?? '{}')));
      // Only the lessons the page would fetch.
      const fetched = lessons.filter((l) => mixLessonIds(listLessons().map(toLessonMeta), completed).includes(l.id));
      const base = { learner: open, completedLessonIds: completed, terminology: 'uk' as const };
      const full = planMix({ ...base, lessons, generators });
      const loaded = await planMixLoading({ ...base, lessons: fetched });
      expect(loaded).toEqual(full);
      if (full.items.length > 0) {
        const types = await loadPlanQuestionTypes(full);
        for (const item of full.items) expect(types[item.question.type]).toBe(questionTypes[item.question.type]);
      }
    });
  }
});

describe('mixLessonIds', () => {
  const metas = [
    { id: 'a', status: 'reviewed' as const },
    { id: 'b', status: 'draft' as const },
    { id: 'c', status: 'reviewed' as const },
    { id: 'd', status: 'reviewed' as const },
  ];
  it('keeps completed reviewed lessons, in curriculum order, never a draft', () => {
    expect(mixLessonIds(metas, new Set(['d', 'b', 'a']))).toEqual(['a', 'd']);
    expect(mixLessonIds(metas, new Set())).toEqual([]);
  });
});
