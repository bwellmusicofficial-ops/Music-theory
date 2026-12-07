/**
 * Theory engine: shared types.
 *
 * CONTRACT FILE (P0-01). Owned by the orchestrator. Implementation tasks import
 * from here and must not edit it; request a change instead.
 *
 * The engine is pure TypeScript: no React, no DOM, no audio, no randomness
 * except through an injected Rng. Everything here must be serialisable as JSON
 * so it can live in lesson files and in the database.
 */

// ---------------------------------------------------------------------------
// Pitch
// ---------------------------------------------------------------------------

export type Letter = 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';

/** -2 double flat, -1 flat, 0 natural, 1 sharp, 2 double sharp. */
export type Accidental = -2 | -1 | 0 | 1 | 2;

/** A spelled note name without octave. Spelling matters: F# is not Gb. */
export interface PitchClass {
  letter: Letter;
  accidental: Accidental;
}

/** A spelled pitch in scientific pitch notation. Middle C is C4. */
export interface Pitch extends PitchClass {
  octave: number;
}

export type Clef = 'treble' | 'bass' | 'alto' | 'tenor';

export type IntervalQuality = 'perfect' | 'major' | 'minor' | 'augmented' | 'diminished';

/** `number` is 1-based (unison = 1, octave = 8). Compound intervals are > 8. */
export interface Interval {
  quality: IntervalQuality;
  number: number;
}

export type Mode = 'major' | 'minor';

export interface Key {
  tonic: PitchClass;
  mode: Mode;
}

/** Positive = sharps, negative = flats, 0 = none. Range -7..7. */
export type KeySignature = number;

export type ScaleType =
  | 'major'
  | 'natural-minor'
  | 'harmonic-minor'
  | 'melodic-minor'
  | 'chromatic';

export type ScaleDirection = 'ascending' | 'descending';

export type TriadQuality = 'major' | 'minor' | 'diminished' | 'augmented';

export interface Triad {
  root: PitchClass;
  quality: TriadQuality;
  /** 0 root position, 1 first inversion, 2 second inversion. */
  inversion: 0 | 1 | 2;
}

/** Scale degree 1..7. */
export type Degree = 1 | 2 | 3 | 4 | 5 | 6 | 7;

// ---------------------------------------------------------------------------
// Rhythm
// ---------------------------------------------------------------------------

/** Canonical ids use UK names; display names come from `naming`. */
export type NoteValue =
  | 'breve'
  | 'semibreve'
  | 'minim'
  | 'crotchet'
  | 'quaver'
  | 'semiquaver'
  | 'demisemiquaver';

export interface Duration {
  value: NoteValue;
  dots: 0 | 1 | 2;
  /** e.g. triplet = { actual: 3, normal: 2 }, duplet = { actual: 2, normal: 3 }. */
  tuplet?: { actual: number; normal: number };
}

/** Exact length in whole notes (semibreves), always in lowest terms, d > 0. */
export interface Fraction {
  n: number;
  d: number;
}

export interface TimeSignature {
  beats: number;
  beatUnit: 1 | 2 | 4 | 8 | 16;
  /**
   * Draw a symbol instead of the two numbers (docs/grades-2-3-platform.md 2.1):
   * 'common' is C and is allowed only on 4/4; 'cut' is alla breve (cut time) and
   * is allowed only on 2/2. Omit for numbers. It changes only how the time
   * signature is drawn and described; every rhythm function treats C exactly as
   * 4/4 and alla breve exactly as 2/2.
   */
  symbol?: TimeSymbol;
}

/** C (common time) or alla breve (cut time). */
export type TimeSymbol = 'common' | 'cut';

export type MetreKind = 'simple' | 'compound' | 'irregular';

// ---------------------------------------------------------------------------
// Score fragments (what the stave renders and what questions are built from)
// ---------------------------------------------------------------------------

export interface NoteEvent {
  kind: 'note';
  /** One pitch = single note; several = chord. Never empty. */
  pitches: Pitch[];
  duration: Duration;
  tieToNext?: boolean;
  /**
   * Whether an accidental sign is drawn. Omit to let the stave decide from
   * key signature and earlier notes in the bar. A single boolean applies to
   * every pitch; an array is parallel to `pitches` (needed for chords).
   */
  showAccidental?: boolean | boolean[];
  /** Articulation signs on this note (docs/expression.md). Omit for none. */
  articulations?: Articulation[];
  /** A pause (fermata) over the note: held about twice as long. */
  fermata?: boolean;
}

export interface RestEvent {
  kind: 'rest';
  duration: Duration;
  /** A pause (fermata) over the rest. */
  fermata?: boolean;
}

export type ScoreEvent = NoteEvent | RestEvent;

export interface Bar {
  events: ScoreEvent[];
  /** A start-repeat sign at the beginning of this bar. */
  repeatStart?: boolean;
  /** The bar line at the end of this bar. Default 'single' ('final' on the last bar is drawn automatically only if given). */
  endBarline?: EndBarline;
  /** A navigation sign written at this bar (docs/expression.md section 4). */
  marker?: BarMarker;
  /**
   * Beams as written, overriding the standard beaming. Each group is ascending,
   * consecutive event indexes of notes of a quaver or shorter, at least two.
   * Absent: beamed by the standard rule (rhythm.beamGroups). [] means no beams.
   * Audio ignores it. Editors drop it from a bar they change (indexes would go stale).
   */
  beams?: number[][];
}

/** A single-stave passage. Multi-stave (SATB) arrives in Phase 4. */
export interface Passage {
  clef: Clef;
  key: Key;
  time: TimeSignature;
  bars: Bar[];
  /** Dynamics, hairpins, slurs, tempo marks and words. Omit for none. */
  expression?: Expression;
}

// ---------------------------------------------------------------------------
// Expression (docs/expression.md). Everything here is optional, so passages
// written before it existed are unchanged in meaning, look and sound.
// ---------------------------------------------------------------------------

/**
 * Signs written on one note. 'marcato' is the strong accent (the wedge, ^); the
 * Italian word *marcato* is a `words` entry, not this. Semi-staccato has no value
 * of its own: it is written as it is printed, staccato under a slur or staccato
 * with tenuto (docs/grades-2-3-platform.md 2.2), and `semiStaccato` finds it.
 */
export type Articulation = 'staccato' | 'accent' | 'tenuto' | 'staccatissimo' | 'marcato';

export type EndBarline = 'single' | 'double' | 'final' | 'repeat-end';

export type BarMarker = 'segno' | 'fine' | 'dc' | 'dc-al-fine' | 'ds' | 'ds-al-fine';

export type DynamicLevel = 'pp' | 'p' | 'mp' | 'mf' | 'f' | 'ff';

/**
 * Dynamic signs that act on one note rather than setting a level that lasts:
 * 'sf' and 'sfz' (sforzando, sforzato) force that note, then the level in force
 * carries on; 'fp' (fortepiano) plays that note loud, and the level from the next
 * note on is p. Written under the stave where dynamics go.
 */
export type DynamicAccent = 'fp' | 'sf' | 'sfz';

/** Gradual tempo changes, written over a span. */
export type GradualTempoKind = 'accel' | 'rit' | 'rall' | 'allargando';

/** Tempo changes that take effect at once, at one event, and hold until a tempo or the next change. */
export type SuddenTempoKind = 'riten' | 'piu-mosso' | 'meno-mosso';

/** Points at one event: `bars[bar].events[event]`, both zero-based. */
export interface EventRef {
  bar: number;
  event: number;
}

/** From one event to another, both inclusive; `to` is at or after `from`. */
export interface EventSpan {
  from: EventRef;
  to: EventRef;
}

export interface Expression {
  /** A dynamic letter under an event; it applies until the next one. */
  dynamics?: { at: EventRef; level: DynamicLevel }[];
  /** Getting louder ('cresc') or quieter ('dim') across a span, drawn as a wedge. */
  hairpins?: (EventSpan & { kind: 'cresc' | 'dim' })[];
  /** Curved lines joining different notes to be played smoothly (legato). */
  slurs?: EventSpan[];
  /**
   * The tempo marking at the start: an Italian word, a metronome mark, or both.
   * `bpm` counts `beat` notes per minute (default: the felt beat of the time signature).
   */
  tempo?: { text?: string; bpm?: number; beat?: Duration };
  /**
   * Gradual or sudden tempo changes. `toBpm` defaults are in docs/expression.md
   * section 3 (accel, rit, rall) and docs/grades-2-3-platform.md 2.4 (allargando,
   * riten, piu-mosso, meno-mosso).
   */
  tempoChanges?: TempoChange[];
  /** Other words written above or below the stave: cresc., dim., dolce, cantabile, poco, molto... */
  words?: { at: EventRef; text: string; place?: 'above' | 'below'; lang?: 'it' | 'en' | 'fr' | 'de' }[];
  /** sf, sfz and fp under single notes (see `DynamicAccent`). */
  dynamicAccents?: { at: EventRef; kind: DynamicAccent }[];
  /**
   * Octave signs. Notes from `from` to `to` are WRITTEN at the pitches in the
   * passage and SOUND an octave higher ('8va'). Use `octaveShifts` to get the
   * sounding octave; the stave draws the pitches as stored, under a bracket.
   */
  ottava?: (EventSpan & { kind: '8va' })[];
  /**
   * First- and second-time bars (volta brackets). Each bracket covers bars
   * `fromBar` to `toBar` (zero-based, inclusive) and is played on the passes
   * listed in `endings` (1-based, ascending): [1] is "1.", [2] is "2.", [1, 2] is "1, 2.".
   * `open: true` draws the bracket without its closing hook (usual on the last ending).
   */
  voltas?: { fromBar: number; toBar: number; endings: number[]; open?: boolean }[];
  /**
   * Multi-bar rests. Bars `bar` to `bar + count - 1` are each a whole-bar rest in
   * the data and are DRAWN as one multi-bar rest with `count` above it. Playback,
   * timing and bar numbers are unchanged by this field: it is drawing only.
   */
  multiBarRests?: { bar: number; count: number }[];
}

export type TempoChange =
  | (EventSpan & { kind: GradualTempoKind; toBpm?: number })
  | { at: EventRef; kind: SuddenTempoKind; toBpm?: number }
  | { at: EventRef; kind: 'a-tempo' };

/**
 * A run of consecutive events in one bar that share a tuplet ratio and together
 * make one complete tuplet group (docs/grades-2-3-platform.md 3.1).
 */
export interface TupletGroup {
  /** Index in `bar.events` of the first and last event of the group (inclusive). */
  from: number;
  to: number;
  /** The ratio shared by every event in the group: a triplet is 3 and 2. */
  actual: number;
  normal: number;
  /**
   * The plain note value the group is counted in: three triplet quavers, or a
   * triplet crotchet and quaver, are counted in quavers. Undefined when incomplete.
   */
  unit?: NoteValue;
  /** Real length of the group in semibreves (normal x unit). For an incomplete group, the length of its events. */
  length: Fraction;
  /** false when the run ends (bar end, a plain event or another ratio) before a whole group is written. */
  complete: boolean;
}

/** The felt beat and how a bar is counted (docs/grades-2-3-platform.md 3.2). */
export interface BeatInfo {
  kind: 'simple' | 'compound';
  /** Felt beats per bar: 2, 3 or 4. */
  beatsPerBar: number;
  /** The felt beat: crotchet in 3/4, minim in 2/2, quaver in 3/8, dotted crotchet in 6/8. */
  beat: Duration;
  /** What each beat divides into: two halves in simple time, three in compound (the quaver in 6/8). */
  division: Duration;
  divisionsPerBeat: 2 | 3;
  /**
   * The value lengths are counted in when feedback says "this bar holds n ...":
   * the beat in simple time; the division (the bottom number's note) in compound time.
   */
  countUnit: Duration;
}

// ---------------------------------------------------------------------------
// Naming and randomness
// ---------------------------------------------------------------------------

/** Site-wide terminology switch: crotchet/bar (uk) vs quarter note/measure (us). */
export type Terminology = 'uk' | 'us';

/**
 * Seeded random source. Generators take an Rng so that questions are
 * reproducible in tests and replayable from a stored seed.
 */
export interface Rng {
  /** Float in [0, 1). */
  next(): number;
  /** Integer in [min, max], inclusive. */
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  shuffle<T>(items: readonly T[]): T[];
}
