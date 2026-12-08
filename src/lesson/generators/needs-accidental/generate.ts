import { TheoryError } from '@/engine/api';
import { pitch } from '@/engine/pitch';
import type { Bar, Clef, Key, Rng, ScoreEvent, Terminology } from '@/engine/types';
import type { GeneratedQuestion, QuestionGenerator } from '@/lesson/contracts';
import { C_MAJOR_KEY, T44, dur } from '../shared/bars';
import { linkedKeyLabel, toKey } from '../shared/pitch-utils';
import { plainTerm, term } from '../shared/terms';
import { attemptMelody, stepPitches, type Form } from './melody';
import { DEFAULT_KEYS, paramsSchema, type NeedsAccidentalParams } from './params';

/** The spec allows 100 attempts. Attempts are cheap and a refused one only costs draws, so up to 1000 are made: questions the spec could build come out the same, and heavily signed keys also work. */
const MAX_ATTEMPTS = 1000;

/**
 * docs/generators-grades-2-3.md 2.5. Rng calls: (1) pick the key spec; (2) only for a minor key:
 * pick the form; then, per attempt (up to 1000): (3) one pick of a rhythm pattern per bar except
 * the last, (4) pick the start step, (5) one pick of the next step per further note except the
 * last. No final shuffle.
 */
export function generate(params: NeedsAccidentalParams, rng: Rng, t: Terminology): GeneratedQuestion {
  const clef: Clef = params.clef ?? 'treble';
  const select = params.select ?? 'event';
  const bars = params.bars ?? 3;
  const key: Key = toKey(rng.pick(params.keys ?? DEFAULT_KEYS));
  const minor = key.mode === 'minor';
  const form: Form = minor ? rng.pick(params.forms ?? ['harmonic']) : 'harmonic';

  const stepPitch = stepPitches(key, form, clef);
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const found = attemptMelody(rng, key, select, bars, stepPitch);
    if (!found) continue;
    const { patterns, real, barOf, barNeeds } = found;

    // Written with no key signature and every note natural: the learner supplies the signs.
    let next = 0;
    const written: Bar[] = patterns.map((pattern) => ({
      events: pattern.map((value): ScoreEvent => {
        const p = real[next++]!;
        return { kind: 'note', pitches: [{ letter: p.letter, accidental: 0, octave: p.octave }], duration: dur(value) };
      }),
    }));
    const eventOf = (i: number) => i - barOf.findIndex((b) => b === barOf[i]);
    const targets =
      select === 'event'
        ? real.flatMap((p, i) => (p.accidental !== 0 ? [{ bar: barOf[i]!, event: eventOf(i) }] : []))
        : barNeeds.flatMap((needs, bar) => (needs ? [] : [{ bar }]));

    const keyText = minor && form === 'natural' ? linkedKeyLabel(key, 'natural') : pitch.keyName(key);
    const keySignature = plainTerm('key-signature', 'key signature');
    return {
      type: 'find-in-passage',
      prompt:
        select === 'event'
          ? `This melody is in ${keyText}, with no ${keySignature}. Tap every note that needs a sharp or flat.`
          : `This melody is in ${keyText}, with no ${keySignature}. Tap every ${term('bar', t)} that needs no sharps or flats.`,
      payload: {
        passage: { clef, key: C_MAJOR_KEY, time: { ...T44 }, bars: written },
        select,
        targets,
        feature: select === 'event' ? 'notes that need a sharp or flat' : `${term('bar', t, { plural: true })} that need no sharps or flats`,
      },
    };
  }
  throw new TheoryError(`needs-accidental: no suitable melody in ${pitch.keyName(key)} after ${MAX_ATTEMPTS} attempts`);
}

export const needsAccidental: QuestionGenerator<NeedsAccidentalParams> = {
  id: 'needs-accidental',
  paramsSchema,
  generate: (params, rng, t) => generate(params, rng, t),
};
