export { SpotTheError, variantOf, type SpotTheErrorProps } from './spot-the-error';
export {
  createGame,
  DEFAULT_CONFIG,
  giveUp,
  isHit,
  multiplierForStreak,
  next,
  passageMs,
  resolveConfig,
  tap,
  tick,
  type GameEvent,
  type GameResult,
  type GameState,
  type SpotConfig,
  type Step,
  type Tap,
} from './engine';
export { DECKS, deckOf, ERROR_KINDS, KIND_LABELS, type Deck, type DeckId, type ErrorKind } from './decks';
export { generateItem, type Item, type Target } from './generate';
export { findProblems, type Claim, type Problem } from './detect';
