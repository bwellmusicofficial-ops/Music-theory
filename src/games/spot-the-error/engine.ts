/**
 * Spot the Error: pure game engine.
 *
 * No React, no timers, no DOM. Time only moves when the caller passes `dtMs` to `tick`. Randomness only comes from
 * the injected `Rng`. Every step returns `{ state, events }` and never mutates its input (the Rng held in the state
 * is the one stateful part). Games do not feed the mastery model (owner ruling 26): nothing here records an attempt.
 *
 * Rules, with the numbers a test can check by hand:
 *
 * - A round is `passages` passages (10). Each has one mistake, made and checked by the engine (see `generate.ts`).
 * - Timed: each passage has its own time bar, `passageMs(level)`: 30 s at level 1 down to 16 s at level 5.
 *   Untimed: no bar.
 * - A tap on the mistake finds it: `(10 + firstTry + speedBonus) * multiplier`. `firstTry` is 5 when no wrong tap
 *   came first. `speedBonus = floor(10 * timeLeft / total)` (0 untimed). `multiplier = min(3, 1 + floor(streak / 3))`
 *   with the streak before this passage.
 * - A tap elsewhere is wrong: the streak resets and the learner tries again. The second wrong tap gives the passage
 *   up (`missed`). Running out of time gives it up too (`timeout`). Either way the mistake is shown and explained.
 * - After a find, a timed round moves on by itself after `REVEAL_MS` (4.5 s); after a miss or timeout, and always in an
 *   untimed round, the learner presses Next. The clock stops while a passage is being explained.
 * - Level (1 to 5) rises after every 3 passages found at a level; it never falls.
 */
import type { Rng } from '@/engine/types';
import { createRng } from '@/engine/rng';
import { DEFAULT_DECK, deckOf, ERROR_KINDS, type DeckId, type ErrorKind } from './decks';
import { generateItem, type Item } from './generate';

export interface SpotConfig {
  deck: DeckId;
  untimed: boolean;
  passages: number;
  startLevel: number;
  /** Test hook: a fixed time on the bar for every passage, in ms. */
  passageMs?: number;
}

export const DEFAULT_CONFIG: SpotConfig = { deck: DEFAULT_DECK, untimed: false, passages: 10, startLevel: 1 };

export const MIN_LEVEL = 1;
export const MAX_LEVEL = 5;
export const BASE_POINTS = 10;
export const FIRST_TRY_BONUS = 5;
export const MAX_SPEED_BONUS = 10;
export const STREAK_STEP = 3;
export const MAX_MULTIPLIER = 3;
export const LEVEL_UP_FOUND = 3;
export const MAX_WRONG_TAPS = 2;
export const REVEAL_MS = 4500;
const EPS = 1e-9;
const PASSAGE_MS: readonly number[] = [30000, 26000, 22000, 19000, 16000];

export const clampLevel = (level: number): number => Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, Math.round(level)));
export const passageMs = (level: number): number => PASSAGE_MS[clampLevel(level) - 1] as number;
export const multiplierForStreak = (streak: number): number => Math.min(MAX_MULTIPLIER, 1 + Math.floor(Math.max(0, streak) / STREAK_STEP));

export function resolveConfig(partial?: Partial<SpotConfig>): SpotConfig {
  const clean = Object.fromEntries(Object.entries(partial ?? {}).filter(([, v]) => v !== undefined)) as Partial<SpotConfig>;
  const merged = { ...DEFAULT_CONFIG, ...clean };
  return {
    ...merged,
    deck: deckOf(merged.deck).id,
    passages: merged.passages >= 1 ? Math.floor(merged.passages) : DEFAULT_CONFIG.passages,
    startLevel: clampLevel(merged.startLevel),
  };
}

/** What the learner tapped: a note or rest (any of a bar's notes for a bar-level mistake), or the key signature. */
export type Tap = { type: 'event'; bar: number; event: number } | { type: 'key-signature' };

/** True when the tap finds the mistake: the right bar for a bar-level mistake, the right note for a note-level one. */
export function isHit(item: Item, tap: Tap): boolean {
  const target = item.target;
  if (target.type === 'key-signature') return tap.type === 'key-signature';
  if (tap.type !== 'event') return false;
  if (target.type === 'bar') return tap.bar === target.bar;
  return tap.bar === target.bar && tap.event === target.event;
}

export interface KindStat {
  kind: ErrorKind;
  found: number;
  missed: number;
}

export interface GameResult {
  score: number;
  found: number;
  missed: number;
  timedOut: number;
  /** found / passages played, 0 when none. */
  accuracy: number;
  bestStreak: number;
  maxLevel: number;
  untimed: boolean;
  deck: DeckId;
  /** Kinds missed or timed out, most first, ties by kind order. */
  slips: KindStat[];
}

export type Outcome = 'found' | 'missed' | 'timeout';

export type GameEvent =
  | { type: 'found'; points: number; speedBonus: number; firstTry: number; multiplier: number; streak: number }
  | { type: 'wrong'; tap: Tap; triesLeft: number }
  | { type: 'missed' }
  | { type: 'timeout' }
  | { type: 'levelUp'; level: number }
  | { type: 'passage'; number: number }
  | { type: 'finished'; result: GameResult };

export interface GameState {
  readonly config: SpotConfig;
  readonly rng: Rng;
  readonly phase: 'asking' | 'reveal' | 'finished';
  readonly item: Item;
  /** 1-based number of the passage on show. */
  readonly number: number;
  readonly level: number;
  readonly totalMs: number | null;
  readonly leftMs: number | null;
  /** Wrong taps on this passage, in order. */
  readonly wrongTaps: readonly Tap[];
  readonly outcome: Outcome | null;
  /** Points earned by this passage, once found. */
  readonly points: number;
  readonly revealLeftMs: number | null;
  readonly score: number;
  readonly streak: number;
  readonly bestStreak: number;
  readonly found: number;
  readonly missed: number;
  readonly timedOut: number;
  readonly foundSinceLevel: number;
  readonly maxLevel: number;
  readonly stats: Readonly<Partial<Record<ErrorKind, KindStat>>>;
  readonly result: GameResult | null;
}

export interface Step {
  state: GameState;
  events: GameEvent[];
}

export function createGame(config: Partial<SpotConfig> | SpotConfig, rng: Rng = createRng(Date.now())): GameState {
  const cfg = resolveConfig(config);
  const total = cfg.untimed ? null : (cfg.passageMs ?? passageMs(cfg.startLevel));
  return {
    config: cfg,
    rng,
    phase: 'asking',
    item: generateItem(cfg.deck, rng),
    number: 1,
    level: cfg.startLevel,
    totalMs: total,
    leftMs: total,
    wrongTaps: [],
    outcome: null,
    points: 0,
    revealLeftMs: null,
    score: 0,
    streak: 0,
    bestStreak: 0,
    found: 0,
    missed: 0,
    timedOut: 0,
    foundSinceLevel: 0,
    maxLevel: cfg.startLevel,
    stats: {},
    result: null,
  };
}

export function buildResult(state: GameState): GameResult {
  const slips = ERROR_KINDS.flatMap((k) => {
    const s = state.stats[k];
    return s && s.missed > 0 ? [s] : [];
  }).sort((a, b) => b.missed - a.missed || ERROR_KINDS.indexOf(a.kind) - ERROR_KINDS.indexOf(b.kind));
  const played = state.found + state.missed + state.timedOut;
  return {
    score: state.score,
    found: state.found,
    missed: state.missed,
    timedOut: state.timedOut,
    accuracy: played === 0 ? 0 : state.found / played,
    bestStreak: state.bestStreak,
    maxLevel: state.maxLevel,
    untimed: state.config.untimed,
    deck: state.config.deck,
    slips,
  };
}

function withStat(state: GameState, found: boolean): GameState['stats'] {
  const kind = state.item.kind;
  const prev = state.stats[kind] ?? { kind, found: 0, missed: 0 };
  return { ...state.stats, [kind]: { ...prev, found: prev.found + (found ? 1 : 0), missed: prev.missed + (found ? 0 : 1) } };
}

function finish(state: GameState, events: GameEvent[]): GameState {
  const done: GameState = { ...state, phase: 'finished', leftMs: null, revealLeftMs: null };
  const result = buildResult(done);
  events.push({ type: 'finished', result });
  return { ...done, result };
}

function moveOn(state: GameState, events: GameEvent[]): GameState {
  if (state.number >= state.config.passages) return finish(state, events);
  const number = state.number + 1;
  const total = state.config.untimed ? null : (state.config.passageMs ?? passageMs(state.level));
  events.push({ type: 'passage', number });
  return {
    ...state,
    phase: 'asking',
    item: generateItem(state.config.deck, state.rng, state.item.kind),
    number,
    totalMs: total,
    leftMs: total,
    wrongTaps: [],
    outcome: null,
    points: 0,
    revealLeftMs: null,
  };
}

/** Advance the clock. Only a passage being asked runs a clock (and only in a timed round); a reveal counts down to moving on. */
export function tick(state: GameState, dtMs: number): Step {
  const events: GameEvent[] = [];
  if (!(dtMs > 0) || state.phase === 'finished') return { state, events };
  if (state.phase === 'reveal') {
    if (state.revealLeftMs === null) return { state, events };
    const left = state.revealLeftMs - dtMs;
    return { state: left <= EPS ? moveOn(state, events) : { ...state, revealLeftMs: left }, events };
  }
  if (state.leftMs === null) return { state, events };
  const left = state.leftMs - dtMs;
  if (left > EPS) return { state: { ...state, leftMs: left }, events };
  events.push({ type: 'timeout' });
  return {
    state: {
      ...state,
      phase: 'reveal',
      leftMs: 0,
      outcome: 'timeout',
      streak: 0,
      timedOut: state.timedOut + 1,
      stats: withStat(state, false),
      revealLeftMs: null,
    },
    events,
  };
}

/** The learner tapped something. */
export function tap(state: GameState, at: Tap): Step {
  const events: GameEvent[] = [];
  if (state.phase !== 'asking') return { state, events };
  if (isHit(state.item, at)) {
    const firstTry = state.wrongTaps.length === 0 ? FIRST_TRY_BONUS : 0;
    const speedBonus = state.totalMs && state.leftMs !== null ? Math.floor((MAX_SPEED_BONUS * state.leftMs) / state.totalMs) : 0;
    const multiplier = multiplierForStreak(state.streak);
    const points = (BASE_POINTS + firstTry + speedBonus) * multiplier;
    const streak = state.streak + 1;
    events.push({ type: 'found', points, speedBonus, firstTry, multiplier, streak });
    let level = state.level;
    let foundSinceLevel = state.foundSinceLevel + 1;
    if (foundSinceLevel >= LEVEL_UP_FOUND && level < MAX_LEVEL) {
      level += 1;
      foundSinceLevel = 0;
      events.push({ type: 'levelUp', level });
    }
    return {
      state: {
        ...state,
        phase: 'reveal',
        outcome: 'found',
        points,
        score: state.score + points,
        streak,
        bestStreak: Math.max(state.bestStreak, streak),
        found: state.found + 1,
        level,
        maxLevel: Math.max(state.maxLevel, level),
        foundSinceLevel,
        stats: withStat(state, true),
        revealLeftMs: state.config.untimed ? null : REVEAL_MS,
      },
      events,
    };
  }
  const wrongTaps = [...state.wrongTaps, at];
  const triesLeft = MAX_WRONG_TAPS - wrongTaps.length;
  events.push({ type: 'wrong', tap: at, triesLeft });
  if (triesLeft > 0) return { state: { ...state, wrongTaps, streak: 0 }, events };
  events.push({ type: 'missed' });
  return {
    state: { ...state, phase: 'reveal', outcome: 'missed', wrongTaps, streak: 0, missed: state.missed + 1, stats: withStat(state, false), revealLeftMs: null },
    events,
  };
}

/** The learner asks to be shown: the passage counts as missed. */
export function giveUp(state: GameState): Step {
  const events: GameEvent[] = [{ type: 'missed' }];
  if (state.phase !== 'asking') return { state, events: [] };
  return {
    state: { ...state, phase: 'reveal', outcome: 'missed', streak: 0, missed: state.missed + 1, stats: withStat(state, false), revealLeftMs: null },
    events,
  };
}

/** Leave the explanation (the learner pressed Next). */
export function next(state: GameState): Step {
  const events: GameEvent[] = [];
  if (state.phase !== 'reveal') return { state, events };
  return { state: moveOn(state, events), events };
}
