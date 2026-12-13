import { pitch } from '@/engine/pitch';
import type { Bar, Clef, Key, Passage, Pitch, Rng, Terminology } from '@/engine/types';
import type { GeneratedQuestion, QuestionGenerator } from '@/lesson/contracts';
import type { PlaceNotesPayload } from '@/lesson/questions/place-notes';
import type { Face } from '@/lesson/questions/shared';
import { T44, buildBars, dur } from '../shared/bars';
import { placeOptions, takeDistinct } from '../shared/options';
import { needsAccidentals } from '../shared/place-notes';
import { scaleStepPitch, scaleType, toKey } from '../shared/pitch-utils';
import { term } from '../shared/terms';
import { noteCount, withPitches } from '../shared/tune';
import { paramsSchema, type OctaveTransposeParams } from './params';

const ATTEMPTS = 50;
/** A place-notes question holds at most 12 blanks. */
const MAX_BLANKS = 12;
/** The melody and its answer both stay within two ledger lines; wrong options may reach three. */
const MELODY_LOW = -4;
const MELODY_HIGH = 12;
const FAR_LOW = -6;
const FAR_HIGH = 14;
const OCTAVE = { quality: 'perfect', number: 8 } as const;

type Direction = 'up' | 'down';

const name = (p: Pitch): string => pitch.displayPitchClass(p);
const posIn = (p: Pitch, clef: Clef): number => pitch.stavePosition(p, clef);
const inWindow = (p: Pitch, clef: Clef, lo: number, hi: number): boolean => {
  const pos = posIn(p, clef);
  return pos >= lo && pos <= hi;
};
const octaveMove = (p: Pitch, direction: Direction, times = 1): Pitch => {
  let out = p;
  for (let i = 0; i < times; i += 1) out = pitch.transpose(out, OCTAVE, direction);
  return out;
};

/**
 * The stave positions the melody may use in its own clef so that the answer also stays within
 * -4 to 12. Treble to bass is an octave lower, which is 5 positions further up the bass stave
 * (C4 at -2 becomes C3 at 3): source -4 to 7. Bass to treble: source 1 to 12. In the same clef an
 * octave is 7 positions: treble down, source 3 to 12; bass up, source -4 to 5.
 */
function sourceWindow(from: Clef, sameClef: boolean): [number, number] {
  if (sameClef) return from === 'treble' ? [MELODY_LOW + 7, MELODY_HIGH] : [MELODY_LOW, MELODY_HIGH - 7];
  return from === 'treble' ? [MELODY_LOW, MELODY_HIGH - 5] : [MELODY_LOW + 5, MELODY_HIGH];
}

/** Every scale note of the key (major, or harmonic minor for a minor key) from octave 1 to 7, lowest first. */
function scaleNotes(key: Key): Pitch[] {
  const type = scaleType(key, 'harmonic');
  const out: Pitch[] = [];
  for (let step = -14; step <= 28; step += 1) out.push(scaleStepPitch(key, type, 3, step));
  return out.sort((a, b) => posIn(a, 'treble') - posIn(b, 'treble') || pitch.toMidi(a) - pitch.toMidi(b));
}

const keyOf = (pitches: Pitch[]): string => pitches.map(pitch.formatPitch).join(' ');

/**
 * docs/generators-grades-2-3.md 5.5, `answer: 'choose'`. Rng calls: (1) only for `from: 'either'`,
 * the clef; (2) the key; (3) the rhythm (`buildBars`, retried); (4) the tune: the start, 0, 2 or 4
 * steps above the tonic, then one pick of -1 or 1 per further note (a step that would leave the
 * window goes the other way); (5) the index of the note the third wrong option moves; (6) its
 * direction, -1 or 1; (7) the final shuffle.
 *
 * Wrong options, in this order, the first `options - 1` that are valid and distinct: the same pitches
 * (no octave change); the same stave positions in the target clef; the answer with note (5)
 * moved one scale step; the melody two octaves away; and, last, the same note moved the other way
 * (not in the spec: it only fills the list when the others are out of range).
 *
 * `answer: 'write'` (place-notes) makes calls (1) to (4) only: the melody is the source, its octave-away
 * version the model answer, every note a blank. A rhythm of more than 12 notes is drawn again (more rhythm picks).
 */
export function generate(params: OctaveTransposeParams, rng: Rng, t: Terminology): GeneratedQuestion {
  const sameClef = params.sameClef ?? false;
  const from: Clef = params.from === 'bass' ? 'bass' : params.from === 'either' ? rng.pick(['treble', 'bass'] as const) : 'treble';
  const to: Clef = sameClef ? from : from === 'treble' ? 'bass' : 'treble';
  const direction: Direction = sameClef ? (from === 'treble' ? 'down' : 'up') : from === 'treble' ? 'down' : 'up';
  const key = toKey(rng.pick(params.keys ?? ['C']));
  const values = params.values ?? [dur('crotchet'), dur('minim')];
  const barCount = params.bars ?? 2;
  const options = params.options ?? 3;
  const write = params.answer === 'write';

  let bars: Bar[] | null = null;
  for (let attempt = 0; attempt < ATTEMPTS && bars === null; attempt += 1) {
    bars = buildBars(rng, T44, values, barCount);
    if (write && bars && noteCount(bars) > MAX_BLANKS) bars = null;
  }
  if (!bars) throw new Error('octave-transpose: could not build a rhythm');

  // The tune: scale notes whose stave position lies inside the source window.
  const [wLo, wHi] = sourceWindow(from, sameClef);
  const inside = scaleNotes(key).filter((p) => inWindow(p, from, wLo, wHi));
  // The tonic near the bottom of the window, so that the start (up to 4 steps above it) still fits.
  const tonics = inside.flatMap((p, index) => (p.letter === key.tonic.letter && p.accidental === key.tonic.accidental ? [index] : []));
  const tonicIndex = tonics.find((k) => posIn(inside[k]!, from) >= wLo + 1 && posIn(inside[k]!, from) <= wLo + 7) ?? tonics[0]!;
  let at = Math.min(tonicIndex + rng.pick([0, 2, 4]), inside.length - 1);
  const count = noteCount(bars);
  const melody: Pitch[] = [{ ...inside[at]! }];
  for (let i = 1; i < count; i += 1) {
    let step = rng.pick([-1, 1]);
    if (at + step < 0 || at + step >= inside.length) step = -step;
    at += step;
    melody.push({ ...inside[at]! });
  }

  const answer = melody.map((p) => octaveMove(p, direction));
  if (write) return writeQuestion(melody, answer, bars, { key, from, to, direction });
  const i = rng.pick(Array.from({ length: count }, (_, k) => k));
  const sign = rng.pick([-1, 1]);

  const stave = term('stave', t);
  const word = direction === 'down' ? 'lower' : 'higher';
  const passage = (pitches: Pitch[], clef: Clef): Passage => ({ clef, key, time: { ...T44 }, bars: withPitches(bars!, pitches) });
  const face = (pitches: Pitch[]): Face => ({ kind: 'passage', passage: passage(pitches, to) });
  const within = (pitches: Pitch[]): boolean => pitches.every((p) => inWindow(p, to, FAR_LOW, FAR_HIGH));

  // Moving one note one scale step, keeping the key's own spelling (a raised 7th included).
  const scale = scaleNotes(key);
  const neighbour = (p: Pitch, step: number): Pitch => {
    const index = scale.findIndex((s) => pitch.toMidi(s) === pitch.toMidi(p) && s.letter === p.letter);
    return scale[index + step]!;
  };
  const moved = (step: number): Pitch[] => answer.map((p, k) => (k === i ? neighbour(p, step) : p));
  const usable = (step: number): number =>
    [step, -step].find((s) => inWindow(neighbour(answer[i]!, s), to, FAR_LOW, FAR_HIGH)) ?? step;
  const first = usable(sign);

  const sameLetterNames = (wrongPitches: Pitch[], k: number) => name(wrongPitches[k]!);
  const candidates: { pitches: Pitch[]; reason: string }[] = [];
  const unchanged = melody.map((p) => ({ ...p }));
  if (!sameClef && within(unchanged)) {
    candidates.push({ pitches: unchanged, reason: `That is the same pitch in the ${to} clef, not an octave ${word}.` });
  }
  if (sameClef) {
    candidates.push({ pitches: unchanged, reason: `That is the melody as it was, not an octave ${word}.` });
  }
  if (!sameClef) {
    const sameSpots = melody.map((p) => {
      const spot = pitch.pitchAtStavePosition(posIn(p, from), to);
      // keep the key's own sign on that letter, as the melody does
      return scale.find((s) => s.letter === spot.letter && s.octave === spot.octave) ?? spot;
    });
    candidates.push({
      pitches: sameSpots,
      reason: `Those notes sit where the given notes sit, but the ${to} clef gives them new names: the first note is ${sameLetterNames(sameSpots, 0)}, not ${name(melody[0]!)}.`,
    });
  }
  const third = moved(first);
  candidates.push({
    pitches: third,
    reason: `Note ${i + 1} is ${name(third[i]!)}, not ${name(answer[i]!)}: every note must move by exactly an octave.`,
  });
  const twoAway = melody.map((p) => octaveMove(p, direction, 2));
  if (within(twoAway)) {
    candidates.push({ pitches: twoAway, reason: `Those notes are two octaves ${word}. Move each note by one octave.` });
  }
  const fifth = moved(-first);
  candidates.push({
    pitches: fifth,
    reason: `Note ${i + 1} is ${name(fifth[i]!)}, not ${name(answer[i]!)}: every note must move by exactly an octave.`,
  });

  const wrong = takeDistinct(candidates.filter((c) => within(c.pitches)), options - 1, (c) => keyOf(c.pitches), [keyOf(answer)]);
  const placed = placeOptions<Face>(rng, face(answer), wrong.map((w) => ({ face: face(w.pitches), reason: w.reason })));
  return {
    type: 'multiple-choice',
    prompt: `Which ${stave} shows this melody an octave ${word} in the ${to} clef?`,
    payload: { exhibit: { kind: 'passage', passage: passage(melody, from) }, ...placed },
  };
}

/** `answer: 'write'`: every note of the answer is a blank, in order, across the bars. */
function writeQuestion(
  melody: Pitch[],
  answer: Pitch[],
  bars: Bar[],
  at: { key: Key; from: Clef; to: Clef; direction: Direction },
): GeneratedQuestion {
  const { key, from, to, direction } = at;
  const blanks: PlaceNotesPayload['blanks'] = [];
  bars.forEach((bar, b) => bar.events.forEach((event, e) => event.kind === 'note' && blanks.push({ bar: b, event: e, role: `note ${blanks.length + 1}` })));
  const passage = (pitches: Pitch[], clef: Clef): Passage => ({ clef, key, time: { ...T44 }, bars: withPitches(bars, pitches) });
  const payload: PlaceNotesPayload = {
    passage: passage(answer, to),
    blanks,
    source: { passage: passage(melody, from) },
    accidentals: needsAccidentals(key),
    speech: 'positions',
  };
  return {
    type: 'place-notes',
    prompt: `[[transpose|Transpose]] this melody an octave ${direction === 'down' ? 'lower' : 'higher'}, writing it in the ${to} clef.`,
    payload,
  };
}

export const octaveTranspose: QuestionGenerator<OctaveTransposeParams> = {
  id: 'octave-transpose',
  paramsSchema,
  generate: (params, rng, t) => generate(params, rng, t),
};
