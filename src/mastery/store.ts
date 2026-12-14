/**
 * The device store for the mastery model (docs/mastery-and-retention.md, 8.1 and 8.2).
 *
 *   mtn:v1:mastery  -> the checkpoint (skill states, totals, settled point, version)
 *   mtn:v1:mix      -> a half-done Daily Mix: { version, day, seed, position, plan }, device only
 *
 * Everything here reads and writes through an injectable `Storage`, never throws (a blocked, full or
 * corrupt store reads as "nothing stored"; failed writes are ignored), checks what it reads with zod, and
 * falls back to rebuilding the checkpoint from the raw answers still held. Time and the day clock are
 * injected; the pure functions never read a clock.
 *
 * Retention (see the report that came with this file):
 * - Settling never deletes an answer. It only folds old answers into the checkpoint.
 * - Answers are removed from the device only by the 2000-answer cap in `lesson/progress/local.ts`, oldest
 *   first, and only after they are settled (`trimAttempts`). The mistake bank needs the last 30 days of
 *   answers, so the cap is the only thing that ever removes them: no age-based trimming on the device.
 * - Settle on open stops at a Monday start so a week is never split by a checkpoint (the weekly goal then
 *   counts exactly), and at least 7 days of answers stay unsettled.
 */

import { z } from 'zod';
import type { AttemptEvent } from '../lesson/contracts';
import { MAX_ATTEMPTS, ATTEMPTS_KEY } from '../lesson/progress/local';
import { MOCK_RESULTS_KEY, parseMockAttempt } from '../mock/store';
import { parseSettings, SETTINGS_KEY } from '../settings/storage';
import { currentModel, emptyCheckpoint, emptyTotals, settle } from './checkpoint';
import { mistakeBank } from './mistakes';
import { attemptTime, runsOf } from './model';
import { foldMotivation } from './motivation';
import { DAY_MS, SETTLE_WINDOW_MS } from './params';
import type {
  AttemptEvent as Attempt,
  Checkpoint,
  DayClock,
  LearnerModel,
  Mistake,
  MixPlan,
  MockEvidenceInput,
  ModelOptions,
  Totals,
} from './types';

export const MASTERY_KEY = 'mtn:v1:mastery';
export const MIX_KEY = 'mtn:v1:mix';

/** Above this many stored answers the cap is enforced even if some answers could not be settled first. */
export const HARD_ATTEMPT_CEILING = Math.round(MAX_ATTEMPTS * 1.25);
/** How many earlier Mondays settle-on-open tries when a session crosses the first one. */
const MONDAY_RETRIES = 4;

// --- the device's day clock ----------------------------------------------------------

/** Local days and Monday-start weeks on this device (same Monday rule as startOfWeek in progress-view). */
export const localDayClock: DayClock = {
  dayIndex: (ms) => Math.floor((ms - new Date(ms).getTimezoneOffset() * 60_000) / DAY_MS),
  weekIndex: (ms) => Math.floor((Math.floor((ms - new Date(ms).getTimezoneOffset() * 60_000) / DAY_MS) + 3) / 7),
};

/** First ms of the local Monday-start week containing `ms`. */
export function weekStartMs(ms: number, clock: DayClock): number {
  const week = clock.weekIndex(ms);
  let lo = Math.floor(ms) - 8 * DAY_MS; // an earlier week
  let hi = Math.floor(ms);
  if (clock.weekIndex(lo) === week) return lo; // clock without a week boundary in range: nothing better to do
  while (hi - lo > 1) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (clock.weekIndex(mid) === week) hi = mid;
    else lo = mid;
  }
  return hi;
}

function isWeekStart(ms: number, clock: DayClock): boolean {
  return clock.weekIndex(ms) !== clock.weekIndex(ms - 1);
}

// --- schemas -------------------------------------------------------------------------

const num = z.number().finite();
const count = z.number().int().min(0).max(1e9);

const skillStateSchema = z.object({
  skill: z.string().min(1),
  halfLifeDays: num.min(0).max(1000),
  accuracy: num.min(0).max(1),
  lastAt: num,
  sessions: count,
  lapses: count,
  masteredAt: num.nullable(),
  source: z.enum(['practice', 'placement']),
});

const totalsSchema = z.object({
  xp: num.min(0),
  streakDays: count,
  streakLastDay: num.nullable(),
  bestStreakDays: count,
  freezeWeek: num.nullable().optional(),
  freezeUsed: count.optional(),
  goalWeeksMet: count,
  goalRunWeeks: count,
  goalLastWeek: num.nullable(),
  weeklyGoalDays: z.number().int().min(1).max(7),
  badges: z.array(z.string()).max(500),
  placementAt: num.nullable(),
});

const checkpointSchema = z.object({
  version: z.literal(1),
  settledThrough: num.min(0),
  skills: z.record(z.string(), skillStateSchema),
  totals: totalsSchema,
});

/** Parses stored checkpoint text. Null when missing, corrupt or the wrong shape. Fields added later get defaults. */
export function parseCheckpoint(raw: string | null): Checkpoint | null {
  if (!raw) return null;
  try {
    const parsed = checkpointSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    const cp = parsed.data;
    for (const [key, s] of Object.entries(cp.skills)) if (key !== s.skill) return null;
    const totals: Totals = { ...emptyTotals(), ...cp.totals, badges: [...new Set(cp.totals.badges)].sort() };
    if (cp.totals.freezeWeek === undefined) delete totals.freezeWeek;
    if (cp.totals.freezeUsed === undefined) delete totals.freezeUsed;
    return { version: 1, settledThrough: cp.settledThrough, skills: { ...cp.skills }, totals };
  } catch {
    return null;
  }
}

const mixItemSchema = z
  .object({
    kind: z.enum(['fixup', 'due', 'weak', 'warmup']),
    skill: z.string(),
    lessonId: z.string(),
    pool: z.enum(['practice', 'challenge']),
    questionId: z.string(),
    generated: z.boolean(),
    step: z.literal('practice'),
    seconds: num,
    question: z.record(z.string(), z.unknown()),
  })
  .passthrough();

const mixPlanSchema = z
  .object({
    status: z.enum(['ready', 'new-learner', 'all-caught-up', 'nothing-available']),
    mode: z.enum(['daily', 'another-round', 'quick-warmup']),
    items: z.array(mixItemSchema).max(200),
    budgetSeconds: num,
    plannedSeconds: num,
    backlog: z.boolean(),
    fixupsOpen: count,
  })
  .passthrough();

const mixEnvelopeSchema = z.object({
  version: z.literal(1),
  /** Local day index the plan was built for. */
  day: num,
  seed: num,
  /** Index of the next item to play; items before it are done. */
  position: count,
  plan: mixPlanSchema,
});

export interface StoredMix {
  day: number;
  seed: number;
  position: number;
  plan: MixPlan;
}

// --- raw storage ---------------------------------------------------------------------

export function defaultStorage(): Storage | undefined {
  try {
    return typeof globalThis.localStorage === 'undefined' ? undefined : globalThis.localStorage;
  } catch {
    return undefined;
  }
}

function get(s: Storage | undefined, key: string): string | null {
  try {
    return s?.getItem(key) ?? null;
  } catch {
    return null;
  }
}
function put(s: Storage | undefined, key: string, value: string): boolean {
  try {
    s?.setItem(key, value);
    return s !== undefined;
  } catch {
    return false;
  }
}
function drop(s: Storage | undefined, key: string): void {
  try {
    s?.removeItem(key);
  } catch {
    /* ignore */
  }
}

function isAttempt(v: unknown): v is AttemptEvent {
  if (typeof v !== 'object' || v === null) return false;
  const a = v as Record<string, unknown>;
  return (
    typeof a.lessonId === 'string' &&
    typeof a.questionId === 'string' &&
    typeof a.skill === 'string' &&
    typeof a.correct === 'boolean' &&
    typeof a.at === 'string'
  );
}

/** Stored answers, oldest first as stored. Rows the model cannot use (no skill, bad time) are left out. */
export function readAttempts(s: Storage | undefined): AttemptEvent[] {
  try {
    const raw = get(s, ATTEMPTS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isAttempt).filter((a) => Number.isFinite(attemptTime(a))) : [];
  } catch {
    return [];
  }
}

/** Stored mock results as model evidence. Results without a mark total (brought from the account) carry no skills. */
export function readMocks(s: Storage | undefined): MockEvidenceInput[] {
  try {
    const raw = get(s, MOCK_RESULTS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: MockEvidenceInput[] = [];
    for (const row of parsed) {
      const m = parseMockAttempt(row);
      const at = m ? Date.parse(m.at) : NaN;
      if (!m || !Number.isFinite(at)) continue;
      const skills = m.skills.filter((k) => k.total > 0).map((k) => ({ skill: k.skill, correct: k.correct, total: k.total }));
      if (skills.length > 0) out.push({ at, skills });
    }
    return out;
  } catch {
    return [];
  }
}

export function readOptions(s: Storage | undefined): ModelOptions {
  return { untimed: parseSettings(get(s, SETTINGS_KEY)).untimed };
}

// --- pure model steps ----------------------------------------------------------------

function windowRuns(attempts: readonly Attempt[], lo: number, hi: number) {
  return runsOf(
    attempts.filter((a) => {
      const t = attemptTime(a);
      return t >= lo && t < hi;
    }),
  );
}

/**
 * `settle` plus the motivation fields: the runs of the same window (old settledThrough up to the new one)
 * are folded into the streak, goal weeks and badges. Unchanged checkpoint (same object) when nothing settles.
 */
export function settleCheckpoint(
  cp: Checkpoint,
  attempts: readonly Attempt[],
  mocks: readonly MockEvidenceInput[],
  before: number,
  opts: ModelOptions,
  clock: DayClock,
): Checkpoint {
  const next = settle(cp, attempts, mocks, before, opts, clock);
  if (next === cp) return cp;
  const runs = windowRuns(attempts, cp.settledThrough, next.settledThrough);
  return { ...next, totals: foldMotivation(next.totals, runs, clock) };
}

/**
 * Settle on open: fold answers older than 7 days, stopping at a Monday start so no week is split.
 * If a session crosses that Monday the next earlier Monday is tried; if none works the checkpoint is left
 * as it was. Opening again with the same inputs changes nothing.
 */
export function settleOnOpen(
  cp: Checkpoint,
  attempts: readonly Attempt[],
  mocks: readonly MockEvidenceInput[],
  now: number,
  opts: ModelOptions,
  clock: DayClock,
): Checkpoint {
  if (!Number.isFinite(now)) return cp;
  let before = weekStartMs(now - SETTLE_WINDOW_MS, clock);
  for (let i = 0; i <= MONDAY_RETRIES; i++) {
    const next = settleCheckpoint(cp, attempts, mocks, before, opts, clock);
    if (next === cp || isWeekStart(next.settledThrough, clock)) return next;
    before = weekStartMs(before - 1, clock);
  }
  return cp;
}

/** The model now: the checkpoint plus every answer up to `now`, with the streak, goal weeks and badges brought up to date. */
export function modelNow(
  cp: Checkpoint,
  attempts: readonly Attempt[],
  mocks: readonly MockEvidenceInput[],
  now: number,
  opts: ModelOptions,
  clock: DayClock,
): LearnerModel {
  const m = currentModel(cp, attempts, mocks, opts, clock, now);
  const runs = windowRuns(attempts, cp.settledThrough, Math.floor(now) + 1);
  return { ...m, totals: foldMotivation(m.totals, runs, clock) };
}

export interface TrimInput {
  /** Stored answers in stored order (oldest first). */
  attempts: readonly Attempt[];
  cap: number;
  checkpoint: Checkpoint;
  mocks: readonly MockEvidenceInput[];
  opts: ModelOptions;
  clock: DayClock;
  /** Defaults to HARD_ATTEMPT_CEILING. */
  hardCeiling?: number;
}

/**
 * Chooses which answers to keep when there are more than `cap`. The oldest overflow is dropped, but only
 * answers the checkpoint already holds: first it settles through the newest answer about to go, and if
 * `settle` cannot reach it (it never cuts a session or a local day) the unsettled answers stay, so the
 * list can briefly exceed the cap. Past the hard ceiling the oldest go anyway. Returns the answers to keep
 * (stored order) and the checkpoint to store.
 */
export function trimAttempts(input: TrimInput): { kept: Attempt[]; checkpoint: Checkpoint } {
  const { attempts, cap, mocks, opts, clock } = input;
  const ceiling = Math.max(cap, input.hardCeiling ?? HARD_ATTEMPT_CEILING);
  const over = attempts.length - cap;
  if (over <= 0) return { kept: [...attempts], checkpoint: input.checkpoint };

  const order = attempts
    .map((a, i) => ({ i, t: attemptTime(a) }))
    .sort((x, y) => (Number.isFinite(x.t) ? x.t : -Infinity) - (Number.isFinite(y.t) ? y.t : -Infinity) || x.i - y.i);
  const oldest = order.slice(0, over);
  let newestDropped = -Infinity;
  for (const o of oldest) if (Number.isFinite(o.t)) newestDropped = Math.max(newestDropped, o.t);

  const cp = Number.isFinite(newestDropped)
    ? settleCheckpoint(input.checkpoint, attempts, mocks, newestDropped + 1, opts, clock)
    : input.checkpoint;
  const droppable = oldest.filter((o) => !Number.isFinite(o.t) || o.t < cp.settledThrough);
  const dropped = new Set(droppable.map((o) => o.i));
  // Hard ceiling: if settling could not make room, the oldest still go.
  for (const o of order) {
    if (attempts.length - dropped.size <= ceiling) break;
    dropped.add(o.i);
  }
  return { kept: attempts.filter((_, i) => !dropped.has(i)), checkpoint: cp };
}

// --- the store -----------------------------------------------------------------------

export interface MasteryStoreOptions {
  storage?: Storage;
  clock?: DayClock;
}

export interface OpenResult {
  checkpoint: Checkpoint;
  model: LearnerModel;
  mistakes: Mistake[];
  attempts: AttemptEvent[];
  opts: ModelOptions;
  /** The stored checkpoint was missing or unreadable and was rebuilt from the answers held. */
  rebuilt: boolean;
  now: number;
}

export interface MasteryStore {
  readCheckpoint(): Checkpoint | null;
  writeCheckpoint(cp: Checkpoint): void;
  /** Reads, settles, saves (only if changed) and returns the model. Never throws. */
  open(now: number): OpenResult;
  readMix(today: number): StoredMix | null;
  writeMix(mix: StoredMix): void;
  clearMix(): void;
  /** For `setAttemptTrimmer`: settles before dropping and stores the checkpoint. */
  trimmer(): (all: AttemptEvent[], cap: number, storage?: Storage) => AttemptEvent[];
}

export function createMasteryStore(options: MasteryStoreOptions = {}): MasteryStore {
  const backing = options.storage ?? defaultStorage();
  const clock = options.clock ?? localDayClock;

  function readCheckpoint(): Checkpoint | null {
    return parseCheckpoint(get(backing, MASTERY_KEY));
  }
  function writeCheckpoint(cp: Checkpoint): void {
    const text = JSON.stringify(cp);
    if (get(backing, MASTERY_KEY) !== text) put(backing, MASTERY_KEY, text);
  }

  function open(now: number): OpenResult {
    const attempts = readAttempts(backing);
    const mocks = readMocks(backing);
    const opts = readOptions(backing);
    const stored = readCheckpoint();
    const rebuilt = stored === null && get(backing, MASTERY_KEY) !== null;
    let cp = stored ?? emptyCheckpoint();
    try {
      cp = settleOnOpen(cp, attempts, mocks, now, opts, clock);
      if (cp !== stored && (stored !== null || Object.keys(cp.skills).length > 0 || cp.totals.xp > 0)) writeCheckpoint(cp);
    } catch {
      /* a model problem must not reach the UI: fall through with what we have */
    }
    let model: LearnerModel;
    let mistakes: Mistake[] = [];
    try {
      model = modelNow(cp, attempts, mocks, now, opts, clock);
    } catch {
      model = { skills: {}, totals: emptyTotals(), settledThrough: 0 };
    }
    try {
      mistakes = mistakeBank(attempts, clock, now, opts);
    } catch {
      mistakes = [];
    }
    return { checkpoint: cp, model, mistakes, attempts, opts, rebuilt, now };
  }

  function readMix(today: number): StoredMix | null {
    const raw = get(backing, MIX_KEY);
    if (!raw) return null;
    try {
      const parsed = mixEnvelopeSchema.safeParse(JSON.parse(raw));
      if (!parsed.success || parsed.data.day !== today || parsed.data.position > parsed.data.plan.items.length) {
        drop(backing, MIX_KEY);
        return null;
      }
      const { day, seed, position, plan } = parsed.data;
      return { day, seed, position, plan: plan as unknown as MixPlan };
    } catch {
      drop(backing, MIX_KEY);
      return null;
    }
  }
  function writeMix(mix: StoredMix): void {
    put(backing, MIX_KEY, JSON.stringify({ version: 1, ...mix }));
  }
  function clearMix(): void {
    drop(backing, MIX_KEY);
  }

  function trimmer() {
    return (all: AttemptEvent[], cap: number, storage?: Storage): AttemptEvent[] => {
      const s = storage ?? backing;
      if (all.length <= cap) return all;
      try {
        const cp = parseCheckpoint(get(s, MASTERY_KEY)) ?? emptyCheckpoint();
        // The answers on the device may be more than the list being trimmed (the new one is not stored yet): use the list.
        const result = trimAttempts({
          attempts: all,
          cap,
          checkpoint: cp,
          mocks: readMocks(s),
          opts: readOptions(s),
          clock,
        });
        if (result.checkpoint !== cp) put(s, MASTERY_KEY, JSON.stringify(result.checkpoint));
        return result.kept;
      } catch {
        return all.slice(-cap);
      }
    };
  }

  return { readCheckpoint, writeCheckpoint, open, readMix, writeMix, clearMix, trimmer };
}
