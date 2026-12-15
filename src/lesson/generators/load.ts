import type { GeneratorRegistry, QuestionGenerator } from '@/lesson/contracts';

/**
 * Loads question generators on demand, by the id used in lesson files, so a page downloads only the generators its
 * lesson or mock test uses (docs/architecture.md, Performance budget). `index.ts` keeps the eager registry of every
 * generator for tests and the dev harness; `load.test.ts` checks that both list the same generators, as the same
 * objects. A new generator is added to both.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const loaders: Record<string, () => Promise<QuestionGenerator<any>>> = {
  'accidental-lasts': () => import('./accidental-lasts').then((m) => m.accidentalLasts),
  'choose-clef': () => import('./choose-clef').then((m) => m.chooseClef),
  'choose-note-value': () => import('./choose-note-value').then((m) => m.chooseNoteValue),
  'complete-the-bar': () => import('./complete-the-bar').then((m) => m.completeTheBar),
  'contrast-by-ear': () => import('./contrast-by-ear').then((m) => m.contrastByEar),
  'count-beats': () => import('./count-beats').then((m) => m.countBeats),
  'fix-beaming': () => import('./fix-beaming').then((m) => m.fixBeaming),
  'interval-by-number': () => import('./interval-by-number').then((m) => m.intervalByNumber),
  'interval-place': () => import('./interval-place').then((m) => m.intervalPlace),
  'interval-quality': () => import('./interval-quality').then((m) => m.intervalQuality),
  'interval-write': () => import('./interval-write').then((m) => m.intervalWrite),
  'key-facts': () => import('./key-facts').then((m) => m.keyFacts),
  'keyboard-find': () => import('./keyboard-find').then((m) => m.keyboardFind),
  'major-or-minor-by-ear': () => import('./major-or-minor-by-ear').then((m) => m.majorOrMinorByEar),
  'match-note-values': () => import('./match-note-values').then((m) => m.matchNoteValues),
  'name-note-on-stave': () => import('./name-note-on-stave').then((m) => m.nameNoteOnStave),
  'needs-accidental': () => import('./needs-accidental').then((m) => m.needsAccidental),
  'octave-transpose': () => import('./octave-transpose').then((m) => m.octaveTranspose),
  'order-note-values': () => import('./order-note-values').then((m) => m.orderNoteValues),
  'place-bar-lines': () => import('./place-bar-lines').then((m) => m.placeBarLines),
  'play-scale-or-triad': () => import('./play-scale-or-triad').then((m) => m.playScaleOrTriad),
  'play-written-note': () => import('./play-written-note').then((m) => m.playWrittenNote),
  'rewrite-values': () => import('./rewrite-values').then((m) => m.rewriteValues),
  'same-note-other-clef': () => import('./same-note-other-clef').then((m) => m.sameNoteOtherClef),
  'scale-complete': () => import('./scale-complete').then((m) => m.scaleComplete),
  'spot-scale-note': () => import('./spot-scale-note').then((m) => m.spotScaleNote),
  'spot-the-bar': () => import('./spot-the-bar').then((m) => m.spotTheBar),
  'tap-note-values': () => import('./tap-note-values').then((m) => m.tapNoteValues),
  'tap-rests-and-ties': () => import('./tap-rests-and-ties').then((m) => m.tapRestsAndTies),
  'term-meaning': () => import('./term-meaning').then((m) => m.termMeaning),
  'tone-or-semitone': () => import('./tone-or-semitone').then((m) => m.toneOrSemitone),
  'triad-complete': () => import('./triad-complete').then((m) => m.triadComplete),
  'write-key-signature': () => import('./write-key-signature').then((m) => m.writeKeySignature),
};

/** Every generator id that can be loaded. */
export const loadableGeneratorIds: readonly string[] = Object.keys(loaders);

/**
 * A registry holding the generators with these ids. An id with no generator is left out, so resolving a question
 * that names it fails exactly as it does with the full registry ("No generator is registered with id ...").
 */
export async function loadGenerators(ids: Iterable<string>): Promise<GeneratorRegistry> {
  const wanted = [...new Set(ids)].filter((id) => Object.prototype.hasOwnProperty.call(loaders, id));
  const loaded = await Promise.all(wanted.map((id) => loaders[id]()));
  const registry: GeneratorRegistry = {};
  wanted.forEach((id, i) => {
    registry[id] = loaded[i];
  });
  return registry;
}
