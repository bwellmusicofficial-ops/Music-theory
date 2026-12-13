import { pitch } from '@/engine/pitch';
import type { Clef, Pitch, Rng, Terminology } from '@/engine/types';
import type { GeneratedQuestion, QuestionGenerator } from '@/lesson/contracts';
import type { PlaceNotesPayload } from '@/lesson/questions/place-notes';
import type { Face } from '@/lesson/questions/shared';
import { where } from '@/lesson/questions/notation/reason-helpers';
import { placeOptions, takeDistinct } from '../shared/options';
import { C_MAJOR_KEY } from '../shared/bars';
import { shortBar } from '../shared/place-notes';
import { LETTERS, nat, semibreveBar } from '../shared/pitch-utils';
import { term } from '../shared/terms';
import { paramsSchema, type SameNoteOtherClefParams } from './params';

type Range = 'two-ledger' | 'three-ledger';

/** Stave positions a range allows: two ledger lines, -4 to 12; three (Grade 3, ruling 19), -6 to 14. */
const LIMIT: Record<Range, number> = { 'two-ledger': 4, 'three-ledger': 6 };

const inRange = (p: Pitch, clef: Clef, range: Range = 'two-ledger'): boolean => {
  const pos = pitch.stavePosition(p, clef);
  return pos >= -LIMIT[range] && pos <= 8 + LIMIT[range];
};

const NATURALS: Pitch[] = [1, 2, 3, 4, 5, 6]
  .flatMap((octave) => LETTERS.map((l) => nat(l, octave)))
  .sort((a, b) => pitch.toMidi(a) - pitch.toMidi(b));

/** Natural notes both clefs can show within a range. Two ledger lines: A3 to E4. Three: F3 to G4. */
const sharedNotes = (range: Range): Pitch[] => NATURALS.filter((p) => inRange(p, 'treble', range) && inRange(p, 'bass', range));

/** Natural notes that sit within two ledger lines of both clefs (A3 to E4). */
export const SHARED_NOTES: Pitch[] = sharedNotes('two-ledger');

const name = (p: Pitch): string => pitch.displayPitchClass(p);

/**
 * docs/generators-grade-1.md 3.8. Rng calls: (1) only for `either`: pick the clef;
 * (2) pick the note; (3) the final shuffle.
 */
export function generate(params: SameNoteOtherClefParams, rng: Rng, t: Terminology): GeneratedQuestion {
  if (params.ask === 'higher') return generateHigher(params, rng, t);
  if (params.ask === 'write') return generateWrite(params, rng);
  const range: Range = params.range ?? 'two-ledger';
  const options = params.options ?? 3;
  const from: Clef = params.from === 'treble' || params.from === 'bass' ? params.from : rng.pick(['treble', 'bass'] as const);
  const to: Clef = from === 'treble' ? 'bass' : 'treble';
  const shown = rng.pick(range === 'two-ledger' ? SHARED_NOTES : sharedNotes(range));
  const posFrom = pitch.stavePosition(shown, from);
  const posTo = pitch.stavePosition(shown, to);
  const stave = term('stave', t);
  // where() links "stave" as the UK word; show the name for this terminology so the text reads right unswapped.
  const whereText = (pos: number): string => where(pos).replaceAll('[[stave|stave]]', stave);

  const samePlace = pitch.pitchAtStavePosition(posFrom, to);
  const octaveAway = [1, -1].map((d) => ({ ...shown, octave: shown.octave + d })).find((p) => inRange(p, to, range));
  const above = pitch.pitchAtStavePosition(posTo + 1, to);
  const below = pitch.pitchAtStavePosition(posTo - 1, to);
  const candidates: { p: Pitch; reason: string }[] = [
    {
      p: samePlace,
      reason: `That note is ${whereText(posFrom)} of the ${to} ${stave}, the same place as the shown note, but the clef changes its name. It is ${name(samePlace)}, not ${name(shown)}.`,
    },
    ...(octaveAway
      ? [
          {
            p: octaveAway,
            reason: `That is a ${name(shown)}, but in a different octave. The shown note is ${whereText(posFrom)} of the ${from} ${stave}; the same sound in ${to} clef is ${whereText(posTo)}.`,
          },
        ]
      : []),
    {
      p: above,
      reason: `That is ${name(above)}, a step higher than the shown note, ${name(shown)}. The same sound in ${to} clef is ${whereText(posTo)}.`,
    },
    {
      p: below,
      reason: `That is ${name(below)}, a step lower than the shown note, ${name(shown)}. The same sound in ${to} clef is ${whereText(posTo)}.`,
    },
  ].filter((c) => inRange(c.p, to, range));
  const wrong = takeDistinct(candidates, options - 1, (c) => pitch.formatPitch(c.p), [pitch.formatPitch(shown)]);

  const face = (p: Pitch): Face => ({ kind: 'passage', passage: semibreveBar([{ ...p }], to) });
  const placed = placeOptions<Face>(rng, face(shown), wrong.map((w) => ({ face: face(w.p), reason: w.reason })));
  return {
    type: 'multiple-choice',
    prompt: `This note is in ${from} clef. Which ${stave} shows the same note in ${to} clef?`,
    payload: { exhibit: { kind: 'passage', passage: semibreveBar([{ ...shown }], from) }, ...placed },
  };
}

const MIDDLE_C = nat('C', 4);
const middleC = '[[middle-c|middle C]]';

/** Where a stave position is, in words, naming the clef once: "below the bass stave", "in the second space of the bass stave". */
function locate(pos: number, clef: Clef, stave: string): string {
  const text = where(pos);
  return text.includes('[[stave|stave]]') ? text.replaceAll('[[stave|stave]]', `${clef} ${stave}`) : `${text} of the ${clef} ${stave}`;
}

/**
 * Why `low` (shown on `clef`) is the lower of two notes. Across middle C, say which side each is on;
 * on one side, compare the octave numbers (or the letters, within one octave).
 */
function higherReason(low: Pitch, clef: Clef, high: Pitch, stave: string): string {
  const side = (p: Pitch): 'below' | 'above' | 'middle' => {
    const d = pitch.toMidi(p) - pitch.toMidi(MIDDLE_C);
    return d < 0 ? 'below' : d > 0 ? 'above' : 'middle';
  };
  const here = locate(pitch.stavePosition(low, clef), clef, stave);
  const [sl, sh] = [side(low), side(high)];
  if (sl === 'middle') return `That note is ${middleC}, ${here}. The other note, ${name(high)}, is above middle C, so it sounds higher.`;
  if (sh === 'middle') return `That note is ${name(low)}, ${here}, below ${middleC}. The other note is middle C, so it sounds higher.`;
  if (sl !== sh) {
    return `That note is ${name(low)}, ${here}, below ${middleC}. The other note, ${name(high)}, is above middle C, so it sounds higher.`;
  }
  const [a, b] = [pitch.formatPitch(low), pitch.formatPitch(high)];
  const why =
    low.octave === high.octave
      ? `Both are in octave ${low.octave}, and ${name(high)} is higher than ${name(low)} there`
      : `it is in octave ${high.octave}, a higher octave than ${low.octave}`;
  return `That note is ${a}, ${here}, ${sl} ${middleC}. The other note is ${b}; ${why}, so it sounds higher.`;
}

/**
 * `ask: 'higher'` (docs/generators-grades-2-3.md 5.3). Rng calls: (1) pick the treble note;
 * (2) pick the bass note, never the same pitch; (3) the final shuffle. Options: the two notes as
 * one-note staves. (The spec's third option, the text "They are the same note", is not built:
 * multiple-choice forbids mixing text and passage faces.)
 */
function generateHigher(params: SameNoteOtherClefParams, rng: Rng, t: Terminology): GeneratedQuestion {
  const range: Range = params.range ?? 'two-ledger';
  const stave = term('stave', t);
  const inClef = (clef: Clef): Pitch[] => NATURALS.filter((p) => inRange(p, clef, range));

  const trebleNote = rng.pick(inClef('treble'));
  const bassNote = rng.pick(inClef('bass').filter((p) => pitch.toMidi(p) !== pitch.toMidi(trebleNote)));

  const entries = [
    { p: trebleNote, clef: 'treble' as Clef, other: bassNote },
    { p: bassNote, clef: 'bass' as Clef, other: trebleNote },
  ];
  const higher = pitch.toMidi(trebleNote) > pitch.toMidi(bassNote) ? entries[0]! : entries[1]!;
  const lower = higher === entries[0] ? entries[1]! : entries[0]!;
  const face = (e: (typeof entries)[number]): Face => ({ kind: 'passage', passage: semibreveBar([{ ...e.p }], e.clef) });
  const wrongs: { face: Face; reason: string }[] = [
    { face: face(lower), reason: higherReason(lower.p, lower.clef, higher.p, stave) },
  ];
  const placed = placeOptions<Face>(rng, face(higher), wrongs);
  return { type: 'multiple-choice', prompt: 'Which of these notes sounds higher?', payload: placed };
}

/**
 * `ask: 'write'` (docs/generators-grades-2-3.md 5.3, place-notes). Rng calls: (1) only for `from: 'either'`: the clef;
 * (2) one pick of the range's notes per note (neighbours may repeat). One bar in `from` (the source); the same notes in
 * the other clef are the model answer, every one a blank. Naturals only, so the sign tools are off; the stave speaks
 * positions, because reading the stave is the skill.
 */
function generateWrite(params: SameNoteOtherClefParams, rng: Rng): GeneratedQuestion {
  const range: Range = params.range ?? 'two-ledger';
  const count = params.notes ?? 1;
  const from: Clef = params.from === 'treble' || params.from === 'bass' ? params.from : rng.pick(['treble', 'bass'] as const);
  const to: Clef = from === 'treble' ? 'bass' : 'treble';
  const pool = range === 'two-ledger' ? SHARED_NOTES : sharedNotes(range);
  const notes = Array.from({ length: count }, () => ({ ...rng.pick(pool) }));
  const payload: PlaceNotesPayload = {
    passage: shortBar(notes, to, C_MAJOR_KEY),
    blanks: notes.map((_, k) => ({ bar: 0, event: k, role: count === 1 ? 'the note' : `note ${k + 1}` })),
    source: { passage: shortBar(notes, from, C_MAJOR_KEY) },
    accidentals: false,
    speech: 'positions',
  };
  return { type: 'place-notes', prompt: `Write ${count === 1 ? 'this note' : 'these notes'} at the same pitch in the ${to} clef.`, payload };
}

export const sameNoteOtherClef: QuestionGenerator<SameNoteOtherClefParams> = {
  id: 'same-note-other-clef',
  paramsSchema,
  generate: (params, rng, t) => generate(params, rng, t),
};
