/**
 * Bar Builder: pure game engine.
 *
 * No React, no timers, no DOM. Time only moves when the caller passes `dtMs` to `tick`. Randomness only comes
 * from the injected `Rng`. Every step returns `{ state, events }` and never mutates its input (the Rng held in
 * the state is the one stateful part). Games do not feed the mastery model (owner ruling 26): nothing here
 * records an attempt.
 *
 * Rules, with the numbers a test can check by hand:
 *
 * - One bar at a time (see `challenge.ts`): a time signature, the first few events of the bar, and tiles
 *   (note and rest values) the learner adds, one tap each, up to `MAX_ADDED`. `undo` takes the last one off,
 *   `clear` takes them all off.
 * - `check` asks the rhythm engine (`checkBarLength`). A bar that is exactly full is solved. A bar that is short or
 *   over is not: the streak resets, the bar stays as it is for the learner to mend, and the difference is
 *   reported (`short` or `long`, with the length missing or extra).
 * - Points for a solved bar: `(60 + firstTry + tidy) * multiplier`. `firstTry` is 20 when the bar was never
 *   checked wrong. `tidy` is 40 when `groupingProblems` finds nothing and every triplet is whole (so
 *   conventions, not just arithmetic). `multiplier = min(3, 1 + floor(streak / 3))`, streak counted before this
 *   bar: bars 1-3 x1, 4-6 x2, 7+ x3. Skipping a bar or a wrong check resets the streak.
 * - Level 1 to 4 rises after every 3 bars solved at a level (bigger gaps, more tile values, more time
 *   signatures); it never falls.
 * - Timed round: `roundSeconds` on one clock. A solved bar is shown for `REVEAL_MS` and the next follows.
 *   Untimed: no clock, the learner presses Next, and the round is `untimedBars` bars (solved or skipped).
 */
import { rhythm } from '@/engine/rhythm';
import type { Bar, Fraction, Rng, TimeSignature } from '@/engine/types';
import {
  barOf,
  generateChallenge,
  lengthOf,
  tidyProblems,
  timeKey,
  type Challenge,
  type Tile,
} from './challenge';
import { DEFAULT_FAMILY, familyOf, MAX_LEVEL, MIN_LEVEL, type Family, type FamilyId } from './families';

export interface BarBuilderConfig {
  family: FamilyId;
  /** Round length in seconds (timed mode). */
  roundSeconds: number;
  untimed: boolean;
  untimedBars: number;
  startLevel: number;
}

export const DEFAULT_CONFIG: BarBuilderConfig = {
  family: DEFAULT_FAMILY,
  roundSeconds: 90,
  untimed: false,
  untimedBars: 8,
  startLevel: 1,
};

export const MAX_ADDED = 12;
export const BASE_POINTS = 60;
export const FIRST_TRY_BONUS = 20;
export const TIDY_BONUS = 40;
export const STREAK_STEP = 3;
export const MAX_MULTIPLIER = 3;
export const LEVEL_UP_BARS = 3;
export const REVEAL_MS = 2400;
const EPS = 1e-9;

export function clampLevel(level: number): number {
  return Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, Math.round(level)));
}

export function multiplierForStreak(streak: number): number {
  return Math.min(MAX_MULTIPLIER, 1 + Math.floor(Math.max(0, streak) / STREAK_STEP));
}

export function resolveConfig(partial?: Partial<BarBuilderConfig>): BarBuilderConfig {
  const clean = Object.fromEntries(Object.entries(partial ?? {}).filter(([, v]) => v !== undefined)) as Partial<BarBuilderConfig>;
  const merged = { ...DEFAULT_CONFIG, ...clean };
  return {
    ...merged,
    family: familyOf(merged.family).id,
    roundSeconds: merged.roundSeconds > 0 ? merged.roundSeconds : DEFAULT_CONFIG.roundSeconds,
    untimedBars: merged.untimedBars >= 1 ? Math.floor(merged.untimedBars) : DEFAULT_CONFIG.untimedBars,
    startLevel: clampLevel(merged.startLevel),
  };
}

// --- state ---------------------------------------------------------------------------

export interface Slip {
  /** "6/8". */
  name: string;
  time: TimeSignature;
  short: number;
  long: number;
  skipped: number;
  total: number;
}

export interface GameResult {
  score: number;
  solved: number;
  tidy: number;
  firstTry: number;
  wrongChecks: number;
  skipped: number;
  bestStreak: number;
  maxLevel: number;
  untimed: boolean;
  /** Time signatures with slips, most first, ties by name. */
  slips: Slip[];
}

export interface Feedback {
  kind: 'short' | 'long';
  /** How much is missing or extra, always positive. */
  difference: Fraction;
}

export interface SolvedInfo {
  base: number;
  firstTry: number;
  tidy: number;
  multiplier: number;
  points: number;
  /** What stopped the bar being tidy (empty when it was). */
  problems: { eventIndex: number; message: string }[];
}

export type GameEvent =
  | { type: 'added'; tile: Tile }
  | { type: 'undone'; tile: Tile }
  | { type: 'cleared' }
  | { type: 'short'; difference: Fraction }
  | { type: 'long'; difference: Fraction }
  | { type: 'solved'; info: SolvedInfo; streak: number }
  | { type: 'skipped' }
  | { type: 'levelUp'; level: number }
  | { type: 'bar'; number: number }
  | { type: 'finished'; result: GameResult };

export interface GameState {
  readonly config: BarBuilderConfig;
  readonly family: Family;
  readonly rng: Rng;
  readonly phase: 'building' | 'solved' | 'finished';
  /** Null in untimed mode. */
  readonly roundLeftMs: number | null;
  readonly challenge: Challenge;
  /** 1-based number of the bar on show. */
  readonly barNumber: number;
  readonly added: readonly Tile[];
  /** Wrong checks on this bar. */
  readonly wrongChecks: number;
  /** The last check on this bar, until the learner changes the bar. */
  readonly feedback: Feedback | null;
  /** In the solved phase: how the bar scored. */
  readonly solved: SolvedInfo | null;
  /** In the solved phase of a timed round: time left before moving on. */
  readonly revealLeftMs: number | null;
  readonly score: number;
  readonly streak: number;
  readonly bestStreak: number;
  readonly barsSolved: number;
  readonly barsTidy: number;
  readonly barsFirstTry: number;
  readonly barsSkipped: number;
  readonly wrongTotal: number;
  readonly level: number;
  readonly maxLevel: number;
  readonly solvedSinceLevel: number;
  readonly slips: Readonly<Record<string, Slip>>;
  readonly result: GameResult | null;
}

export interface Step {
  state: GameState;
  events: GameEvent[];
}

const barOfState = (s: GameState): Bar => barOf(s.challenge, s.added);

export function createGame(config: Partial<BarBuilderConfig> | BarBuilderConfig, rng: Rng): GameState {
  const cfg = resolveConfig(config);
  const family = familyOf(cfg.family);
  return {
    config: cfg,
    family,
    rng,
    phase: 'building',
    roundLeftMs: cfg.untimed ? null : cfg.roundSeconds * 1000,
    challenge: generateChallenge(family, cfg.startLevel, rng),
    barNumber: 1,
    added: [],
    wrongChecks: 0,
    feedback: null,
    solved: null,
    revealLeftMs: null,
    score: 0,
    streak: 0,
    bestStreak: 0,
    barsSolved: 0,
    barsTidy: 0,
    barsFirstTry: 0,
    barsSkipped: 0,
    wrongTotal: 0,
    level: cfg.startLevel,
    maxLevel: cfg.startLevel,
    solvedSinceLevel: 0,
    slips: {},
    result: null,
  };
}

export function buildResult(state: GameState): GameResult {
  const slips = Object.values(state.slips).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  return {
    score: state.score,
    solved: state.barsSolved,
    tidy: state.barsTidy,
    firstTry: state.barsFirstTry,
    wrongChecks: state.wrongTotal,
    skipped: state.barsSkipped,
    bestStreak: state.bestStreak,
    maxLevel: state.maxLevel,
    untimed: state.config.untimed,
    slips,
  };
}

// --- internals ---------------------------------------------------------------------------

function addSlip(slips: Readonly<Record<string, Slip>>, time: TimeSignature, kind: 'short' | 'long' | 'skipped'): Record<string, Slip> {
  const name = timeKey(time);
  const prev = slips[name] ?? { name, time, short: 0, long: 0, skipped: 0, total: 0 };
  return { ...slips, [name]: { ...prev, [kind]: prev[kind] + 1, total: prev.total + 1 } };
}

function finish(state: GameState, events: GameEvent[]): GameState {
  const done: GameState = { ...state, phase: 'finished', roundLeftMs: state.roundLeftMs === null ? null : Math.max(0, state.roundLeftMs), revealLeftMs: null };
  const result = buildResult(done);
  events.push({ type: 'finished', result });
  return { ...done, result };
}

const barsDone = (s: GameState) => s.barsSolved + s.barsSkipped;

function moveOn(state: GameState, events: GameEvent[]): GameState {
  if (state.config.untimed && barsDone(state) >= state.config.untimedBars) return finish(state, events);
  const number = state.barNumber + 1;
  const next: GameState = {
    ...state,
    phase: 'building',
    challenge: generateChallenge(state.family, state.level, state.rng, timeKey(state.challenge.time)),
    barNumber: number,
    added: [],
    wrongChecks: 0,
    feedback: null,
    solved: null,
    revealLeftMs: null,
  };
  events.push({ type: 'bar', number });
  return next;
}

// --- public steps --------------------------------------------------------------------------

/** Advance the clocks. Does nothing in untimed mode or once finished. */
export function tick(state: GameState, dtMs: number): Step {
  const events: GameEvent[] = [];
  if (state.phase === 'finished' || state.config.untimed || !(dtMs > 0)) return { state, events };
  const roundLeft = (state.roundLeftMs ?? 0) - dtMs;
  if (roundLeft <= EPS) return { state: finish({ ...state, roundLeftMs: 0 }, events), events };
  let s: GameState = { ...state, roundLeftMs: roundLeft };
  if (s.phase === 'solved' && s.revealLeftMs !== null) {
    const left = s.revealLeftMs - dtMs;
    s = left <= EPS ? moveOn(s, events) : { ...s, revealLeftMs: left };
  }
  return { state: s, events };
}

/** Adds the tile with this id to the end of the bar. Ignored unless the bar is open and not full of tiles. */
export function add(state: GameState, id: string): Step {
  const tile = state.challenge.tiles.find((t) => t.id === id);
  if (state.phase !== 'building' || !tile || state.added.length >= MAX_ADDED) return { state, events: [] };
  return { state: { ...state, added: [...state.added, tile], feedback: null }, events: [{ type: 'added', tile }] };
}

/** Takes the last added tile off. */
export function undo(state: GameState): Step {
  const tile = state.added[state.added.length - 1];
  if (state.phase !== 'building' || !tile) return { state, events: [] };
  return { state: { ...state, added: state.added.slice(0, -1), feedback: null }, events: [{ type: 'undone', tile }] };
}

/** Takes every added tile off. */
export function clear(state: GameState): Step {
  if (state.phase !== 'building' || state.added.length === 0) return { state, events: [] };
  return { state: { ...state, added: [], feedback: null }, events: [{ type: 'cleared' }] };
}

/** The learner says the bar is done. */
export function check(state: GameState): Step {
  const events: GameEvent[] = [];
  if (state.phase !== 'building' || state.added.length === 0) return { state, events };
  const time = state.challenge.time;
  const bar = barOfState(state);
  const verdict = rhythm.checkBarLength(bar, time);

  if (verdict.status !== 'complete') {
    const kind = verdict.status === 'short' ? 'short' : 'long';
    events.push({ type: kind, difference: verdict.difference });
    return {
      state: {
        ...state,
        wrongChecks: state.wrongChecks + 1,
        wrongTotal: state.wrongTotal + 1,
        streak: 0,
        feedback: { kind, difference: verdict.difference },
        slips: addSlip(state.slips, time, kind),
      },
      events,
    };
  }

  const problems = tidyProblems(bar, time);
  const firstTry = state.wrongChecks === 0 ? FIRST_TRY_BONUS : 0;
  const tidy = problems.length === 0 ? TIDY_BONUS : 0;
  const multiplier = multiplierForStreak(state.streak);
  const info: SolvedInfo = { base: BASE_POINTS, firstTry, tidy, multiplier, points: (BASE_POINTS + firstTry + tidy) * multiplier, problems };
  const streak = state.streak + 1;
  events.push({ type: 'solved', info, streak });
  let level = state.level;
  let solvedSinceLevel = state.solvedSinceLevel + 1;
  if (solvedSinceLevel >= LEVEL_UP_BARS && level < MAX_LEVEL) {
    level += 1;
    solvedSinceLevel = 0;
    events.push({ type: 'levelUp', level });
  }
  return {
    state: {
      ...state,
      phase: 'solved',
      feedback: null,
      solved: info,
      revealLeftMs: state.config.untimed ? null : REVEAL_MS,
      score: state.score + info.points,
      streak,
      bestStreak: Math.max(state.bestStreak, streak),
      barsSolved: state.barsSolved + 1,
      barsTidy: state.barsTidy + (tidy > 0 ? 1 : 0),
      barsFirstTry: state.barsFirstTry + (firstTry > 0 ? 1 : 0),
      level,
      maxLevel: Math.max(state.maxLevel, level),
      solvedSinceLevel,
    },
    events,
  };
}

/** Gives the bar up: the streak resets and the next bar comes. */
export function skip(state: GameState): Step {
  const events: GameEvent[] = [];
  if (state.phase !== 'building') return { state, events };
  events.push({ type: 'skipped' });
  const skipped: GameState = {
    ...state,
    streak: 0,
    barsSkipped: state.barsSkipped + 1,
    slips: addSlip(state.slips, state.challenge.time, 'skipped'),
  };
  return { state: moveOn(skipped, events), events };
}

/** Leave the solved view now (the learner pressed Next, or an untimed round is waiting for them). */
export function next(state: GameState): Step {
  const events: GameEvent[] = [];
  if (state.phase !== 'solved') return { state, events };
  return { state: moveOn(state, events), events };
}

/** Length of the bar so far. */
export const barLengthSoFar = (state: GameState): Fraction => lengthOf(barOfState(state).events);
