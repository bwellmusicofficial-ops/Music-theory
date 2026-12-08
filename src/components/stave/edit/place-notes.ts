/**
 * Pure logic for the place-notes edit mode (docs/question-payloads.md 2.14): which music is drawn for a set of
 * blanks and values, what the written notes mean (the reading rule), and where keys and taps put a note.
 */
import { pitch } from '@/engine/pitch';
import { rhythm } from '@/engine/rhythm';
import type { Accidental, Bar, Clef, Letter, Passage, Pitch, ScoreEvent } from '@/engine/types';
import { beamIndexGroups } from '../notation/to-vexflow';
import type { Engines, PlaceBlank, PlacedNote } from '../types';
import { readHead, signKeyMap, signsForBar } from './accidentals';

export const PLACE_MIN = -6;
export const PLACE_MAX = 14;
/** Where an empty blank starts when nothing in the passage comes before it. */
export const MIDDLE_LINE = 4;

const keyOf = (bar: number, event: number) => `${bar}:${event}`;

/**
 * What the written notes mean, one entry per blank (null for an empty blank). The reading rule applies: a sign if one is
 * written, otherwise an accidental shown earlier in the bar on the same line or space, otherwise the key signature.
 * Given notes count when they show a sign, and so do the blanks written before.
 */
export function readPlacedPitches(passage: Passage, blanks: PlaceBlank[], values: (PlacedNote | null)[], e: Engines = { pitch, rhythm }): (Pitch | null)[] {
  const out: (Pitch | null)[] = blanks.map(() => null);
  const sig = signKeyMap(e, passage.key);
  passage.bars.forEach((bar, bi) => {
    if (!blanks.some((b) => b.bar === bi)) return;
    const shown = signsForBar(e, bar, passage.key, tieIn(passage, bi));
    const inForce = new Map<string, Accidental>();
    bar.events.forEach((ev, ei) => {
      if (ev.kind !== 'note') return;
      // Heads in written order: each is a given note or a blank.
      ev.pitches.forEach((p, hi) => {
        const bIdx = blanks.findIndex((b) => b.bar === bi && b.event === ei && (b.head === undefined || b.head === hi));
        if (bIdx < 0) {
          const s = shown[ei]?.[hi];
          if (s !== null && s !== undefined) inForce.set(`${p.letter}${p.octave}`, s);
          return;
        }
        const v = values[bIdx];
        if (!v) return;
        out[bIdx] = readHead(e, v.position, v.sign, passage.clef, sig, inForce);
      });
    });
  });
  return out;
}

function tieIn(passage: Passage, bar: number) {
  const last = passage.bars[bar - 1]?.events.at(-1);
  return last && last.kind === 'note' && last.tieToNext ? last : undefined;
}

export interface PlaceDisplay {
  /** The music to draw: blanks left out (empty) or written as the learner wrote them (filled). */
  passage: Passage;
  /** Events drawn as an invisible stand-in, because every note of them is an empty blank. */
  hidden: Set<string>;
  /** For each filled blank, its event and the rank of its head among the event's heads, lowest first. */
  placed: { blank: number; bar: number; event: number; rank: number; chord: boolean }[];
}

/**
 * The passage as the stave draws it. Given notes keep exactly the signs they have in the finished passage, whatever
 * the learner writes; an empty whole-note blank keeps its rhythmic space through an invisible stand-in note.
 */
export function buildPlaceDisplay(e: Engines, passage: Passage, blanks: PlaceBlank[], values: (PlacedNote | null)[]): PlaceDisplay {
  const read = readPlacedPitches(passage, blanks, values, e);
  const hidden = new Set<string>();
  const placed: PlaceDisplay['placed'] = [];
  const bars: Bar[] = passage.bars.map((bar, bi) => {
    if (!blanks.some((b) => b.bar === bi)) return bar;
    const shown = signsForBar(e, bar, passage.key, tieIn(passage, bi));
    let hiddenInBar = false;
    const events: ScoreEvent[] = bar.events.map((ev, ei) => {
      if (ev.kind !== 'note') return ev;
      const mine = blanks.map((b, i) => ({ b, i })).filter((x) => x.b.bar === bi && x.b.event === ei);
      if (mine.length === 0) {
        return { ...ev, showAccidental: (shown[ei] ?? []).map((s) => s !== null) };
      }
      type Head = { p: Pitch; flag: boolean; blank?: number };
      const heads: Head[] = [];
      ev.pitches.forEach((p, hi) => {
        const m = mine.find((x) => x.b.head === undefined || x.b.head === hi);
        if (!m) {
          heads.push({ p, flag: (shown[ei]?.[hi] ?? null) !== null });
          return;
        }
        const v = values[m.i];
        const rp = read[m.i];
        if (v && rp) heads.push({ p: rp, flag: v.sign !== null, blank: m.i });
      });
      if (heads.length === 0) {
        hidden.add(keyOf(bi, ei));
        hiddenInBar = true;
        const stand = e.pitch.pitchAtStavePosition(MIDDLE_LINE, passage.clef);
        return { ...ev, pitches: [stand], showAccidental: false, tieToNext: undefined, articulations: undefined };
      }
      const order = heads
        .map((h, k) => ({ h, k, pos: e.pitch.stavePosition(h.p, passage.clef) }))
        .sort((a, b) => a.pos - b.pos);
      order.forEach((o, rank) => {
        if (o.h.blank !== undefined) placed.push({ blank: o.h.blank, bar: bi, event: ei, rank, chord: heads.length > 1 });
      });
      return { ...ev, pitches: heads.map((h) => h.p), showAccidental: heads.map((h) => h.flag), tieToNext: undefined };
    });
    const next: Bar = { ...bar, events };
    if (hiddenInBar) {
      // No beam may run to an invisible note.
      const groups = bar.beams ?? safeGroups(e, bar, passage);
      next.beams = groups.map((g) => g.filter((i) => !hidden.has(keyOf(bi, i)))).filter((g) => g.length >= 2);
    }
    return next;
  });
  return { passage: { ...passage, bars }, hidden, placed };
}

function safeGroups(e: Engines, bar: Bar, passage: Passage): number[][] {
  return beamIndexGroups(e, bar, passage.time);
}

/** The stave position a blank starts at: the first head of the nearest given note before it in the passage, else the middle line. */
export function referencePosition(e: Engines, passage: Passage, blanks: PlaceBlank[], blank: PlaceBlank): number {
  for (let bi = blank.bar; bi >= 0; bi--) {
    const events = passage.bars[bi].events;
    for (let ei = (bi === blank.bar ? blank.event - 1 : events.length - 1); ei >= 0; ei--) {
      const ev = events[ei];
      if (ev.kind !== 'note') continue;
      const isBlank = blanks.some((b) => b.bar === bi && b.event === ei && b.head === undefined);
      if (isBlank) continue;
      const givenHead = ev.pitches.findIndex((_, hi) => !blanks.some((b) => b.bar === bi && b.event === ei && b.head === hi));
      if (givenHead < 0) continue;
      return e.pitch.stavePosition(ev.pitches[givenHead], passage.clef);
    }
  }
  return MIDDLE_LINE;
}

/** The position nearest `from` (within `min`..`max`) that carries `letter`; ties go to the lower one. */
export function nearestLetterPosition(e: Engines, clef: Clef, letter: Letter, from: number, min: number, max: number): number | null {
  let best: number | null = null;
  for (let p = min; p <= max; p++) {
    if (e.pitch.pitchAtStavePosition(p, clef).letter !== letter) continue;
    if (best === null || Math.abs(p - from) < Math.abs(best - from)) best = p;
  }
  return best;
}

/** Positions of the other heads of a chord blank's event (given heads and other written heads). */
export function otherHeadPositions(e: Engines, passage: Passage, blanks: PlaceBlank[], values: (PlacedNote | null)[], index: number): number[] {
  const b = blanks[index];
  if (b.head === undefined) return [];
  const ev = passage.bars[b.bar].events[b.event];
  if (ev.kind !== 'note') return [];
  const out: number[] = [];
  ev.pitches.forEach((p, hi) => {
    if (hi === b.head) return;
    const other = blanks.findIndex((x) => x.bar === b.bar && x.event === b.event && x.head === hi);
    if (other < 0) out.push(e.pitch.stavePosition(p, passage.clef));
    else if (values[other]) out.push((values[other] as PlacedNote).position);
  });
  return out;
}
