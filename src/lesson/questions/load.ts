import type { QuestionTypeModule, QuestionTypeRegistry } from '@/lesson/contracts';
import type { QuestionTypeId } from '@/lesson/schema';

/**
 * Loads question-type modules (component, payload schema, marking) on demand, so a page downloads only the types its
 * lesson or mock test uses (docs/architecture.md, Performance budget). `index.ts` keeps the eager registry of every
 * type for tests and the dev harness; `load.test.ts` checks that both list the same types, as the same objects. A
 * new type is added to both.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const loaders: Partial<Record<QuestionTypeId, () => Promise<QuestionTypeModule<any, any>>>> = {
  'by-ear': () => import('./by-ear').then((m) => m.byEar),
  'complete-bar': () => import('./complete-bar').then((m) => m.completeBar),
  'find-in-passage': () => import('./find-in-passage').then((m) => m.findInPassage),
  'fix-beaming': () => import('./fix-beaming').then((m) => m.fixBeaming),
  'match-up': () => import('./match-up').then((m) => m.matchUp),
  'multiple-choice': () => import('./multiple-choice').then((m) => m.multipleChoice),
  'note-on-stave': () => import('./note-on-stave').then((m) => m.noteOnStave),
  'ordering': () => import('./ordering').then((m) => m.ordering),
  'place-bar-lines': () => import('./place-bar-lines').then((m) => m.placeBarLines),
  'place-notes': () => import('./place-notes').then((m) => m.placeNotes),
  'play-keyboard': () => import('./play-keyboard').then((m) => m.playKeyboard),
  'spot-mistake': () => import('./spot-mistake').then((m) => m.spotMistake),
  'tap-rhythm': () => import('./tap-rhythm').then((m) => m.tapRhythm),
  'write-key-signature': () => import('./write-key-signature').then((m) => m.writeKeySignature),
};

/** True when a question type with this id can be loaded. */
export function isLoadableQuestionType(type: string): type is QuestionTypeId {
  return Object.prototype.hasOwnProperty.call(loaders, type);
}

/**
 * A registry holding the modules for these question types. A type with no module is left out, so a question of that
 * type is reported exactly as it is with the full registry ("No question type ... is registered").
 */
export async function loadQuestionTypes(types: Iterable<string>): Promise<QuestionTypeRegistry> {
  const wanted = [...new Set(types)].filter(isLoadableQuestionType);
  const loaded = await Promise.all(wanted.map((type) => loaders[type]!()));
  const registry: QuestionTypeRegistry = {};
  wanted.forEach((type, i) => {
    registry[type] = loaded[i];
  });
  return registry;
}
