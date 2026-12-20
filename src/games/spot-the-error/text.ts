/**
 * Spot the Error: the words. Lengths come from the project's `beats()` helper (crotchet beats, "minim beats" in
 * 2/2, quavers in compound time: owner ruling 7); note and rest names come from the engine, so the UK or US switch
 * is followed. The facts (which note, which key signature, which rest) come from the engine through `detect.ts`.
 */
import { pitch } from '@/engine/pitch';
import { rhythm } from '@/engine/rhythm';
import type { Duration, Fraction, Key, Terminology, TimeSignature } from '@/engine/types';
import { plainText } from '@/lesson/questions/face-view/plain-text';
import { beats } from '@/lesson/questions/notation/reason-helpers';
import { timeKey } from './decks';
import { expectedNotes, type Claim } from './detect';
import type { Item, Target } from './generate';

export const barWord = (t: Terminology): string => (t === 'us' ? 'measure' : 'bar');
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A length in words: "1 beat", "½ beat", "3 quavers", "2 minim beats". */
export function lengthText(len: Fraction, time: TimeSignature, t: Terminology): string {
  try {
    return plainText(beats(len, time, t));
  } catch {
    return `${len.n}/${len.d} of a whole note`;
  }
}

const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];

/** "a quaver rest", "two crotchet rests": runs of the same value are counted. */
export function restsText(durations: readonly Duration[], t: Terminology): string {
  const runs: { name: string; n: number }[] = [];
  for (const d of durations) {
    const name = rhythm.restName(d, t);
    const last = runs[runs.length - 1];
    if (last && last.name === name) last.n += 1;
    else runs.push({ name, n: 1 });
  }
  const parts = runs.map((r) => (r.n === 1 ? `${/^[aeiou]/i.test(r.name) ? 'an' : 'a'} ${r.name}` : `${NUMBER_WORDS[r.n]} ${r.name}s`));
  return parts.length <= 1 ? (parts[0] ?? 'nothing') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/** "no sharps or flats", "2 sharps (F♯, C♯)", "1 flat (B♭)". */
export function signatureWords(signature: number): string {
  if (signature === 0) return 'no sharps or flats';
  const n = Math.abs(signature);
  const names = pitch.signatureAccidentals(signature).map(pitch.displayPitchClass).join(', ');
  return `${n} ${signature > 0 ? 'sharp' : 'flat'}${n > 1 ? 's' : ''} (${names})`;
}

const FORM_WORDS = { natural: 'natural minor', harmonic: 'harmonic minor', melodic: 'melodic minor' } as const;

function keyWords(key: Key, form?: keyof typeof FORM_WORDS): string {
  if (key.mode === 'major' || !form) return pitch.keyName(key);
  return `${pitch.displayPitchClass(key.tonic)} ${FORM_WORDS[form]}`;
}

/** What the passage is meant to be: the line shown above the music. */
export function captionOf(item: Pick<Item, 'claim' | 'passage'>, t: Terminology): string {
  const c: Claim = item.claim;
  if (c.type === 'scale') return `The scale of ${keyWords(c.key, c.form)}, going ${c.direction}`;
  if (c.type === 'broken-chord') return `The notes of the tonic triad of ${pitch.keyName(c.key)}, one after another`;
  if (c.type === 'melody') return `A tune in ${pitch.keyName(c.key)}`;
  const n = item.passage.bars.length;
  return `${cap(NUMBER_WORDS[n] ?? String(n))} ${barWord(t)}s in ${timeKey(item.passage.time)}`;
}

/** The one mistake, in plain words, with what it should have been. */
export function explainText(item: Item, t: Terminology): string {
  const p = item.problem;
  const time = item.passage.time;
  const bar = (i: number) => `${cap(barWord(t))} ${i + 1}`;
  const claim = item.claim;
  const name = (x: { letter: string; accidental: number }) => pitch.displayPitchClass(x as Parameters<typeof pitch.displayPitchClass>[0]);
  switch (p.kind) {
    case 'beats':
      return `${bar(p.bar)} adds up to ${lengthText(p.actual, time, t)}, but ${timeKey(time)} needs ${lengthText(rhythm.barLength(time), time, t)}. It is ${lengthText(p.difference, time, t)} too ${p.status === 'long' ? 'long' : 'short'}.`;
    case 'rests': {
      const d = item.detail;
      if (d.type !== 'rests') return p.message;
      return `In ${barWord(t)} ${p.bar + 1} the silence ${d.onBeat ? 'on' : 'in'} beat ${d.beat} is written as ${restsText(d.written, t)}. It should be ${restsText(d.correct, t)}.`;
    }
    case 'beaming': {
      const d = item.detail;
      if (d.type !== 'beaming') return `${bar(p.bar)} is beamed wrongly.`;
      const notes = `${rhythm.noteValueName(d.value, t)}s`;
      if (d.fault === 'unjoined') return `In ${barWord(t)} ${p.bar + 1} the ${notes} in beat ${d.beat} should be joined by a beam.`;
      if (d.fault === 'across-middle') {
        return `In ${barWord(t)} ${p.bar + 1} a beam crosses the middle of the ${barWord(t)}. Beats 1 and 2 and beats 3 and 4 are beamed separately.`;
      }
      return `In ${barWord(t)} ${p.bar + 1} a beam joins notes from beat ${d.beat} and beat ${d.beat + 1}. Beam the notes of each beat on their own.`;
    }
    case 'key-signature': {
      const key = claim.type === 'rhythm' ? null : claim.key;
      return `${key ? pitch.keyName(key) : 'This key'} has ${signatureWords(p.expected)}. This key signature has ${signatureWords(p.drawn)}.`;
    }
    case 'raised-seventh': {
      const c = claim as Extract<Claim, { type: 'scale' }>;
      return `${keyWords(c.key, 'harmonic')} raises the 7th note: note ${p.index + 1} should be ${name(p.expected)}, not ${name(p.given)}. The raised 7th is what makes it harmonic minor.`;
    }
    case 'scale-note': {
      const c = claim as Extract<Claim, { type: 'scale' }>;
      const sig = pitch.signatureAccidentals(pitch.keySignature(c.key)).find((pc) => pc.letter === p.expected.letter)?.accidental ?? 0;
      let why = '';
      if (p.expected.accidental !== 0 && p.expected.accidental === sig) why = ` The key signature makes every ${p.expected.letter} ${sig === 1 ? 'sharp' : 'flat'}.`;
      else if (c.form === 'natural' && c.key.mode === 'minor' && p.given.accidental !== sig) why = ' The natural minor uses only the notes of the key signature.';
      else if (p.expected.accidental !== sig) why = c.form === 'melodic' ? ' The melodic minor raises the 6th and 7th notes going up.' : ' This note is raised in this form of the scale.';
      return `Note ${p.index + 1} of ${keyWords(c.key, c.form)} should be ${name(p.expected)}, not ${name(p.given)}.${why}`;
    }
    case 'triad-note': {
      const c = claim as Extract<Claim, { type: 'broken-chord' }>;
      const [r, th, f] = (expectedNotes(c) as ReturnType<typeof pitch.scale>).slice(0, 3);
      return `The tonic triad of ${pitch.keyName(c.key)} is ${name(r!)}, ${name(th!)} and ${name(f!)}. Note ${p.index + 1} should be ${name(p.expected)}, not ${name(p.given)}.`;
    }
    default:
      return 'Something is wrong here.';
  }
}

/** Where the mistake was, in a few words ("bar 2", "note 4", "the key signature"). */
export function whereText(target: Target, t: Terminology): string {
  if (target.type === 'bar') return `${barWord(t)} ${target.bar + 1}`;
  if (target.type === 'event') return `bar ${target.bar + 1}, note ${target.event + 1}`.replace('bar', barWord(t));
  return 'the key signature';
}

