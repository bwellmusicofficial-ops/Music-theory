/**
 * Loads only the generators and question types one mock test uses, so the mock test page does not download every
 * one of them up front (docs/architecture.md, Performance budget).
 *
 * The generators are named in the config. The question types are the authored ones in the config plus whatever the
 * generators make, which is only known by drawing: `buildPaperLoading` builds the paper, loads any type the build
 * asked for and did not have, and builds again until nothing is missing. Building is deterministic, so the final
 * paper is exactly the one `buildPaper` gives with the full registries: every type it looked up was there, or does
 * not exist at all.
 */

import type { GeneratorRegistry, QuestionTypeRegistry } from '@/lesson/contracts';
import { loadGenerators } from '@/lesson/generators/load';
import { isLoadableQuestionType, loadQuestionTypes } from '@/lesson/questions/load';
import type { Terminology } from '@/engine/types';
import { buildPaper, type Paper } from './engine';
import type { MockConfig } from './schema';

export interface MockModules {
  generators: GeneratorRegistry;
  questionTypes: QuestionTypeRegistry;
}

/** The generator ids and the authored question types a config names. */
export function mockModuleIds(config: MockConfig): { generatorIds: string[]; questionTypes: string[] } {
  const generatorIds = new Set<string>();
  const questionTypes = new Set<string>();
  for (const section of config.sections) {
    for (const item of section.items) {
      if (item.kind === 'generated') generatorIds.add(item.generator.id);
      else for (const q of item.bank) questionTypes.add(q.type);
    }
  }
  return { generatorIds: [...generatorIds], questionTypes: [...questionTypes] };
}

/**
 * Builds a paper, loading the question types it turns out to need. Returns the paper and the registry, which then
 * holds every type on the paper (the test marks with it).
 */
export async function buildPaperLoading(
  config: MockConfig,
  seed: number,
  options: { generators: GeneratorRegistry; questionTypes: QuestionTypeRegistry; terminology?: Terminology },
): Promise<{ paper: Paper; questionTypes: QuestionTypeRegistry }> {
  let types: QuestionTypeRegistry = { ...options.questionTypes };
  for (;;) {
    const missing = new Set<string>();
    const have = types;
    const probe = new Proxy(have, {
      get(target, key, receiver) {
        if (typeof key === 'string' && !Object.prototype.hasOwnProperty.call(target, key) && isLoadableQuestionType(key)) {
          missing.add(key);
        }
        return Reflect.get(target, key, receiver);
      },
    });
    const paper = buildPaper(config, seed, { generators: options.generators, questionTypes: probe, terminology: options.terminology });
    if (missing.size === 0) return { paper, questionTypes: types };
    types = { ...types, ...(await loadQuestionTypes(missing)) };
  }
}

/**
 * Loads the config's generators and its authored question types, then draws one sample paper to load the types its
 * generators make, so that starting the test rarely has anything left to download.
 */
export async function loadMockModules(config: MockConfig, terminology: Terminology): Promise<MockModules> {
  const ids = mockModuleIds(config);
  const [generators, questionTypes] = await Promise.all([
    loadGenerators(ids.generatorIds),
    loadQuestionTypes(ids.questionTypes),
  ]);
  const sample = await buildPaperLoading(config, 0, { generators, questionTypes, terminology });
  return { generators, questionTypes: sample.questionTypes };
}
