import { describe, expect, it } from 'vitest';
import { generators } from './index';
import { loadableGeneratorIds, loadGenerators } from './load';

describe('loadGenerators', () => {
  it('can load exactly the generators in the eager registry', () => {
    expect([...loadableGeneratorIds].sort()).toEqual(Object.keys(generators).sort());
  });

  it('loads the same generator objects as the eager registry, under the same ids', async () => {
    const loaded = await loadGenerators(Object.keys(generators));
    expect(Object.keys(loaded).sort()).toEqual(Object.keys(generators).sort());
    for (const [id, generator] of Object.entries(loaded)) {
      expect(generator, id).toBe(generators[id]);
      expect(generator.id).toBe(id);
    }
  });

  it('loads only the ids asked for, once each, and leaves out unknown ids', async () => {
    const loaded = await loadGenerators(['count-beats', 'no-such-generator', 'count-beats', 'key-facts']);
    expect(Object.keys(loaded).sort()).toEqual(['count-beats', 'key-facts']);
  });

  it('gives an empty registry for no ids', async () => {
    expect(await loadGenerators([])).toEqual({});
  });
});
