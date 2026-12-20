/**
 * Storage keys of the placement test (docs/mastery-and-retention.md, section 7). Both are progress keys: signing out
 * or clearing the device removes them (`PROGRESS_STORAGE_KEYS` in src/sync/local-cache.ts lists them).
 *
 *   mtn:v1:placement       -> a test in progress: { version, setup, answers }. Removed when the result is saved.
 *   mtn:v1:placement-card  -> "1" once the learner has dismissed the offer cards (or said they are new).
 *
 * This file imports nothing, so the cards on the home page and /learn can read the keys without the test's code.
 */
export const PLACEMENT_KEY = 'mtn:v1:placement';
export const PLACEMENT_CARD_KEY = 'mtn:v1:placement-card';
/** The checkpoint key (`MASTERY_KEY` in src/mastery/store.ts; a test there keeps the two equal). */
export const CHECKPOINT_KEY = 'mtn:v1:mastery';
