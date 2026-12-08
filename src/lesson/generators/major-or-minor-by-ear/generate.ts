import { pitch } from '@/engine/pitch';
import type { Key, Pitch, PitchClass, Rng, ScoreEvent, Terminology } from '@/engine/types';
import type { GeneratedQuestion, QuestionGenerator } from '@/lesson/contracts';
import type { Face } from '@/lesson/questions/shared';
import { C_MAJOR_KEY, T44, dur } from '../shared/bars';
import { MELODY_CONTOURS, contourPitches, melodyPassage, scaleType, toKey } from '../shared/pitch-utils';
import { ordinal, plainTerm, term } from '../shared/terms';
import type { MinorForm } from '../shared/params';
import { DEFAULT_KEYS, DEFAULT_TONICS, paramsSchema, type MajorOrMinorByEarParams } from './params';

const text = (s: string): Face => ({ kind: 'text', text: s });
const note = (pitches: Pitch[], value: 'crotchet' | 'minim' | 'semibreve'): ScoreEvent => ({ kind: 'note', pitches: pitches.map((p) => ({ ...p })), duration: dur(value) });

/** A clip is heard, never seen: treble clef and C major, with any sharps or flats carried by the pitches. */
const clip = (bars: ScoreEvent[][], bpm: number) => ({
  passage: { clef: 'treble' as const, key: C_MAJOR_KEY, time: { ...T44 }, bars: bars.map((events) => ({ events })) },
  bpm,
});

type Quality = 'major' | 'minor';
const OTHER: Record<Quality, Quality> = { major: 'minor', minor: 'major' };

/** "Major" / "Minor" options in fixed order (no shuffle), with the reason for the wrong one. */
function majorMinor(right: Quality, reasonWhenChosen: Record<Quality, string>) {
  const options = (['major', 'minor'] as const).map((q, i) => ({
    id: i === 0 ? 'a' : 'b',
    face: text(q === 'major' ? 'Major' : 'Minor'),
    ...(q === right ? {} : { reason: reasonWhenChosen[q] }),
  }));
  return { options, correct: right === 'major' ? 'a' : 'b' };
}

const ordinalNote = (n: number): string => ordinal(n);

/**
 * docs/generators-grades-2-3.md 2.6. Fixed option order, no final shuffle. Rng calls: scale: (1) pick the
 * tonic, (2) pick major or minor, (3) only for minor: pick the form; triad: (1) tonic, (2) quality;
 * melody: (1) pick the key spec, (2) pick the contour; interval: (1) tonic, (2) pick the number, (3) pick
 * major or minor; perfect: (1) tonic, (2) pick the number.
 */
export function generate(params: MajorOrMinorByEarParams, rng: Rng, t: Terminology): GeneratedQuestion {
  const semitones = term('semitone', t, { plural: true });
  const semitone = term('semitone', t);
  const tonics: PitchClass[] = params.tonics ?? DEFAULT_TONICS;

  if (params.ask === 'scale') {
    const bpm = params.bpm ?? 90;
    const tonic = rng.pick(tonics);
    const quality: Quality = rng.pick(['major', 'minor'] as const);
    const minorKey: Key = { tonic, mode: 'minor' };
    const form: MinorForm = quality === 'minor' ? rng.pick(params.forms ?? ['harmonic']) : 'harmonic';
    const notes = pitch.scale(tonic, quality === 'major' ? 'major' : scaleType(minorKey, form), 4);
    const widen = form === 'harmonic' && quality === 'minor' ? ' Listen for the wide step near the top.' : '';
    const minorReason = `The 3rd note is low, only three ${semitones} above the first, which gives the darker minor sound. This scale is minor.${widen}`;
    return {
      type: 'by-ear',
      prompt: 'Is this scale major or minor?',
      payload: {
        clips: [clip([notes.slice(0, 4).map((p) => note([p], 'crotchet')), notes.slice(4).map((p) => note([p], 'crotchet'))], bpm)],
        ...majorMinor(quality, {
          major: minorReason,
          minor: `The 3rd note is high, four ${semitones} above the first, which gives the bright major sound. This scale is major.`,
        }),
      },
    };
  }

  if (params.ask === 'triad') {
    const bpm = params.bpm ?? 60;
    const tonic = rng.pick(tonics);
    const quality: Quality = rng.pick(['major', 'minor'] as const);
    const chord = pitch.triadPitches({ root: tonic, quality, inversion: 0 }, 4);
    const reason = `The middle note is ${quality === 'minor' ? 'low' : 'high'}: a ${quality === 'minor' ? plainTerm('minor-interval', 'minor') : plainTerm('major-interval', 'major')} 3rd above the bottom note. That is the ${quality === 'minor' ? 'darker' : 'brighter'} sound of a ${quality === 'minor' ? plainTerm('minor-triad', 'minor triad') : plainTerm('major-triad', 'major triad')}.`;
    return {
      type: 'by-ear',
      prompt: 'Is this chord major or minor?',
      payload: {
        clips: [clip([[...chord.map((p) => note([p], 'crotchet')), note(chord, 'crotchet')]], bpm)],
        ...majorMinor(quality, { major: reason, minor: reason }),
      },
    };
  }

  if (params.ask === 'melody') {
    const bpm = params.bpm ?? 90;
    const key = toKey(rng.pick(params.keys ?? DEFAULT_KEYS));
    const contour = rng.pick(MELODY_CONTOURS);
    const passage = melodyPassage(contourPitches(key, contour, 'treble'), 'treble', C_MAJOR_KEY);
    const quality: Quality = key.mode;
    const reason = `This tune sounds ${quality === 'minor' ? 'darker' : 'brighter'}: it is built on a ${quality} scale and ends on its first note. It is ${quality}.`;
    return {
      type: 'by-ear',
      prompt: 'Is this tune major or minor?',
      payload: { clips: [{ passage, bpm }], ...majorMinor(quality, { major: reason, minor: reason }) },
    };
  }

  if (params.ask === 'interval') {
    const bpm = params.bpm ?? 60;
    const tonic = rng.pick(tonics);
    const n = rng.pick(params.numbers ?? [3, 6]);
    const quality: Quality = rng.pick(['major', 'minor'] as const);
    const low: Pitch = { ...tonic, octave: 4 };
    const high = pitch.transpose(low, { quality, number: n }, 'up');
    const word = (q: Quality) => (q === 'major' ? plainTerm('major-interval', 'major') : plainTerm('minor-interval', 'minor'));
    const face = (q: Quality) => text(`${q === 'major' ? plainTerm('major-interval', 'Major') : plainTerm('minor-interval', 'Minor')} ${ordinalNote(n)}`);
    const other = OTHER[quality];
    const reason = `The top note is a ${semitone} ${quality === 'minor' ? 'lower' : 'higher'} than in a ${word(other)} ${ordinalNote(n)}, so it sounds ${quality === 'minor' ? 'darker' : 'brighter'}. This is a ${word(quality)} ${ordinalNote(n)}.`;
    return {
      type: 'by-ear',
      prompt: 'Is this interval major or minor?',
      payload: {
        clips: [clip([[note([low], 'minim'), note([high], 'minim')], [note([low, high], 'semibreve')]], bpm)],
        options: (['major', 'minor'] as const).map((q, i) => ({ id: i === 0 ? 'a' : 'b', face: face(q), ...(q === quality ? {} : { reason }) })),
        correct: quality === 'major' ? 'a' : 'b',
      },
    };
  }

  // perfect
  const bpm = params.bpm ?? 60;
  const tonic = rng.pick(tonics);
  const n: 4 | 5 | 8 = rng.pick(params.perfects ?? [4, 5, 8]);
  const low: Pitch = { ...tonic, octave: 4 };
  const high = pitch.transpose(low, { quality: 'perfect', number: n }, 'up');
  const wide = (k: number) => pitch.semitones({ quality: 'perfect', number: k });
  const label = (k: 4 | 5 | 8) => (k === 8 ? `${plainTerm('perfect-interval', 'Perfect')} 8th (${plainTerm('8th', 'octave')})` : `${plainTerm('perfect-interval', 'Perfect')} ${ordinalNote(k)}`);
  const hint = n === 8 ? 'An octave sounds like the same note, higher.' : n === 5 ? `A ${plainTerm('perfect-interval', 'perfect')} 5th sounds open and wide.` : `A ${plainTerm('perfect-interval', 'perfect')} 4th sounds open but closer.`;
  const order: (4 | 5 | 8)[] = [...(params.perfects ?? [4, 5, 8])].sort((a, b) => a - b);
  return {
    type: 'by-ear',
    prompt: 'Which interval is this?',
    payload: {
      clips: [clip([[note([low], 'minim'), note([high], 'minim')], [note([low, high], 'semibreve')]], bpm)],
      options: order.map((k, i) => ({
        id: 'abc'[i]!,
        face: text(label(k)),
        ...(k === n ? {} : { reason: `${label(k)} would be ${wide(k)} ${semitones} wide; these notes are ${wide(n)} ${semitones} apart. ${hint}` }),
      })),
      correct: 'abc'[order.indexOf(n)]!,
    },
  };
}

export const majorOrMinorByEar: QuestionGenerator<MajorOrMinorByEarParams> = {
  id: 'major-or-minor-by-ear',
  paramsSchema,
  generate: (params, rng, t) => generate(params, rng, t),
};
