/**
 * Loading what a mix needs on demand (docs/architecture.md, Performance budget), so `/mix` and the home card do
 * not download every generator and question type up front.
 *
 * Planning draws questions from generators, and which ones it reaches depends on the learner. So the plan is built
 * with a registry that notes every generator id it asks for and does not have; those are loaded and the plan is
 * built again, until it asks for nothing new. Planning is deterministic, so the final plan is exactly the one the
 * full registry gives: every generator it looked up was there, or does not exist at all (and fails as before).
 */

import type { GeneratorRegistry, QuestionTypeRegistry } from '../lesson/contracts';
import { loadGenerators, loadableGeneratorIds } from '../lesson/generators/load';
import { loadQuestionTypes } from '../lesson/questions/load';
import type { MixPlan } from '../mastery/types';
import { planMix, type PlanInput } from './plan';

/** Generators loaded so far on this page, so a second plan (another round, the home card) downloads nothing again. */
let loaded: GeneratorRegistry = {};

export async function planMixLoading(input: Omit<PlanInput, 'generators'>): Promise<MixPlan> {
  const known = new Set(loadableGeneratorIds);
  for (;;) {
    const missing = new Set<string>();
    const have = loaded;
    const probe = new Proxy(have, {
      get(target, key, receiver) {
        if (typeof key === 'string' && !Object.prototype.hasOwnProperty.call(target, key) && known.has(key)) missing.add(key);
        return Reflect.get(target, key, receiver);
      },
    });
    const plan = planMix({ ...input, generators: probe });
    if (missing.size === 0) return plan;
    loaded = { ...loaded, ...(await loadGenerators(missing)) };
  }
}

/** The question types a plan's questions are of: what the player needs before it can show them. */
export function loadPlanQuestionTypes(plan: Pick<MixPlan, 'items'>): Promise<QuestionTypeRegistry> {
  return loadQuestionTypes(plan.items.map((i) => i.question.type));
}
