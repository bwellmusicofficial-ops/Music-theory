import { TheoryError } from '@/engine/api';
import { pitch } from '@/engine/pitch';
import type { Pitch, Rng } from '@/engine/types';
import type { GeneratedQuestion, QuestionGenerator } from '@/lesson/contracts';
import type { PlaceNotesBlank, PlaceNotesPayload } from '@/lesson/questions/place-notes';
import { T44, dur } from '../shared/bars';
import { GRADE_1_TONICS, type MinorForm } from '../shared/params';
import { drawnKey, needsAccidentals, qualityLink, signatureWhy, withArticle } from '../shared/place-notes';
import { scaleType, tonicOctave, toKey } from '../shared/pitch-utils';
import { ordinal } from '../shared/terms';
import { paramsSchema, type IntervalWriteParams } from './params';

const ALL_FORMS: MinorForm[] = ['harmonic', 'natural', 'melodic'];
const ALL_NUMBERS = [2, 3, 4, 5, 6, 7, 8];

const sameNote = (a: Pitch, b: Pitch): boolean => a.letter === b.letter && a.accidental === b.accidental && a.octave === b.octave;

/**
 * docs/generators-grades-2-3.md 6.4. Rng calls: (1) pick the key spec; (2) pick the number; (3) only for a
 * minor key with `by: 'quality'` and a 6th or 7th: pick the form (it decides which type is asked). Nothing else.
 * The model answer is the major scale's note, or the harmonic minor's (the form's, for `by: 'quality'`).
 */
export function generate(params: IntervalWriteParams, rng: Rng): GeneratedQuestion {
  const clef = params.clef ?? 'treble';
  const by = params.by ?? 'number';
  const shape = params.shape ?? 'melodic';
  const signature = params.signature ?? 'key';
  const spec = rng.pick(params.keys ?? GRADE_1_TONICS);
  const n = rng.pick(params.numbers ?? ALL_NUMBERS);
  const key = toKey(spec);
  const minor = key.mode === 'minor';
  const form: MinorForm = minor && by === 'quality' && (n === 6 || n === 7) ? rng.pick(params.forms ?? ALL_FORMS) : 'harmonic';
  const octave = tonicOctave(key, clef);
  const scale = pitch.scale(key.tonic, scaleType(key, form), octave);
  const tonic = scale[0]!;
  const model = scale[n - 1]!;
  const found = pitch.intervalBetween(tonic, model);
  if (found.number !== n) throw new TheoryError(`interval-write: expected a ${n}th, the engine found ${pitch.intervalName(found)}`);
  if (by === 'quality') {
    const back = pitch.transpose(tonic, found, 'up');
    if (!sameNote(back, model)) throw new TheoryError(`interval-write: ${pitch.intervalName(found)} above ${pitch.formatPitch(tonic)} is not ${pitch.formatPitch(model)}`);
  }

  // Ruling 11: by number, either form of the 6th or 7th of a minor key is accepted.
  const alsoAccept: Pitch[] = [];
  if (minor && by === 'number' && (n === 6 || n === 7)) {
    for (const f of ALL_FORMS) {
      const other = pitch.scale(key.tonic, scaleType(key, f), octave)[n - 1]!;
      if (!sameNote(other, model) && !alsoAccept.some((a) => sameNote(a, other))) alsoAccept.push(other);
    }
  }

  const tonicName = pitch.displayPitchClass(key.tonic);
  const size = by === 'number' ? (n === 8 ? 'an [[8th|octave]]' : withArticle(n)) : `a ${qualityLink(found.quality)} ${ordinal(n)}`;
  const role = by === 'number' && n === 8 ? `an octave above ${tonicName}` : `${size} above ${tonicName}`;
  const why = alsoAccept.length === 0 ? signatureWhy(model, key, signature) : undefined;
  const blank: PlaceNotesBlank =
    shape === 'harmonic' ? { bar: 0, event: 0, head: 1, role, ...(alsoAccept.length > 0 ? { alsoAccept } : {}), ...(why ? { why } : {}) } : { bar: 0, event: 1, role, ...(alsoAccept.length > 0 ? { alsoAccept } : {}), ...(why ? { why } : {}) };

  const shown = drawnKey(key, signature);
  const note = (pitches: Pitch[], value: 'minim' | 'semibreve') => ({ kind: 'note' as const, pitches, duration: dur(value) });
  const events =
    shape === 'harmonic' ? [note([{ ...tonic }, { ...model }], 'semibreve')] : [note([{ ...tonic }], 'minim'), note([{ ...model }], 'minim')];
  const payload: PlaceNotesPayload = {
    passage: { clef, key: shown, time: { ...T44 }, bars: [{ events }] },
    blanks: [blank],
    accidentals: needsAccidentals(key),
    speech: 'names',
  };
  return {
    type: 'place-notes',
    prompt: `In ${pitch.keyName(key)}, write the note ${size} above the [[tonic|tonic]].`,
    payload,
  };
}

export const intervalWrite: QuestionGenerator<IntervalWriteParams> = {
  id: 'interval-write',
  paramsSchema,
  generate: (params, rng) => generate(params, rng),
};
