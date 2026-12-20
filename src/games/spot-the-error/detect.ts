/**
 * Spot the Error: the one place that says what is wrong with a passage.
 *
 * `findProblems(passage, claim)` asks the engine about every kind of mistake the game can make: bar length
 * (`checkBarLength`), rest and note grouping (`groupingProblems`), written beams (`beamGroups`), key signature
 * (`keySignature`), scale notes (`scale`) and triad notes (`triadPitches`). A correct passage gives []; a
 * generated passage must give exactly one problem, of the kind it was made for. The generator, the tests and
 * the feedback all use this, so nothing about the music is typed from memory.
 */
import { pitch } from '@/engine/pitch';
import { rhythm } from '@/engine/rhythm';
import type { Bar, Fraction, Key, Passage, Pitch, ScaleType, ScoreEvent, TimeSignature } from '@/engine/types';
import { isAcceptableJoins, joinsOf } from '@/lesson/questions/fix-beaming/beams';
import type { ErrorKind, MinorForm } from './decks';

/** What the passage is supposed to be, so a mistake in it means something. */
export type Claim =
  | { type: 'rhythm' }
  | { type: 'scale'; key: Key; form: MinorForm; direction: 'up' | 'down' }
  | { type: 'broken-chord'; key: Key }
  | { type: 'melody'; key: Key };

export type Problem =
  | { kind: 'beats'; bar: number; status: 'short' | 'long'; difference: Fraction; actual: Fraction }
  | { kind: 'rests'; bar: number; event: number; message: string }
  | { kind: 'beaming'; bar: number }
  | { kind: 'key-signature'; drawn: number; expected: number }
  | { kind: 'scale-note'; bar: number; event: number; index: number; expected: Pitch; given: Pitch }
  | { kind: 'raised-seventh'; bar: number; event: number; index: number; expected: Pitch; given: Pitch }
  | { kind: 'triad-note'; bar: number; event: number; index: number; expected: Pitch; given: Pitch }
  /** Something the generator must never produce (a note grouped badly, a melody note outside the key). */
  | { kind: 'unexpected'; bar: number; event?: number; message: string };

export function scaleTypeOf(key: Key, form: MinorForm): ScaleType {
  if (key.mode === 'major') return 'major';
  return form === 'natural' ? 'natural-minor' : form === 'harmonic' ? 'harmonic-minor' : 'melodic-minor';
}

/** The notes the passage should hold, in order, for a claim that names them (scale, broken chord). */
export function expectedNotes(claim: Claim): Pitch[] | null {
  if (claim.type === 'scale') {
    return pitch.scale(claim.key.tonic, scaleTypeOf(claim.key, claim.form), 4, claim.direction === 'down' ? 'descending' : 'ascending');
  }
  if (claim.type === 'broken-chord') {
    const [root, third, fifth] = pitch.triadPitches({ root: claim.key.tonic, quality: claim.key.mode, inversion: 0 }, 4) as [Pitch, Pitch, Pitch];
    const top = pitch.transpose(root, { quality: 'perfect', number: 8 }, 'up');
    return [root, third, fifth, top, top, fifth, third, root];
  }
  return null;
}

/** Index of the 7th note of a scale of eight notes. */
export const seventhIndex = (direction: 'up' | 'down'): number => (direction === 'down' ? 1 : 6);

export const samePitch = (a: Pitch, b: Pitch): boolean => a.letter === b.letter && a.accidental === b.accidental && a.octave === b.octave;

/** Expected key signature (sharps positive) of a claim; none for a pure rhythm claim. */
export const expectedSignature = (claim: Claim): number => (claim.type === 'rhythm' ? 0 : pitch.keySignature(claim.key));

function barProblem(bar: Bar, index: number, time: TimeSignature): Problem | null {
  const verdict = rhythm.checkBarLength(bar, time);
  if (verdict.status !== 'complete') {
    return { kind: 'beats', bar: index, status: verdict.status, difference: verdict.difference, actual: rhythm.eventsLength(bar.events) };
  }
  const grouping = rhythm.groupingProblems(bar, time)[0];
  if (grouping) {
    const event = bar.events[grouping.eventIndex] as ScoreEvent;
    return event.kind === 'rest'
      ? { kind: 'rests', bar: index, event: grouping.eventIndex, message: grouping.message }
      : { kind: 'unexpected', bar: index, event: grouping.eventIndex, message: grouping.message };
  }
  if (bar.beams !== undefined && !isAcceptableJoins(bar, time, joinsOf(bar, bar.beams))) return { kind: 'beaming', bar: index };
  return null;
}

/** Every mistake in the passage, bar by bar and then pitch; empty when it is right. */
export function findProblems(passage: Passage, claim: Claim): Problem[] {
  const out: Problem[] = [];
  passage.bars.forEach((bar, i) => {
    const p = barProblem(bar, i, passage.time);
    if (p) out.push(p);
  });
  const drawn = pitch.keySignature(passage.key);
  const expected = expectedSignature(claim);
  if (drawn !== expected) out.push({ kind: 'key-signature', drawn, expected });

  const notes: { bar: number; event: number; pitch: Pitch }[] = [];
  passage.bars.forEach((bar, b) =>
    bar.events.forEach((e, ev) => {
      if (e.kind === 'note') notes.push({ bar: b, event: ev, pitch: e.pitches[0] as Pitch });
    }),
  );
  const want = expectedNotes(claim);
  if (want && claim.type !== 'melody') {
    if (notes.length !== want.length) out.push({ kind: 'unexpected', bar: 0, message: 'wrong number of notes' });
    notes.forEach((n, index) => {
      const exp = want[index];
      if (!exp || samePitch(n.pitch, exp)) return;
      const base = { bar: n.bar, event: n.event, index, expected: exp, given: n.pitch };
      if (claim.type === 'scale' && claim.key.mode === 'minor' && claim.form === 'harmonic' && index === seventhIndex(claim.direction)) {
        const natural = pitch.scale(claim.key.tonic, 'natural-minor', 4, claim.direction === 'down' ? 'descending' : 'ascending')[index] as Pitch;
        if (samePitch(n.pitch, natural)) {
          out.push({ kind: 'raised-seventh', ...base });
          return;
        }
      }
      out.push({ kind: claim.type === 'scale' ? 'scale-note' : 'triad-note', ...base });
    });
  } else if (claim.type === 'melody') {
    const type = scaleTypeOf(claim.key, 'natural');
    const allowed = [...pitch.scale(claim.key.tonic, type, 4), ...pitch.scale(claim.key.tonic, type, 5)];
    for (const n of notes) {
      if (!allowed.some((a) => samePitch(a, n.pitch))) out.push({ kind: 'unexpected', bar: n.bar, event: n.event, message: 'note outside the key' });
    }
  }
  return out;
}

export const problemKinds = (problems: readonly Problem[]): (ErrorKind | 'unexpected')[] => problems.map((p) => p.kind);
