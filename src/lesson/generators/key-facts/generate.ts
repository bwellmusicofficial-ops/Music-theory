import { pitch } from '@/engine/pitch';
import { TheoryError } from '@/engine/api';
import type { Key, Pitch, PitchClass, Rng, Terminology, TriadQuality } from '@/engine/types';
import type { GeneratedQuestion, QuestionGenerator } from '@/lesson/contracts';
import type { Face } from '@/lesson/questions/shared';
import { C_MAJOR_KEY } from '../shared/bars';
import { placeOptions, takeDistinct } from '../shared/options';
import { GRADE_1_TONICS, type MinorForm } from '../shared/params';
import {
  MELODY_CONTOURS,
  contourPitches,
  degreeIn,
  describeSignature,
  formLink,
  joinNames,
  linkedKeyLabel,
  melodyPassage,
  nameWithNatural,
  scaleStepPitch,
  scaleType,
  semibreveBar,
  signAccidental,
  signatureNames,
  silentBar,
  toKey,
} from '../shared/pitch-utils';
import { ordinal, plainTerm } from '../shared/terms';
import { ALL_TRIAD_FAULTS, paramsSchema, sameModeOptions, type KeyFactsParams, type TriadFault } from './params';

const text = (s: string): Face => ({ kind: 'text', text: s });
const name = (pc: PitchClass): string => pitch.displayPitchClass(pc);
const keyList = (key: Key, form?: MinorForm): string => linkedKeyLabel(key, form);

const FORMS: MinorForm[] = ['natural', 'harmonic', 'melodic'];
const sameName = (a: PitchClass, b: PitchClass): boolean => a.letter === b.letter && a.accidental === b.accidental;

/** Note k (1 to 8; 8 is the tonic again) of the key in the form (a major key has one form). */
const noteAt = (key: Key, form: MinorForm, k: number): PitchClass => degreeIn(key, form, k);

/**
 * How note k of a minor key is written when no form is named: "G or G♯" for the 6th and 7th
 * (natural, then raised), the one note otherwise.
 */
function bothForms(key: Key, k: number): string {
  const natural = noteAt(key, 'natural', k);
  if (key.mode === 'major' || (k !== 6 && k !== 7)) return name(noteAt(key, 'harmonic', k));
  const raised = noteAt(key, k === 7 ? 'harmonic' : 'melodic', k);
  return sameName(natural, raised) ? name(natural) : `${name(natural)} or ${name(raised)}`;
}

/** The allKeys() names: a wrong option must be a real key. */
const REAL_KEYS = new Set(pitch.allKeys().map((k) => pitch.keyName(k)));
const isRealKey = (k: Key): boolean => REAL_KEYS.has(pitch.keyName(k));

function safeKey(make: () => Key): Key | null {
  try {
    return make();
  } catch {
    return null;
  }
}

const tonicTriad = (key: Key, bassOctave: number): Pitch[] =>
  pitch.triadPitches({ root: key.tonic, quality: key.mode as TriadQuality, inversion: 0 }, bassOctave);

const triadTerm = (key: Key): string => (key.mode === 'minor' ? plainTerm('minor-triad', 'minor triad') : plainTerm('major-triad', 'major triad'));

/** The wrong options of `relative`, in the order of docs/generators-grades-2-3.md 2.1.2. */
function relativeWrongs(key: Key): { key: Key; parallel: boolean }[] {
  const right = pitch.relativeKey(key);
  const answerMode = right.mode;
  const signature = pitch.keySignature(key);
  const tonic4: Pitch = { ...key.tonic, octave: 4 };
  const wrongWay = safeKey(() => {
    const moved = pitch.transpose(tonic4, { quality: 'minor', number: 3 }, key.mode === 'major' ? 'up' : 'down');
    return { tonic: { letter: moved.letter, accidental: moved.accidental }, mode: answerMode };
  });
  const candidates: { key: Key | null; parallel: boolean }[] = [
    { key: { tonic: key.tonic, mode: answerMode }, parallel: true },
    { key: wrongWay, parallel: false },
    { key: safeKey(() => pitch.keyFromSignature(signature + 1, answerMode)), parallel: false },
    { key: safeKey(() => pitch.keyFromSignature(signature - 1, answerMode)), parallel: false },
  ];
  const seen = new Set([pitch.keyName(right)]);
  const out: { key: Key; parallel: boolean }[] = [];
  for (const c of candidates) {
    if (!c.key || !isRealKey(c.key)) continue;
    const n = pitch.keyName(c.key);
    if (seen.has(n)) continue;
    seen.add(n);
    out.push({ key: c.key, parallel: c.parallel });
  }
  return out;
}

/**
 * docs/generators-grade-1.md 3.14 and docs/generators-grades-2-3.md 2.1. Rng calls: (1) pick the
 * key spec; then name-key, accidentals, from-triad: (2) shuffle(other keys), (3) final shuffle;
 * degree-note, note-degree: (2) pick the degree n, (3) only for a minor key: pick the form,
 * (4) final shuffle; relative: (2) final shuffle; melody-key: (2) pick the contour, (3) final
 * shuffle; is-tonic-triad: (2) pick yes or no, (3) only when no: pick the fault (no final shuffle).
 */
export function generate(params: KeyFactsParams, rng: Rng, t: Terminology): GeneratedQuestion {
  void t;
  const keys = params.keys ?? GRADE_1_TONICS;
  const clef = params.clef ?? 'treble';
  const forms = params.forms ?? ['harmonic'];
  const key = toKey(rng.pick(keys));
  const keyName = pitch.keyName(key);
  const minor = key.mode === 'minor';
  const bassOctave = clef === 'treble' ? 4 : 3;

  if (params.ask === 'degree-note' || params.ask === 'note-degree') {
    const options = params.options ?? 3;
    const n = rng.pick([2, 3, 4, 5, 6, 7]);
    const form: MinorForm = minor ? rng.pick(forms) : 'harmonic';
    const label = keyList(key, form);

    if (params.ask === 'degree-note') {
      const right = noteAt(key, form, n);
      const fromDegree = (k: number) => ({
        pc: noteAt(key, form, k),
        reason: `${name(noteAt(key, form, k))} is note ${k} of ${label}, not note ${n}.`,
      });
      // Owner ruling 10: the same degree in another form is wrong when the form is named.
      const otherForms =
        minor && (n === 6 || n === 7)
          ? FORMS.filter((f) => f !== form).map((f) => ({
              pc: noteAt(key, f, n),
              reason: `${name(noteAt(key, f, n))} is note ${n} of ${name(key.tonic)} ${formLink(f)}. ${name(key.tonic)} ${formLink(form)} has ${name(right)} as note ${n}.`,
            }))
          : [];
      const signFromKey = right.accidental !== 0 && signAccidental(key, right.letter) === right.accidental;
      const noSign = signFromKey
        ? [{ pc: { letter: right.letter, accidental: 0 as const }, reason: `${right.letter} is not in ${keyName}: the key signature makes it ${name(right)}.` }]
        : [];
      const around = [n - 1, n + 1, n - 2, n + 2, n - 3, n + 3].filter((k) => k >= 1 && k <= 7);
      const candidates = [...otherForms, fromDegree(around[0]!), fromDegree(around[1]!), ...noSign, ...around.slice(2).map(fromDegree)];
      const wrong = takeDistinct(candidates, options - 1, (c) => name(c.pc), [name(right)]);
      const placed = placeOptions<Face>(
        rng,
        text(name(right)),
        wrong.map((w) => ({ face: text(name(w.pc)), reason: w.reason })),
      );
      const going = minor && form === 'melodic' ? ' going up' : '';
      return { type: 'multiple-choice', payload: placed, prompt: `In ${label}${going}, which note is note ${n} of the scale?` };
    }

    const candidates = [n - 1, n + 1, n + 2, n - 2].filter((k) => k >= 1 && k <= 8);
    const wrong = takeDistinct(candidates, options - 1, String, [String(n)]);
    const right = noteAt(key, form, n);
    const placed = placeOptions<Face>(
      rng,
      text(ordinal(n)),
      wrong.map((m) => ({
        face: text(ordinal(m)),
        reason: `${name(right)} is note ${n} of ${keyName}. Note ${m} is ${minor ? bothForms(key, m) : name(noteAt(key, form, m))}.`,
      })),
    );
    return { type: 'multiple-choice', payload: placed, prompt: `In ${keyName}, which number is the note ${name(right)}?` };
  }

  if (params.ask === 'relative') {
    const options = params.options ?? 3;
    const right = pitch.relativeKey(key);
    const rightName = pitch.keyName(right);
    const link = minor ? plainTerm('relative-major', 'relative major') : plainTerm('relative-minor', 'relative minor');
    const wrongs = relativeWrongs(key).slice(0, options - 1);
    if (wrongs.length < options - 1) throw new TheoryError(`key-facts relative: ${keyName} has too few wrong options for ${options} options`);
    const placed = placeOptions<Face>(
      rng,
      text(rightName),
      wrongs.map((w) => {
        const o = pitch.keyName(w.key);
        return {
          face: text(o),
          reason: w.parallel
            ? `${o} starts on the same note but has ${describeSignature(w.key)}. The ${minor ? 'relative major' : 'relative minor'} shares the key signature of ${keyName}: it is ${rightName}.`
            : `${o} has ${describeSignature(w.key)}, but ${keyName} has ${describeSignature(key)}. Its ${minor ? 'relative major' : 'relative minor'} shares that key signature: ${rightName}.`,
        };
      }),
    );
    return { type: 'multiple-choice', payload: placed, prompt: `What is the ${link} of ${keyName}?` };
  }

  if (params.ask === 'melody-key') {
    const options = params.options ?? 2;
    const contour = rng.pick(MELODY_CONTOURS);
    const melody = melodyPassage(contourPitches(key, contour, clef), clef, key);
    const relative = pitch.relativeKey(key);
    const parallel: Key = { tonic: key.tonic, mode: minor ? 'major' : 'minor' };
    const next = safeKey(() => pitch.keyFromSignature(pitch.keySignature(key) + 1, key.mode));
    const wrongs = [relative, parallel, next]
      .filter((k): k is Key => k !== null && isRealKey(k))
      .filter((k, i, all) => all.findIndex((x) => pitch.keyName(x) === pitch.keyName(k)) === i && pitch.keyName(k) !== keyName)
      .slice(0, options - 1);
    if (wrongs.length < options - 1) throw new TheoryError(`key-facts melody-key: ${keyName} has too few wrong options for ${options} options`);
    const tonic = name(key.tonic);
    const placed = placeOptions<Face>(
      rng,
      text(keyName),
      wrongs.map((k) => {
        const o = pitch.keyName(k);
        let reason: string;
        if (pitch.keyName(k) === pitch.keyName(relative)) {
          reason = minor
            ? `The ${nameWithNatural(pitch.degree(key, 7))} is the raised 7th note of ${keyName}, and the melody ends on ${tonic}. Both point to ${keyName}, not ${o}.`
            : `The melody ends on ${tonic} and has no ${nameWithNatural(pitch.degree(k, 7))}, the raised 7th of ${o}. It is in ${keyName}.`;
        } else {
          reason = `${o} has ${describeSignature(k)}, but this ${plainTerm('key-signature', 'key signature')} has ${describeSignature(key)}.`;
        }
        return { face: text(o), reason };
      }),
    );
    return { type: 'multiple-choice', prompt: 'Which key is this melody in?', payload: { exhibit: { kind: 'passage', passage: melody }, ...placed } };
  }

  if (params.ask === 'is-tonic-triad') {
    const triadWord = plainTerm('triad');
    const right = tonicTriad(key, bassOctave);
    const rightNames = joinNames(right.map(name));
    const isTonic = rng.pick([true, false]);
    let shown = right;
    let reasonYes = '';
    if (!isTonic) {
      const fault: TriadFault = rng.pick(params.triadFaults ?? ALL_TRIAD_FAULTS);
      const other: Key = fault === 'relative' ? pitch.relativeKey(key) : { tonic: key.tonic, mode: minor ? 'major' : 'minor' };
      if (fault === 'mode' || fault === 'relative') {
        shown = tonicTriad(other, bassOctave);
        reasonYes = `The tonic ${triadTerm(key)} of ${keyName} is ${rightNames}. These notes are ${joinNames(shown.map(name))}, the tonic ${triadTerm(other)} of ${pitch.keyName(other)}.`;
      } else if (fault === 'dominant') {
        const dominant = pitch.triadOnDegree(key, 5);
        shown = pitch.triadPitches({ root: dominant.root, quality: dominant.quality, inversion: 0 }, bassOctave);
        reasonYes = `The tonic ${triadTerm(key)} of ${keyName} is ${rightNames}. These notes are ${joinNames(shown.map(name))}, built on note 5 of ${keyName}, not note 1.`;
      } else {
        const sixth = scaleStepPitch(key, scaleType(key, 'harmonic'), bassOctave, 5);
        shown = [right[0]!, right[1]!, sixth];
        reasonYes = `The tonic ${triadTerm(key)} of ${keyName} is ${rightNames}. This chord has ${name(sixth)} instead of ${name(right[2]!)}.`;
      }
    }
    const reasonNo = `These notes, ${rightNames}, are notes 1, 3 and 5 of ${keyName}, so this is its tonic ${triadTerm(key)}.`;
    return {
      type: 'multiple-choice',
      prompt: `Is this the tonic ${triadWord} of ${keyName}?`,
      payload: {
        exhibit: { kind: 'passage', passage: semibreveBar(shown, clef, C_MAJOR_KEY) },
        options: isTonic
          ? [{ id: 'a', face: text('Yes') }, { id: 'b', face: text('No'), reason: reasonNo }]
          : [{ id: 'a', face: text('Yes'), reason: reasonYes }, { id: 'b', face: text('No') }],
        correct: isTonic ? 'a' : 'b',
      },
    };
  }

  const options = params.ask === 'from-triad' ? (params.options ?? Math.min(4, keys.length)) : sameModeOptions(keys, params.options);
  // name-key and accidentals offer keys of the drawn key's mode, so a key and its relative never appear together.
  const sameMode = params.ask !== 'from-triad';
  const pool = keys.map(toKey).filter((k) => pitch.keyName(k) !== keyName && (!sameMode || k.mode === key.mode));
  const others = rng.shuffle(pool).slice(0, options - 1);
  const triadNotes = (k: Key): string => joinNames(tonicTriad(k, 4).map(name));

  if (params.ask === 'name-key') {
    const placed = placeOptions<Face>(
      rng,
      text(keyName),
      others.map((k) => ({
        face: text(pitch.keyName(k)),
        reason: `${pitch.keyName(k)} has ${describeSignature(k)}. This signature has ${describeSignature(key)}, so the key is ${keyName}.`,
      })),
    );
    const hasMinor = keys.some((k) => toKey(k).mode === 'minor');
    return {
      type: 'multiple-choice',
      // C major and A minor draw an empty signature, which reads as broken, so the prompt says what it shows.
      prompt: `Which ${hasMinor ? `${key.mode} ` : ''}key has this ${plainTerm('key-signature', 'key signature')}?${pitch.keySignature(key) === 0 ? ' It has no sharps or flats.' : ''}`,
      payload: { exhibit: { kind: 'passage', passage: silentBar(clef, key) }, ...placed },
    };
  }

  if (params.ask === 'accidentals') {
    const placed = placeOptions<Face>(
      rng,
      text(signatureNames(key)),
      others.map((k) => ({
        face: text(signatureNames(k)),
        reason: `That is the signature of ${pitch.keyName(k)}: ${describeSignature(k)}. ${keyName} has ${describeSignature(key)}.`,
      })),
    );
    return {
      type: 'multiple-choice',
      payload: placed,
      prompt: minor
        ? `Which sharps or flats are in the ${plainTerm('key-signature', 'key signature')} of ${keyName}?`
        : `Which notes are sharp or flat in ${keyName}?`,
    };
  }

  // from-triad
  const triad = tonicTriad(key, clef === 'treble' ? 4 : 3);
  const placed = placeOptions<Face>(
    rng,
    text(keyName),
    others.map((k) => ({
      face: text(pitch.keyName(k)),
      reason: `The tonic ${plainTerm('triad')} of ${pitch.keyName(k)} is ${triadNotes(k)}. These notes are ${triadNotes(key)}, so the key is ${keyName}.`,
    })),
  );
  return {
    type: 'multiple-choice',
    prompt: `This is the tonic ${plainTerm('triad')} of a key. Which key?`,
    payload: { exhibit: { kind: 'passage', passage: semibreveBar(triad, clef, C_MAJOR_KEY) }, ...placed },
  };
}

export const keyFacts: QuestionGenerator<KeyFactsParams> = {
  id: 'key-facts',
  paramsSchema,
  generate: (params, rng, t) => generate(params, rng, t),
};
