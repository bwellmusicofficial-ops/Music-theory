import { TheoryError } from '@/engine/api';
import { pitch } from '@/engine/pitch';
import type { Interval, IntervalQuality, Pitch, Rng, Terminology } from '@/engine/types';
import type { GeneratedQuestion, QuestionGenerator } from '@/lesson/contracts';
import type { Face } from '@/lesson/questions/shared';
import { T44, dur } from '../shared/bars';
import { GRADE_1_TONICS, type MinorForm } from '../shared/params';
import { placeOptions, takeDistinct } from '../shared/options';
import { qualityLink, semitonesBetween } from '../shared/place-notes';
import { scaleType, tonicOctave, toKey } from '../shared/pitch-utils';
import { ordinal, term } from '../shared/terms';
import { paramsSchema, type IntervalQualityParams } from './params';

const ALL_FORMS: MinorForm[] = ['harmonic', 'natural', 'melodic'];
const ALL_NUMBERS = [2, 3, 4, 5, 6, 7, 8];

type Quality = 'perfect' | 'major' | 'minor';

const isQuality = (q: IntervalQuality): q is Quality => q === 'perfect' || q === 'major' || q === 'minor';
const PERFECT_NUMBERS = new Set([4, 5, 8]);

/**
 * docs/generators-grades-2-3.md 6.3. Rng calls: (1) pick the key spec; (2) pick the number; (3) only for a
 * minor key: pick the form; (4) `ask: 'full'` only: the final shuffle. `ask: 'type'` offers Perfect, Major
 * and Minor in that fixed order, with no shuffle.
 */
export function generate(params: IntervalQualityParams, rng: Rng, t: Terminology): GeneratedQuestion {
  const clef = params.clef ?? 'treble';
  const ask = params.ask ?? 'type';
  const spec = rng.pick(params.keys ?? GRADE_1_TONICS);
  const n = rng.pick(params.numbers ?? ALL_NUMBERS);
  const key = toKey(spec);
  const minor = key.mode === 'minor';
  const form: MinorForm = minor ? rng.pick(params.forms ?? ALL_FORMS) : 'harmonic';
  const octave = tonicOctave(key, clef);
  const scale = pitch.scale(key.tonic, scaleType(key, form), octave);
  const lower = scale[0]!;
  const upper = scale[n - 1]!;
  const found = pitch.intervalBetween(lower, upper);
  if (found.number !== n || !isQuality(found.quality)) throw new TheoryError(`interval-quality: expected a ${n}th, the engine found ${pitch.intervalName(found)}`);
  const quality: Quality = found.quality;

  const tonic = pitch.displayPitchClass(key.tonic);
  const name = (p: Pitch): string => pitch.displayPitchClass(p);
  const semis = (count: number): string => `${count} ${term('semitone', t, { plural: count !== 1 })}`;
  const have = semitonesBetween(lower, upper);
  const exhibit = {
    kind: 'passage' as const,
    passage: {
      clef,
      key,
      time: { ...T44 },
      bars: [
        {
          events: [
            { kind: 'note' as const, pitches: [lower], duration: dur('minim') },
            { kind: 'note' as const, pitches: [upper], duration: dur('minim') },
          ],
        },
      ],
    },
  };

  if (ask === 'type') {
    const otherThanRight = (q: Quality): string => {
      if (q === 'perfect') {
        return `Only 4ths, 5ths and 8ths can be perfect. This ${ordinal(n)} is ${name(upper)}, ${semis(have)} above ${tonic}, which makes it ${qualityLink(quality)}.`;
      }
      if (quality === 'perfect') {
        return `4ths, 5ths and 8ths are never major or minor. The upper note, ${name(upper)}, is a ${qualityLink('perfect')} ${ordinal(n)} above ${tonic}.`;
      }
      const would = pitch.semitones({ quality: q, number: n });
      return `${name(upper)} is ${semis(have)} above ${tonic}. A ${qualityLink(q)} ${ordinal(n)} would be ${semis(would)}, so this is a ${qualityLink(quality)} ${ordinal(n)}.`;
    };
    const order: Quality[] = ['perfect', 'major', 'minor'];
    const options = order.map((q, i) => ({
      id: ['a', 'b', 'c'][i]!,
      face: { kind: 'text', text: qualityLink(q, true) } as Face,
      ...(q === quality ? {} : { reason: otherThanRight(q) }),
    }));
    return {
      type: 'multiple-choice',
      prompt: minor ? `In ${pitch.keyName(key)}, what type of ${ordinal(n)} is this?` : `What type of ${ordinal(n)} is this?`,
      payload: { exhibit, options, correct: options[order.indexOf(quality)]!.id },
    };
  }

  // ask: 'full'
  const wanted = params.options ?? 3;
  const stepped = (m: number): Interval | null => (m >= 2 && m <= 8 ? pitch.intervalBetween(lower, scale[m - 1]!) : null);
  const swapped: Interval | null = PERFECT_NUMBERS.has(n) ? null : { quality: quality === 'major' ? 'minor' : 'major', number: n };
  const formMates: Interval[] = minor
    ? ALL_FORMS.filter((f) => f !== form).flatMap((f) => {
        const other = pitch.intervalBetween(lower, pitch.scale(key.tonic, scaleType(key, f), octave)[n - 1]!);
        return other.quality !== quality ? [other] : [];
      })
    : [];
  const candidates: Interval[] = [swapped, stepped(n + 1), stepped(n - 1), ...formMates, stepped(n + 2), stepped(n - 2), stepped(n + 3), stepped(n - 3)].filter(
    (c): c is Interval => c !== null,
  );
  const label = (i: Interval): string => `${qualityLink(i.quality, true)} ${ordinal(i.number)}`;
  const text = (i: Interval): string => `${i.quality} ${i.number}`;
  const wrong = takeDistinct(candidates, wanted - 1, text, [text(found)]);
  const placed = placeOptions<Face>(
    rng,
    { kind: 'text', text: label(found) },
    wrong.map((w) => ({
      face: { kind: 'text' as const, text: label(w) },
      reason: `A ${qualityLink(w.quality)} ${ordinal(w.number)} would be ${semis(pitch.semitones(w))} above ${tonic}. This note, ${name(upper)}, is ${semis(have)} above: a ${qualityLink(quality)} ${ordinal(n)}.`,
    })),
  );
  return { type: 'multiple-choice', prompt: 'Name this interval.', payload: { exhibit, ...placed } };
}

export const intervalQuality: QuestionGenerator<IntervalQualityParams> = {
  id: 'interval-quality',
  paramsSchema,
  generate: (params, rng, t) => generate(params, rng, t),
};

