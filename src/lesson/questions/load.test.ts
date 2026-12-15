import { describe, expect, it } from 'vitest';
import { questionTypes } from './index';
import { isLoadableQuestionType, loadQuestionTypes } from './load';

describe('loadQuestionTypes', () => {
  it('loads the same modules as the eager registry, under the same type ids', async () => {
    const all = Object.keys(questionTypes);
    const loaded = await loadQuestionTypes(all);
    expect(Object.keys(loaded).sort()).toEqual(all.sort());
    for (const [type, mod] of Object.entries(loaded)) {
      expect(mod, type).toBe(questionTypes[type as keyof typeof questionTypes]);
      expect(mod!.type).toBe(type);
    }
  });

  it('loads only the types asked for and leaves out unknown ones', async () => {
    const loaded = await loadQuestionTypes(['ordering', 'not-a-type', 'ordering', 'match-up']);
    expect(Object.keys(loaded).sort()).toEqual(['match-up', 'ordering']);
    expect(isLoadableQuestionType('not-a-type')).toBe(false);
    expect(isLoadableQuestionType('place-notes')).toBe(true);
  });
});
