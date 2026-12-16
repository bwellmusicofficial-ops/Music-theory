/**
 * Bar Builder: building one bar to fill.
 *
 * A challenge is a time signature, the first few events of the bar (fixed), the tiles the learner may add, and a
 * `solution`: one tidy way to finish the bar, found by search, so a "tidy" bonus is always within reach and the
 * tests (and the dev-route test attribute) can play a perfect round. The rhythm engine decides every fact:
 * bar length (`checkBarLength`), conventions (`groupingProblems`), triplet groups (`tupletGroups`), beat sizes.
 *
 * Pure: no React, no clock. Randomness only from the injected `Rng`.
 */
import { TheoryError } from '@/engine/api';
import { rhythm } from '@/engine/rhythm';
import type { Bar, Fraction, Pitch, Rng, ScoreEvent, TimeSignature } from '@/engine/types';
import { durationOf, scenesAt, type Family, type Scene, type TileSpec } from './families';

export interface Tile {
  /** Stable id, e.g. `note-crotchet`, `note-crotchet-dotted`, `rest-quaver-triplet`. */
  id: string;
  kind: 'note' | 'rest';
  duration: ReturnType<typeof durationOf>;
}

export interface Challenge {
  time: TimeSignature;
  /** The events already in the bar. */
  fixed: ScoreEvent[];
  /** What the learner may add, notes first. */
  tiles: Tile[];
  /** Tile ids that finish the bar exactly and tidily. */
  solution: string[];
}

/** Every note is drawn on B4 in the treble clef: this game is about length, not pitch. */
export const NOTE_PITCH: Pitch = { letter: 'B', accidental: 0, octave: 4 };

const ZERO: Fraction = { n: 0, d: 1 };
const sub = (a: Fraction, b: Fraction): Fraction => rhythm.addFractions(a, { n: -b.n, d: b.d });
const cmp = (a: Fraction, b: Fraction): number => rhythm.compareFractions(a, b);

export function tileId(kind: 'note' | 'rest', spec: Pick<TileSpec, 'value' | 'dots' | 'triplet'>): string {
  return `${kind}-${spec.value}${spec.dots ? '-dotted' : ''}${spec.triplet ? '-triplet' : ''}`;
}

export function eventOf(tile: Tile): ScoreEvent {
  return tile.kind === 'note'
    ? { kind: 'note', pitches: [{ ...NOTE_PITCH }], duration: { ...tile.duration } }
    : { kind: 'rest', duration: { ...tile.duration } };
}

/** The tiles a scene offers at a level: notes first, then rests. */
export function tilesFor(scene: Scene, level: number): Tile[] {
  const make = (kind: 'note' | 'rest') => (spec: TileSpec): Tile => ({ id: tileId(kind, spec), kind, duration: durationOf(spec) });
  return [
    ...scene.notes.filter((s) => s.from <= level).map(make('note')),
    ...scene.rests.filter((s) => s.from <= level).map(make('rest')),
  ];
}

export const lengthOfTile = (tile: Tile): Fraction => rhythm.durationLength(tile.duration);

/** Total length of a list of events. */
export const lengthOf = (events: ScoreEvent[]): Fraction => rhythm.eventsLength(events);

/** Every tuplet group in the bar is a whole one (a triplet with a note missing is not tidy). */
export function tripletsComplete(bar: Bar): boolean {
  return rhythm.tupletGroups(bar).every((g) => g.complete);
}

/** What stops a full-length bar being tidy: the engine's grouping problems, plus any unfinished triplet. */
export function tidyProblems(bar: Bar, time: TimeSignature): { eventIndex: number; message: string }[] {
  const problems = rhythm.groupingProblems(bar, time);
  if (problems.length > 0) return problems;
  const unfinished = rhythm.tupletGroups(bar).find((g) => !g.complete);
  return unfinished ? [{ eventIndex: unfinished.from, message: 'A triplet needs all three of its notes (or rests) together.' }] : [];
}

const NODE_LIMIT = 600;

/**
 * Finds tiles that finish the bar exactly with no grouping problem, longest tiles first. Returns null when there
 * is none (or the search gives up, which a caller treats the same way: pick another challenge).
 */
export function findTidyCompletion(time: TimeSignature, fixed: ScoreEvent[], tiles: readonly Tile[]): string[] | null {
  const full = rhythm.barLength(time);
  const byLength = [...tiles].sort((a, b) => cmp(lengthOfTile(b), lengthOfTile(a)));
  let nodes = 0;
  const chosen: Tile[] = [];
  const walk = (left: Fraction): boolean => {
    if (++nodes > NODE_LIMIT) return false;
    if (cmp(left, ZERO) === 0) {
      const bar: Bar = { events: [...fixed, ...chosen.map(eventOf)] };
      return tidyProblems(bar, time).length === 0;
    }
    for (const tile of byLength) {
      const len = lengthOfTile(tile);
      if (cmp(len, left) > 0) continue;
      chosen.push(tile);
      if (walk(sub(left, len))) return true;
      chosen.pop();
      if (nodes > NODE_LIMIT) return false;
    }
    return false;
  };
  return walk(sub(full, lengthOf(fixed))) ? chosen.map((t) => t.id) : null;
}

// --- choosing a challenge --------------------------------------------------------------

/** Chunks of the first events: how many, and how much of the bar must be left for the learner (in felt beats). */
const PREFIX_CHUNKS: Record<number, [number, number]> = { 1: [1, 1], 2: [1, 2], 3: [2, 2], 4: [2, 3] };
const REMAINDER_BEATS: Record<number, [number, number]> = { 1: [1, 2.5], 2: [1, 3], 3: [1, 3.5], 4: [0.5, 4] };

const timeKey = (t: TimeSignature) => `${t.beats}/${t.beatUnit}`;

function inBeats(len: Fraction, time: TimeSignature): number {
  const beat = rhythm.beatLength(time);
  return (len.n * beat.d) / (len.d * beat.n);
}

/** One chunk of first events: a single tile, or for the triplet tile a whole group of three. */
function chunkOf(tile: Tile): Tile[] {
  return tile.duration.tuplet ? [tile, tile, tile] : [tile];
}

/**
 * A challenge for a family at a level (1 to 4). `avoid` is the time signature of the bar just done, so two bars in
 * a row differ when the level allows more than one. Throws only if no bar could be built, which tests rule out.
 */
export function generateChallenge(family: Family, level: number, rng: Rng, avoid?: string): Challenge {
  const scenes = scenesAt(family, level);
  const [chunksLo, chunksHi] = PREFIX_CHUNKS[level] ?? [1, 2];
  const [remLo, remHi] = REMAINDER_BEATS[level] ?? [1, 3];
  for (let attempt = 0; attempt < 600; attempt += 1) {
    const different = scenes.filter((s) => timeKey(s.time) !== avoid);
    const scene = rng.pick(different.length > 0 && attempt < 300 ? different : scenes);
    const tiles = tilesFor(scene, level);
    const plain = tiles.filter((t) => !t.duration.tuplet);
    const triplet = tiles.find((t) => t.kind === 'note' && t.duration.tuplet);
    const noteTiles = plain.filter((t) => t.kind === 'note');
    const restTiles = plain.filter((t) => t.kind === 'rest');
    const k = rng.int(chunksLo, chunksHi);

    const events: Tile[] = [];
    const ordinary = triplet ? k - 1 : k;
    for (let i = 0; i < ordinary; i += 1) {
      const pool = restTiles.length > 0 && rng.next() < 0.2 ? restTiles : noteTiles;
      events.push(...chunkOf(rng.pick(pool)));
    }
    if (triplet) {
      // Levels 1 and 2 always leave a triplet unfinished, so the learner must tap one; later it may be whole.
      const partial = level <= 2 || rng.next() < 0.5;
      const group = partial ? chunkOf(triplet).slice(0, rng.int(1, 2)) : chunkOf(triplet);
      if (partial) events.push(...group);
      else events.splice(rng.int(0, events.length), 0, ...group);
    }

    const fixed = events.map(eventOf);
    const left = sub(rhythm.barLength(scene.time), lengthOf(fixed));
    if (cmp(left, ZERO) <= 0) continue;
    const beatsLeft = inBeats(left, scene.time);
    if (beatsLeft < remLo - 1e-9 || beatsLeft > remHi + 1e-9) continue;
    const solution = findTidyCompletion(scene.time, fixed, tiles);
    if (!solution) continue;
    return { time: scene.time, fixed, tiles, solution };
  }
  throw new TheoryError(`bar-builder: no bar could be built for ${family.id} at level ${level}`);
}

/** The bar as the learner has it: the fixed events then the tiles added. */
export function barOf(challenge: Challenge, added: readonly Tile[]): Bar {
  return { events: [...challenge.fixed, ...added.map(eventOf)] };
}

export { timeKey };
