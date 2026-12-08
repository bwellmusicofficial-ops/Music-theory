import { pitch } from '@/engine/pitch';
import type { Pitch, Rng, Terminology } from '@/engine/types';
import type { GeneratedQuestion, QuestionGenerator } from '@/lesson/contracts';
import type { Face } from '@/lesson/questions/shared';
import { GRADE_1_TONICS, type MinorForm } from '../shared/params';
import { placeOptions } from '../shared/options';
import { OCTAVE_FOUR, formLink, keyNameAtMidi, scaleType, semitoneStep, toKey, toneStep } from '../shared/pitch-utils';
import { term } from '../shared/terms';
import { paramsSchema, type ToneOrSemitoneParams } from './params';

const text = (s: string): Face => ({ kind: 'text', text: s });

/** E sharp and B sharp are real notes of F sharp and C sharp minor; the keyboard shows them as F and C. */
const isAwkward = (p: Pitch): boolean => p.accidental === 1 && (p.letter === 'E' || p.letter === 'B');

type Gap = 'tone' | 'semitone' | 'three';

/**
 * docs/generators-grade-1.md 3.12 and docs/generators-grades-2-3.md 2.4. Rng calls: keyboard: (1)
 * pick the start, (2) pick the size (1 or 2 semitones), (3) final shuffle. major-scale: (1) pick
 * the key, (2) `int(1, 7)` for the degree, (3) final shuffle. minor-scale: (1) pick the key, (2)
 * pick the form, (3) `int(1, 7)` for the degree, (4) final shuffle.
 */
export function generate(params: ToneOrSemitoneParams, rng: Rng, t: Terminology): GeneratedQuestion {
  const source = params.source ?? 'keyboard';
  let a: Pitch;
  let b: Pitch;
  let flats = false;
  let prompt: string;
  let scaleNote = false;
  let keyboard: { low: string; high: string };
  let form: MinorForm | null = null;
  let d = 0;

  if (source === 'keyboard') {
    a = rng.pick(OCTAVE_FOUR);
    const size = rng.pick([1, 2] as const);
    b = size === 1 ? semitoneStep(a, 'up') : toneStep(a, 'up');
    prompt = `What is the step from ${pitch.displayPitchClass(a)} up to ${pitch.displayPitchClass(b)}?`;
    keyboard = { low: 'C4', high: 'E5' };
  } else if (source === 'major-scale') {
    const key = toKey(rng.pick(params.keys ?? GRADE_1_TONICS));
    d = rng.int(1, 7);
    const scale = pitch.scale(key.tonic, 'major', 4);
    a = scale[d - 1]!;
    b = scale[d]!;
    flats = pitch.keySignature(key) < 0;
    scaleNote = true;
    prompt = `In ${pitch.keyName(key)}, what is the step from note ${d} (${pitch.displayPitchClass(a)}) to note ${d + 1} (${pitch.displayPitchClass(b)})?`;
    keyboard = { low: 'C4', high: 'C6' };
  } else {
    const key = toKey(rng.pick(params.keys ?? GRADE_1_TONICS));
    form = rng.pick(params.forms ?? ['harmonic']);
    d = rng.int(1, 7);
    const scale = pitch.scale(key.tonic, scaleType(key, form), 4);
    a = scale[d - 1]!;
    b = scale[d]!;
    flats = pitch.keySignature(key) < 0;
    scaleNote = true;
    prompt = `In ${pitch.displayPitchClass(key.tonic)} ${formLink(form)}, what is the step from note ${d} (${pitch.displayPitchClass(a)}) to note ${d + 1} (${pitch.displayPitchClass(b)})?`;
    keyboard = { low: 'C4', high: 'C6' };
  }

  const gap = pitch.toMidi(b) - pitch.toMidi(a);
  const A = pitch.displayPitchClass(a);
  const B = pitch.displayPitchClass(b);
  const tone = term('tone', t);
  const semitone = term('semitone', t);
  const semitones = term('semitone', t, { plural: true });
  const mid = keyNameAtMidi(pitch.toMidi(a) + 1, flats);

  const exhibit = {
    kind: 'keyboard' as const,
    highlight: [pitch.formatPitch(a), pitch.formatPitch(b)],
    ...keyboard,
    // The keyboard has no E sharp or B sharp: it shows F and C. Without letter names the key cannot contradict the question.
    ...(isAwkward(a) || isAwkward(b) ? { showLabels: false } : {}),
  };

  if (source !== 'minor-scale') {
    const isSemitone = gap === 1;
    const extra = scaleNote ? ` Only notes 3 to 4 and 7 to 8 of a major scale are a ${semitone} apart.` : '';
    const wrongReason = isSemitone
      ? `${A} and ${B} are neighbouring keys with nothing between them. Neighbours are a ${semitone}, not a ${tone}.${extra}`
      : `${A} and ${B} have one key between them, ${mid}, so they are a ${tone} apart, not a ${semitone}.${extra}`;
    const right = isSemitone ? `A ${semitone}` : `A ${tone}`;
    const wrong = isSemitone ? `A ${tone}` : `A ${semitone}`;
    const placed = placeOptions<Face>(rng, text(right), [{ face: text(wrong), reason: wrongReason }]);
    return { type: 'multiple-choice', prompt, payload: { exhibit, ...placed } };
  }

  // minor-scale: a tone, a semitone or three semitones, three options whatever the form
  const answer: Gap = gap === 1 ? 'semitone' : gap === 2 ? 'tone' : 'three';
  const face: Record<Gap, string> = { tone: `A ${tone}`, semitone: `A ${semitone}`, three: `Three ${semitones}` };
  const formSentence =
    form === 'harmonic'
      ? ` In a harmonic minor scale, notes 6 to 7 are three ${semitones} apart.`
      : form === 'natural'
        ? ` In a natural minor scale, the ${semitones} are notes 2 to 3 and 5 to 6.`
        : ` Going up, the melodic minor's ${semitones} are notes 2 to 3 and 7 to 8.`;
  const mid1 = keyNameAtMidi(pitch.toMidi(a) + 1, flats);
  const mid2 = keyNameAtMidi(pitch.toMidi(a) + 2, flats);
  const reasons: Record<Gap, string> = {
    tone: `${A} and ${B} have one key between them, ${mid}, so they are a ${tone} apart`,
    semitone: `${A} and ${B} are neighbouring keys with nothing between them, so they are a ${semitone} apart`,
    three: `${A} and ${B} have two keys between them, ${mid1} and ${mid2}, so they are three ${semitones} apart`,
  };
  const reasonFor = (chosen: Gap): string => {
    const base =
      answer === 'three'
        ? `${reasons.three}: wider than a ${tone}.`
        : answer === 'semitone' && chosen === 'tone'
          ? `${A} and ${B} are neighbouring keys with nothing between them. Neighbours are a ${semitone}, not a ${tone}.`
          : `${reasons[answer]}, not ${chosen === 'three' ? `three ${semitones}` : `a ${chosen === 'tone' ? tone : semitone}`}.`;
    const withForm = `${base}${formSentence}`;
    return withForm.split(/\s+/).length > 40 ? base : withForm;
  };
  const order: Gap[] = ['tone', 'semitone', 'three'];
  const placed = placeOptions<Face>(
    rng,
    text(face[answer]),
    order.filter((g) => g !== answer).map((g) => ({ face: text(face[g]), reason: reasonFor(g) })),
  );
  return { type: 'multiple-choice', prompt, payload: { exhibit, ...placed } };
}

export const toneOrSemitone: QuestionGenerator<ToneOrSemitoneParams> = {
  id: 'tone-or-semitone',
  paramsSchema,
  generate: (params, rng, t) => generate(params, rng, t),
};
