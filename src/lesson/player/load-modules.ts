/**
 * Loads only the generators and question types one lesson uses, so the lesson page does not download every one
 * of them up front (docs/architecture.md, Performance budget). The registries it returns hold the same objects as
 * the full registries in `generators/index.ts` and `questions/index.ts`, so the player resolves and marks every
 * question of the lesson exactly as it would with the full ones: a generator id or type that does not exist is
 * missing from both.
 */

import type { GeneratorRegistry, QuestionTypeRegistry } from '../contracts';
import { loadGenerators } from '../generators/load';
import { loadQuestionTypes } from '../questions/load';
import type { Lesson } from '../schema';

export interface LessonModules {
  generators: GeneratorRegistry;
  questionTypes: QuestionTypeRegistry;
}

/**
 * The generator ids and question types named by a lesson's practice and challenge questions. A generated question's
 * type is the one its generator makes (content.test.ts checks this for every lesson, over many seeds).
 */
export function lessonModuleIds(lesson: Pick<Lesson, 'steps'>): { generatorIds: string[]; questionTypes: string[] } {
  const questions = [...lesson.steps.practice.questions, ...lesson.steps.challenge.questions];
  const generatorIds = new Set<string>();
  const questionTypes = new Set<string>();
  for (const q of questions) {
    questionTypes.add(q.type);
    if (q.source === 'generated') generatorIds.add(q.generator.id);
  }
  return { generatorIds: [...generatorIds], questionTypes: [...questionTypes] };
}

export async function loadLessonModules(lesson: Pick<Lesson, 'steps'>): Promise<LessonModules> {
  const ids = lessonModuleIds(lesson);
  const [generators, questionTypes] = await Promise.all([
    loadGenerators(ids.generatorIds),
    loadQuestionTypes(ids.questionTypes),
  ]);
  return { generators, questionTypes };
}
