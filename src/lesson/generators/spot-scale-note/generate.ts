import { pitch } from '@/engine/pitch';
import type { Accidental, Key, Pitch, Rng, ScoreEvent, Terminology } from '@/engine/types';
import type { GeneratedQuestion, QuestionGenerator } from '@/lesson/contracts';
import { C_MAJOR_KEY, T44, dur } from '../shared/bars';
import { GRADE_1_TONICS, type MinorForm } from '../shared/params';
import { linkedKeyLabel, nameWithNatural, scaleType, signAccidental, tonicOctave, toKey } from '../shared/pitch-utils';
import { paramsSchema, type ScaleFault, type SpotScaleNoteParams } from './params';

const crotchet = (p: Pitch): ScoreEvent => ({ kind: 'note', pitches: [p], duration: dur('crotchet') });

interface Wrong {
  index: number;
  note: Pitch;
  explanation: string;
}

/**
 * docs/generators-grade-1.md 3.15 and docs/generators-grades-2-3.md 2.2. Rng calls: (1) pick the
 * key spec; (2) only for a minor key: pick the form; (3) only for direction `either`: pick up or
 * down; then for each wrong note: (4) pick the fault from those allowed; (5) pick the note;
 * (6) only for wrong-letter: pick -1 or 1.
 */
export function generate(params: SpotScaleNoteParams, rng: Rng, t: Terminology): GeneratedQuestion {
  void t;
  const clef = params.clef ?? 'treble';
  const signature = params.signature ?? 'key';
  const spec = rng.pick(params.keys ?? GRADE_1_TONICS);
  const key: Key = toKey(spec);
  // Letters keep today's octave so old questions do not move; key objects use the octave that suits the clef.
  const octave = typeof spec === 'string' ? (clef === 'treble' ? 4 : 3) : tonicOctave(key, clef);
  const form: MinorForm = key.mode === 'minor' ? rng.pick(params.forms ?? ['harmonic']) : 'harmonic';
  const direction = params.direction ?? 'up';
  const dir = direction === 'either' ? rng.pick(['up', 'down'] as const) : direction;
  const label = linkedKeyLabel(key, key.mode === 'minor' ? form : undefined);
  const scale = pitch.scale(key.tonic, scaleType(key, form), octave, dir === 'down' ? 'descending' : 'ascending');
  const raisedUp = key.mode === 'minor' ? pitch.scale(key.tonic, 'melodic-minor', octave, 'ascending') : scale;
  const wrongCount = params.wrongNotes ?? 1;
  const going = dir === 'down' ? 'down' : 'up';

  /** The note's number: its degree counted from the tonic, so going down the first note is note 8. */
  const degreeOf = (index: number) => (dir === 'down' ? 8 - index : index + 1);
  const sigOf = (p: Pitch): Accidental => (signature === 'key' ? signAccidental(key, p.letter) : 0);
  // A raised note is one whose sign is not the key signature's: the 6th and 7th of a minor scale.
  const isRaised = (p: Pitch) => key.mode === 'minor' && p.accidental !== signAccidental(key, p.letter);

  const signedFor = (taken: number[]): number[] =>
    scale
      .map((p, i) => ({ p, i }))
      .filter(({ p, i }) => i !== 0 && i !== 7 && !taken.includes(i) && (signature === 'key' ? p.accidental !== 0 || signAccidental(key, p.letter) !== 0 : p.accidental !== 0))
      .map(({ i }) => i);

  const extraFor = (taken: number[]): number[] => {
    if (key.mode !== 'minor') return [];
    return [6, 7]
      .map((d) => (dir === 'down' ? 8 - d : d - 1))
      .filter((i) => !taken.includes(i) && !sameSpelling(scale[i]!, raisedUp[dir === 'down' ? 7 - i : i]!))
      .sort((a, b) => a - b);
  };

  const positionsOf = (fault: ScaleFault, taken: number[]): number[] =>
    fault === 'wrong-letter' ? [1, 2, 3, 4, 5, 6].filter((i) => !taken.includes(i)) : fault === 'missing-sign' ? signedFor(taken) : extraFor(taken);

  const makeWrong = (taken: number[]): Wrong => {
    const asked = params.faults ?? ['wrong-letter', 'missing-sign'];
    const allowed = asked.filter((f) => positionsOf(f, taken).length > 0);
    const fault: ScaleFault = rng.pick(allowed.length > 0 ? allowed : ['wrong-letter' as const]);
    // The first sentence counts from the tonic you start on, which going down is the top note.
    const lead = (d: number) => `${dir === 'down' ? 'Going down, note' : 'Note'} ${d} of ${label} should be`;

    if (fault === 'missing-sign') {
      const index = rng.pick(signedFor(taken));
      const correct = scale[index]!;
      const sig = sigOf(correct);
      const wrong: Pitch = { ...correct, accidental: signature === 'key' && correct.accidental !== sig ? sig : 0 };
      const d = degreeOf(index);
      let explanation = `${lead(d)} ${pitch.displayPitchClass(correct)}. This note is ${nameWithNatural(wrong)}.`;
      if (isRaised(correct)) {
        explanation += form === 'melodic' ? ' The melodic minor raises the 6th and 7th notes going up.' : ' The harmonic minor raises the 7th note.';
      } else if (signature === 'key') {
        explanation += ` The key signature makes every ${correct.letter} ${correct.accidental === 1 ? 'sharp' : 'flat'}.`;
      } else {
        explanation += ` ${pitch.keyName(key)} needs a ${correct.accidental === 1 ? 'sharp' : 'flat'} on every ${correct.letter}.`;
      }
      return { index, note: wrong, explanation };
    }

    if (fault === 'extra-sign') {
      const index = rng.pick(extraFor(taken));
      const correct = scale[index]!;
      const wrong = raisedUp[dir === 'down' ? 7 - index : index]!;
      const why =
        form === 'natural'
          ? ' The natural minor uses only the notes of the key signature.'
          : form === 'melodic'
            ? ' Going down, the melodic minor uses the notes of the key signature.'
            : ' The harmonic minor raises only the 7th note.';
      return { index, note: wrong, explanation: `${lead(degreeOf(index))} ${pitch.displayPitchClass(correct)}. This note is ${pitch.displayPitchClass(wrong)}.${why}` };
    }

    const index = rng.pick(positionsOf('wrong-letter', taken));
    const step = rng.pick([-1, 1] as const);
    const correct = scale[index]!;
    const moved = pitch.pitchAtStavePosition(pitch.stavePosition(correct, clef) + step, clef);
    const wrong: Pitch = { ...moved, accidental: sigOf(moved) };
    return { index, note: wrong, explanation: `${lead(degreeOf(index))} ${pitch.displayPitchClass(correct)}. This note is ${pitch.displayPitchClass(wrong)}.` };
  };

  const wrongs: Wrong[] = [];
  for (let i = 0; i < wrongCount; i += 1) wrongs.push(makeWrong(wrongs.map((w) => w.index)));

  const notes = scale.map((p, i) => wrongs.find((w) => w.index === i)?.note ?? p);
  const passage = {
    clef,
    key: signature === 'key' ? key : C_MAJOR_KEY,
    time: { ...T44 },
    bars: [{ events: notes.slice(0, 4).map(crotchet) }, { events: notes.slice(4).map(crotchet) }],
  };
  const where = (index: number) => ({ bar: Math.floor(index / 4), event: index % 4 });

  if (wrongCount === 2) {
    return {
      type: 'find-in-passage',
      prompt: `This should be the scale of ${label}, going ${going}. Tap the two wrong notes.`,
      payload: {
        passage,
        select: 'event',
        targets: wrongs.map((w) => w.index).sort((a, b) => a - b).map(where),
        feature: 'wrong notes',
      },
    };
  }
  return {
    type: 'spot-mistake',
    prompt: `This should be the scale of ${label}, going ${going}. Tap the one wrong note.`,
    payload: { passage, select: 'event', mistake: where(wrongs[0]!.index), explanation: wrongs[0]!.explanation },
  };
}

const sameSpelling = (a: Pitch, b: Pitch): boolean => a.letter === b.letter && a.accidental === b.accidental;

export const spotScaleNote: QuestionGenerator<SpotScaleNoteParams> = {
  id: 'spot-scale-note',
  paramsSchema,
  generate: (params, rng, t) => generate(params, rng, t),
};
