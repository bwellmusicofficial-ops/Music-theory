/**
 * Loading what a placement test needs on demand (docs/architecture.md, Performance budget). Same approach as the
 * Daily Mix (`src/mix/modules.ts`): the step is computed with a registry that notes every generator id it asks for
 * and does not have; those are loaded and the step is computed again until it asks for nothing new. The engine is
 * deterministic, so the result is the one the full registry gives.
 */

import type { GeneratorRegistry, QuestionTypeRegistry } from '../lesson/contracts';
import { loadGenerators, loadableGeneratorIds } from '../lesson/generators/load';
import { loadQuestionTypes } from '../lesson/questions/load';
import type { AttemptEvent } from '../lesson/contracts';
import { placementStep, type PlacementInput, type PlacementStep } from '../mastery/placement';

let generators: GeneratorRegistry = {};
let types: QuestionTypeRegistry = {};

export async function stepLoading(
  input: Omit<PlacementInput, 'generators'>,
  answers: readonly AttemptEvent[],
  now: number,
  finishNow: boolean,
): Promise<PlacementStep> {
  const known = new Set(loadableGeneratorIds);
  for (;;) {
    const missing = new Set<string>();
    const have = generators;
    const probe = new Proxy(have, {
      get(target, key, receiver) {
        if (typeof key === 'string' && !Object.prototype.hasOwnProperty.call(target, key) && known.has(key)) missing.add(key);
        return Reflect.get(target, key, receiver);
      },
    });
    let step: PlacementStep | null = null;
    let failure: unknown = null;
    try {
      step = placementStep({ ...input, generators: probe }, answers, now, finishNow);
    } catch (e) {
      failure = e;
    }
    if (missing.size === 0) {
      if (failure) throw failure;
      return step as PlacementStep;
    }
    generators = { ...generators, ...(await loadGenerators(missing)) };
  }
}

/** The question-type modules loaded so far, after loading `wanted`. */
export async function ensureTypes(wanted: Iterable<string>): Promise<QuestionTypeRegistry> {
  const need = [...wanted].filter((t) => !Object.prototype.hasOwnProperty.call(types, t));
  if (need.length > 0) types = { ...types, ...(await loadQuestionTypes(need)) };
  return types;
}
