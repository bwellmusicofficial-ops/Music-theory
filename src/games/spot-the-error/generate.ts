/**
 * Spot the Error: making one passage with exactly one deliberate mistake.
 *
 * Every item is built twice: the right passage, then the same passage with one change. `findProblems` (the
 * engine, see `detect.ts`) must find nothing wrong with the first and exactly one problem, of the intended kind,
 * with the second; otherwise the attempt is thrown away and another is made. Randomness comes only from the
 * injected `Rng`, so a seed always gives the same passage.
 */
import { TheoryError } from '@/engine/api';
import { pitch } from '@/engine/pitch';
import { rhythm } from '@/engine/rhythm';
import type { Bar, Duration, Key, Passage, Pitch, Rng, ScoreEvent, TimeSignature } from '@/engine/types';
import { beamGaps, beatNumber, eventStarts, groupsOf, isAcceptableJoins, standardJoins } from '@/lesson/questions/fix-beaming/beams';
import { barIsClean, buildBar, dur, noteEvent, restEvent, sameTime, type Candidate } from '@/lesson/generators/shared/bars';
import { noteCount, stepwiseTune, withPitches } from '@/lesson/generators/shared/tune';
import { deckOf, ERROR_KINDS, type Deck, type DeckId, type ErrorKind } from './decks';
import { expectedNotes, findProblems, scaleTypeOf, seventhIndex, type Claim, type Problem } from './detect';

export type Target = { type: 'bar'; bar: number } | { type: 'event'; bar: number; event: number } | { type: 'key-signature' };

export type Detail =
  | { type: 'beaming'; fault: 'across-beats' | 'across-middle' | 'unjoined'; beat: number; value: Duration }
  | { type: 'rests'; beat: number; onBeat: boolean; written: Duration[]; correct: Duration[] }
  | { type: 'beats' }
  | { type: 'pitch' };

export interface Item {
  deck: DeckId;
  kind: ErrorKind;
  claim: Claim;
  /** What the learner sees, with the mistake in it. */
  passage: Passage;
  /** The same passage written correctly. */
  correct: Passage;
  /** The one thing the engine found wrong. */
  problem: Problem;
  target: Target;
  detail: Detail;
}

const C_MAJOR: Key = { tonic: { letter: 'C', accidental: 0 }, mode: 'major' };
const T44: TimeSignature = { beats: 4, beatUnit: 4 };
const ATTEMPTS = 400;

const crotchetNote = (p: Pitch): ScoreEvent => ({ kind: 'note', pitches: [{ ...p }], duration: dur('crotchet') });
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

// --- rhythm ------------------------------------------------------------------------------------

interface Values {
  notes: Duration[];
  rests: Duration[];
}

/** The notes and rests a time signature uses. Rests are never dotted in simple time (owner ruling 5). */
export function valuesFor(time: TimeSignature, deck: Deck): Values {
  const q = dur('quaver');
  const compound = rhythm.metreKind(time) === 'compound';
  const quaverRest = deck.id === 'grade-1' ? [] : [q];
  if (compound) return { notes: [dur('crotchet', 1), dur('crotchet'), q, q, dur('minim', 1)], rests: [dur('crotchet', 1), dur('crotchet'), q] };
  if (time.beatUnit === 8) return { notes: [q, q, dur('crotchet'), dur('semiquaver'), dur('crotchet', 1)], rests: [q, dur('crotchet')] };
  if (time.beatUnit === 2) return { notes: [dur('minim'), dur('crotchet'), dur('crotchet'), q, dur('minim', 1), dur('semibreve')], rests: [dur('minim'), dur('crotchet'), ...quaverRest] };
  return { notes: [dur('crotchet'), dur('crotchet'), dur('minim'), q, q, dur('crotchet', 1), dur('minim', 1)], rests: [dur('crotchet'), dur('minim'), ...quaverRest] };
}

const candidates = (v: Values, withRests: boolean): Candidate[] => [
  ...v.notes.map((duration): Candidate => ({ kind: 'note', duration })),
  ...(withRests ? v.rests.map((duration): Candidate => ({ kind: 'rest', duration })) : []),
];

function cleanBar(rng: Rng, time: TimeSignature, cands: Candidate[], ok: (bar: Bar) => boolean = () => true): Bar {
  for (let i = 0; i < ATTEMPTS; i += 1) {
    const bar = buildBar(rng, time, cands);
    if (bar && barIsClean(bar, time) && bar.events.some((e) => e.kind === 'note') && ok(bar)) return bar;
  }
  throw new TheoryError('spot-the-error: no clean bar could be built');
}

const tuned = (rng: Rng, bars: Bar[]): Bar[] => withPitches(bars, stepwiseTune(rng, noteCount(bars)));

function rhythmPassage(time: TimeSignature, bars: Bar[]): Passage {
  return { clef: 'treble', key: C_MAJOR, time, bars };
}

function replaceBar(passage: Passage, index: number, bar: Bar): Passage {
  return { ...passage, bars: passage.bars.map((b, i) => (i === index ? bar : b)) };
}

const lengthOf = (d: Duration) => rhythm.durationLength(d);

function makeBeats(rng: Rng, deck: Deck): Pick<Item, 'claim' | 'correct' | 'passage' | 'detail'> {
  const time = rng.pick(deck.times);
  const v = valuesFor(time, deck);
  const cands = candidates(v, true);
  const bars = tuned(rng, [0, 1, 2].map(() => cleanBar(rng, time, cands)));
  const correct = rhythmPassage(time, bars);
  const at = rng.int(0, bars.length - 1);
  const good = clone(bars[at] as Bar);
  const events = good.events;
  const op = rng.pick(['drop', 'add', 'swap'] as const);
  const spare = noteEvent(rng.pick(v.notes));
  let bad: ScoreEvent[];
  if (op === 'drop') {
    const i = rng.int(0, events.length - 1);
    bad = events.filter((_, k) => k !== i);
  } else if (op === 'add') {
    bad = [...events];
    bad.splice(rng.int(0, events.length), 0, spare);
  } else {
    const i = rng.int(0, events.length - 1);
    const old = events[i] as ScoreEvent;
    const other = rng.pick(v.notes.filter((d) => rhythm.compareFractions(lengthOf(d), lengthOf(old.duration)) !== 0));
    bad = events.map((e, k) => (k === i ? (e.kind === 'note' ? { ...e, duration: { ...other } } : restEvent(other)) : e));
  }
  return { claim: { type: 'rhythm' }, correct, passage: replaceBar(correct, at, { events: bad }), detail: { type: 'beats' } };
}

/** All ways to write `length` as at most `max` rests of the values given, in order. */
function restWritings(length: ReturnType<typeof lengthOf>, values: Duration[], max: number): Duration[][] {
  const out: Duration[][] = [];
  const walk = (left: ReturnType<typeof lengthOf>, chosen: Duration[]) => {
    if (left.n === 0) {
      out.push(chosen);
      return;
    }
    if (chosen.length >= max) return;
    for (const d of values) {
      const len = lengthOf(d);
      if (rhythm.compareFractions(len, left) > 0) continue;
      walk(rhythm.addFractions(left, { n: -len.n, d: len.d }), [...chosen, d]);
    }
  };
  walk(length, []);
  return out;
}

function makeRests(rng: Rng, deck: Deck): Pick<Item, 'claim' | 'correct' | 'passage' | 'detail'> {
  const compound = (t: TimeSignature) => rhythm.metreKind(t) === 'compound';
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const time = rng.pick(deck.times);
    const v = valuesFor(time, deck);
    if (v.rests.length === 0) continue;
    // Rests weigh double, so most bars have some.
    const cands = [...candidates(v, true), ...v.rests.map((duration): Candidate => ({ kind: 'rest', duration }))];
    const good = cleanBar(rng, time, cands, (b) => b.events.some((e) => e.kind === 'rest'));
    const bars = tuned(rng, [good, cleanBar(rng, time, candidates(v, true)), cleanBar(rng, time, candidates(v, true))]);
    const at = rng.int(0, 2);
    const first = tuned(rng, [good])[0] as Bar;
    bars[at] = first;
    const correct = rhythmPassage(time, bars);
    // Runs of rests in the bar.
    const runs: { from: number; to: number }[] = [];
    first.events.forEach((e, i) => {
      if (e.kind !== 'rest') return;
      const last = runs[runs.length - 1];
      if (last && last.to === i - 1) last.to = i;
      else runs.push({ from: i, to: i });
    });
    const run = rng.pick(runs);
    const slice = first.events.slice(run.from, run.to + 1);
    const length = rhythm.eventsLength(slice);
    const pool = compound(time)
      ? [dur('crotchet', 1), dur('crotchet'), dur('quaver'), dur('minim', 1)]
      : [dur('minim'), dur('crotchet'), dur('quaver'), dur('minim', 1), dur('crotchet', 1), dur('quaver', 1)];
    const same = (a: Duration[], b: Duration[]) => a.length === b.length && a.every((d, i) => d.value === b[i]!.value && d.dots === b[i]!.dots);
    const written = slice.map((e) => e.duration);
    const options = restWritings(length, pool, 4)
      .filter((w) => !same(w, written))
      .filter((w) => {
        const events = [...first.events.slice(0, run.from), ...w.map(restEvent), ...first.events.slice(run.to + 1)];
        const problems = findProblems(replaceBar(correct, at, { events }), { type: 'rhythm' });
        return problems.length === 1 && problems[0]!.kind === 'rests';
      });
    if (options.length === 0) continue;
    const bad = rng.pick(options);
    const events = [...first.events.slice(0, run.from), ...bad.map(restEvent), ...first.events.slice(run.to + 1)];
    const starts = eventStarts(first);
    const start = starts[run.from] as ReturnType<typeof lengthOf>;
    const beat = rhythm.beatLength(time);
    return {
      claim: { type: 'rhythm' },
      correct,
      passage: replaceBar(correct, at, { events }),
      detail: { type: 'rests', beat: beatNumber(start, time), onBeat: (start.n * beat.d) % (start.d * beat.n) === 0, written: bad, correct: written },
    };
  }
  throw new TheoryError('spot-the-error: no rest mistake could be made');
}

function makeBeaming(rng: Rng, deck: Deck): Pick<Item, 'claim' | 'correct' | 'passage' | 'detail'> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const time = rng.pick(deck.times.filter((t) => !sameTime(t, { beats: 3, beatUnit: 8 }) || rng.next() < 0.5));
    const v = valuesFor(time, deck);
    const q = dur('quaver');
    const cands = [...candidates(v, true), ...Array.from({ length: 4 }, (): Candidate => ({ kind: 'note', duration: q }))];
    const good = cleanBar(rng, time, cands, (b) => beamGaps(b).length >= 3);
    const bars = tuned(rng, [good, cleanBar(rng, time, candidates(v, true)), cleanBar(rng, time, candidates(v, true))]);
    const at = rng.int(0, 2);
    const bar = (tuned(rng, [good])[0] as Bar);
    bars[at] = bar;
    const correct = rhythmPassage(time, bars);
    const standard = standardJoins(bar, time);
    const gaps = beamGaps(bar);
    const starts = eventStarts(bar);
    const fourFour = time.beats === 4 && time.beatUnit === 4;
    const atMiddle = (g: number) => fourFour && starts[g + 1]!.n * 2 === starts[g + 1]!.d;
    const fault = rng.pick(['across-beats', 'across-middle', 'unjoined'] as const);
    const joins = [...standard];
    let gap: number | undefined;
    if (fault === 'unjoined') {
      const inGroup = gaps.filter((g) => standard[g]);
      if (inGroup.length === 0) continue;
      gap = rng.pick(inGroup);
      joins[gap] = false;
    } else {
      const open = gaps.filter((g) => !standard[g] && (fault === 'across-middle') === atMiddle(g));
      if (open.length === 0) continue;
      gap = rng.pick(open);
      joins[gap] = true;
    }
    if (isAcceptableJoins(bar, time, joins)) continue;
    const written: Bar = { ...bar, beams: groupsOf(joins) };
    const shortest = bar.events.some((e) => e.kind === 'note' && e.duration.value === 'quaver') ? q : dur('semiquaver');
    return {
      claim: { type: 'rhythm' },
      correct,
      passage: replaceBar(correct, at, written),
      detail: { type: 'beaming', fault, beat: beatNumber(starts[gap]!, time), value: shortest },
    };
  }
  throw new TheoryError('spot-the-error: no beaming mistake could be made');
}

// --- pitch -------------------------------------------------------------------------------------

const sigAccidental = (key: Key, letter: Pitch['letter']): -2 | -1 | 0 | 1 | 2 =>
  pitch.signatureAccidentals(pitch.keySignature(key)).find((pc) => pc.letter === letter)?.accidental ?? 0;

function eightNotes(key: Key, notes: Pitch[]): Passage {
  return {
    clef: 'treble',
    key,
    time: { ...T44 },
    bars: [{ events: notes.slice(0, 4).map(crotchetNote) }, { events: notes.slice(4).map(crotchetNote) }],
  };
}

const withNote = (passage: Passage, index: number, note: Pitch): Passage => ({
  ...passage,
  bars: passage.bars.map((b, bi) => ({ events: b.events.map((e, ei) => (bi * 4 + ei === index ? crotchetNote(note) : e)) })),
});

const stepFrom = (p: Pitch, step: number): Pitch => pitch.pitchAtStavePosition(pitch.stavePosition(p, 'treble') + step, 'treble');

function makeScale(rng: Rng, deck: Deck, raised: boolean): Pick<Item, 'claim' | 'correct' | 'passage' | 'detail'> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const keys = raised ? deck.keys.filter((k) => k.mode === 'minor') : deck.keys;
    const key = rng.pick(keys);
    const form = key.mode === 'minor' ? (raised ? 'harmonic' : rng.pick(deck.forms)) : 'harmonic';
    const direction = rng.pick(['up', 'down'] as const);
    const claim: Claim = { type: 'scale', key, form, direction };
    const want = expectedNotes(claim) as Pitch[];
    const correct = eightNotes(key, want);
    const seventh = seventhIndex(direction);
    let index: number;
    let given: Pitch;
    if (raised) {
      index = seventh;
      given = pitch.scale(key.tonic, 'natural-minor', 4, direction === 'down' ? 'descending' : 'ascending')[index] as Pitch;
    } else {
      const fault = rng.pick(['wrong-letter', 'accidental', 'extra-sign'] as const);
      if (fault === 'wrong-letter') {
        index = rng.int(1, 6);
        const moved = stepFrom(want[index] as Pitch, rng.pick([-1, 1]));
        given = { ...moved, accidental: sigAccidental(key, moved.letter) };
      } else if (fault === 'accidental') {
        const open = [1, 2, 3, 4, 5, 6].filter((i) => {
          const e = want[i] as Pitch;
          const reserved = key.mode === 'minor' && form === 'harmonic' && i === seventh;
          return !reserved && (e.accidental !== 0 || sigAccidental(key, e.letter) !== 0);
        });
        if (open.length === 0) continue;
        index = rng.pick(open);
        const e = want[index] as Pitch;
        const sig = sigAccidental(key, e.letter);
        given = { ...e, accidental: e.accidental === sig ? 0 : sig };
      } else {
        if (!(key.mode === 'minor' && form === 'natural')) continue;
        index = seventh;
        given = pitch.scale(key.tonic, 'harmonic-minor', 4, direction === 'down' ? 'descending' : 'ascending')[index] as Pitch;
      }
    }
    return { claim, correct, passage: withNote(correct, index, given), detail: { type: 'pitch' } };
  }
  throw new TheoryError('spot-the-error: no scale mistake could be made');
}

function makeChord(rng: Rng, deck: Deck): Pick<Item, 'claim' | 'correct' | 'passage' | 'detail'> {
  const key = rng.pick(deck.keys);
  const claim: Claim = { type: 'broken-chord', key };
  const want = expectedNotes(claim) as Pitch[];
  const correct = eightNotes(key, want);
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const index = rng.int(1, 6);
    const e = want[index] as Pitch;
    let given: Pitch;
    if (rng.next() < 0.5) {
      const accidental = rng.pick(([-1, 0, 1] as const).filter((a) => a !== e.accidental));
      given = { ...e, accidental };
    } else {
      const moved = stepFrom(e, rng.pick([-1, 1]));
      given = { ...moved, accidental: sigAccidental(key, moved.letter) };
    }
    if (given.letter === e.letter && given.accidental === e.accidental) continue;
    return { claim, correct, passage: withNote(correct, index, given), detail: { type: 'pitch' } };
  }
  throw new TheoryError('spot-the-error: no triad mistake could be made');
}

function makeSignature(rng: Rng, deck: Deck): Pick<Item, 'claim' | 'correct' | 'passage' | 'detail'> {
  const key = rng.pick(deck.keys);
  const claim: Claim = { type: 'melody', key };
  const scale = pitch.scale(key.tonic, scaleTypeOf(key, 'natural'), 4);
  let at = rng.pick([0, 2, 4]);
  const walk = [at];
  while (walk.length < 8) {
    const options = [-2, -1, 1, 2].map((s) => at + s).filter((n) => n >= 0 && n <= 7 && n !== at);
    at = rng.pick(options);
    walk.push(at);
  }
  const correct = eightNotes(key, walk.map((i) => scale[i] as Pitch));
  const truth = pitch.keySignature(key);
  const wrong = [truth - 2, truth - 1, truth + 1, truth + 2].filter((s) => Math.abs(s) <= deck.maxSignature);
  const drawn = pitch.keyFromSignature(rng.pick(wrong), key.mode);
  return { claim, correct, passage: { ...correct, key: drawn }, detail: { type: 'pitch' } };
}

// --- items -------------------------------------------------------------------------------------

function targetOf(problem: Problem): Target {
  switch (problem.kind) {
    case 'beats':
    case 'beaming':
    case 'rests':
      return { type: 'bar', bar: problem.bar };
    case 'key-signature':
      return { type: 'key-signature' };
    case 'unexpected':
      throw new TheoryError(`spot-the-error: unexpected problem: ${problem.message}`);
    default:
      return { type: 'event', bar: problem.bar, event: problem.event };
  }
}

/** The kinds a deck draws, in a fixed order, with weights. */
export function kindsOf(deck: Deck): [ErrorKind, number][] {
  return ERROR_KINDS.flatMap((k): [ErrorKind, number][] => (deck.kinds[k] ? [[k, deck.kinds[k] as number]] : []));
}

function chooseKind(rng: Rng, deck: Deck, avoid?: ErrorKind): ErrorKind {
  const all = kindsOf(deck);
  const pool = all.filter(([k]) => k !== avoid);
  const list = pool.flatMap(([k, w]) => Array.from({ length: w }, () => k));
  return rng.pick(list);
}

/**
 * One item of a deck. `kind` forces the kind of mistake (tests); otherwise one is drawn from the deck's mix, never
 * the same as `avoid`. Throws if no verified passage turns up, which the tests rule out for every seed they try.
 */
export function generateItem(deckId: DeckId, rng: Rng, avoid?: ErrorKind, kind?: ErrorKind): Item {
  const deck = deckOf(deckId);
  const wanted = kind ?? chooseKind(rng, deck, avoid);
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const made =
      wanted === 'beats'
        ? makeBeats(rng, deck)
        : wanted === 'beaming'
          ? makeBeaming(rng, deck)
          : wanted === 'rests'
            ? makeRests(rng, deck)
            : wanted === 'scale-note'
              ? makeScale(rng, deck, false)
              : wanted === 'raised-seventh'
                ? makeScale(rng, deck, true)
                : wanted === 'triad-note'
                  ? makeChord(rng, deck)
                  : makeSignature(rng, deck);
    const before = findProblems(made.correct, made.claim);
    const after = findProblems(made.passage, made.claim);
    if (before.length !== 0 || after.length !== 1 || after[0]!.kind !== wanted) continue;
    const problem = after[0] as Problem;
    return { deck: deckId, kind: wanted, ...made, problem, target: targetOf(problem) };
  }
  throw new TheoryError(`spot-the-error: could not make a "${wanted}" passage`);
}

