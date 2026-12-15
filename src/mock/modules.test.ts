/**
 * The mock test page loads only the generators and question types its config uses (modules.ts). These tests prove
 * the papers are unchanged: for every mock config and a spread of seeds, `buildPaperLoading` with the loaded
 * generators (starting from no question types at all) gives exactly the paper `buildPaper` gives with the full
 * registries, and its registry holds every type on the paper.
 */
import { describe, expect, it } from 'vitest';
import { generators } from '@/lesson/generators';
import { loadGenerators } from '@/lesson/generators/load';
import { questionTypes } from '@/lesson/questions';
import { buildPaper } from './engine';
import { listMockConfigs } from './load';
import { buildPaperLoading, loadMockModules, mockModuleIds } from './modules';

const SEEDS = [0, 1, 7, 12345, 2_000_000_011];

describe('mock modules', () => {
  const configs = listMockConfigs();

  it('has mock configs to check', () => {
    expect(configs.length).toBeGreaterThan(0);
  });

  for (const config of configs) {
    it(`${config.id}: builds the same papers as with the full registries`, async () => {
      const loaded = await loadGenerators(mockModuleIds(config).generatorIds);
      for (const terminology of ['uk', 'us'] as const) {
        for (const seed of SEEDS) {
          const want = buildPaper(config, seed, { generators, questionTypes, terminology });
          const got = await buildPaperLoading(config, seed, { generators: loaded, questionTypes: {}, terminology });
          expect(got.paper, `${config.id} ${seed} ${terminology}`).toEqual(want);
          for (const q of got.paper.questions) expect(got.questionTypes[q.type]).toBe(questionTypes[q.type]);
        }
      }
    });

    it(`${config.id}: preloads the generators and the types a sample paper uses`, async () => {
      const m = await loadMockModules(config, 'uk');
      expect(Object.keys(m.generators).sort()).toEqual(mockModuleIds(config).generatorIds.sort());
      const sample = buildPaper(config, 0, { generators, questionTypes, terminology: 'uk' });
      for (const q of sample.questions) expect(m.questionTypes[q.type]).toBe(questionTypes[q.type]);
    });
  }

  it('reports a missing generator exactly as the full registry does', async () => {
    const config = configs[0]!;
    const generated = config.sections.flatMap((s) => s.items).find((i) => i.kind === 'generated')!;
    const broken = {
      ...config,
      sections: [
        {
          ...config.sections[0]!,
          items: [{ kind: 'generated' as const, id: 'gone', generator: { id: 'no-such-generator', params: {} }, skill: generated.skill, count: 1 }],
        },
      ],
    };
    const want = buildPaper(broken, 1, { generators, questionTypes });
    const got = await buildPaperLoading(broken, 1, { generators: await loadGenerators(mockModuleIds(broken).generatorIds), questionTypes: {} });
    expect(got.paper).toEqual(want);
    expect(got.paper.problems.length).toBe(1);
  });
});
