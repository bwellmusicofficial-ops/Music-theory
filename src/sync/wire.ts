/**
 * The shape of progress on the wire between the browser and /api/account/progress/*, and the
 * validators both sides use. Every limit here mirrors a check in supabase/migrations/0001_init.sql
 * (enum values, id patterns, ranges), so a row the route accepts is a row the database accepts.
 * No account strings or paths in this file: the browser's normal (switch off) bundle may import it.
 */
import { z } from 'zod';
import { GRADES, STEP_ORDER } from '@/lesson/schema';

export const LESSON_STATES = ['not-started', 'in-progress', 'complete', 'mastered'] as const;

/**
 * The question types the database `question_type` enum holds: 0001's nine plus the four that 0003
 * added (applied to the real project by the owner on 23 Nov 2026). `src/db/progress-sql.test.ts`
 * fails if the enum and this list ever disagree.
 */
export const DB_QUESTION_TYPES = [
  'note-on-stave',
  'play-keyboard',
  'tap-rhythm',
  'by-ear',
  'complete-bar',
  'spot-mistake',
  'ordering',
  'multiple-choice',
  'match-up',
  'place-bar-lines',
  'fix-beaming',
  'write-key-signature',
  'find-in-passage',
] as const;

/**
 * Question types the app has but the live database `question_type` enum does not hold yet, because the owner has
 * not applied the migration that adds them. An attempt at one of these is not queued, not sent in a guest merge and
 * not accepted by the routes (`attemptWireSchema` only takes DB_QUESTION_TYPES), so it stays on the device with the
 * rest of the learner's local progress and nothing is lost or errors. To release one: apply its migration (0006 for
 * 'place-notes'), then move the id from this list to DB_QUESTION_TYPES. `src/db/progress-sql.test.ts` fails unless
 * the two lists together are exactly the app's QUESTION_TYPES and the test database (which applies 0006) holds them.
 */
export const PENDING_DB_QUESTION_TYPES = ['place-notes'] as const;

/**
 * Kinds of progress the account database can hold. `checkpoint` (the mastery checkpoint, docs/mastery-and-retention.md
 * 8) needs migration 0007. While it is in PENDING_DB_SYNC_KINDS the app keeps checkpoints on the device only: the
 * engine queues none, the routes neither read nor write the table, and the snapshot has no `checkpoint` field. To
 * release it: apply supabase/migrations/0007_mastery.sql, then move 'checkpoint' from PENDING_DB_SYNC_KINDS to
 * DB_SYNC_KINDS. `src/db/mastery-migration.test.ts` fails unless the two lists together are every kind.
 */
export const DB_SYNC_KINDS = ['lessons', 'attempts', 'games', 'mocks'] as const;
export const PENDING_DB_SYNC_KINDS = ['checkpoint'] as const;
export const ALL_SYNC_KINDS = ['lessons', 'attempts', 'games', 'mocks', 'checkpoint'] as const;
/** True once 'checkpoint' is in DB_SYNC_KINDS (0007 applied). The default for the engine and the routes. */
export const CHECKPOINT_SYNC: boolean = (DB_SYNC_KINDS as readonly string[]).includes('checkpoint');

/** Per-request bounds. The sync route takes small batches; guest merge takes what the database function allows. */
export const LIMITS = {
  syncLessons: 100,
  syncAttempts: 200,
  syncGames: 20,
  syncMocks: 20,
  mergeLessons: 500,
  mergeAttempts: 5000,
  snapshotAttempts: 1000,
} as const;

const MIN_AT = Date.parse('2020-01-01T00:00:00Z');
const DAY_MS = 86_400_000;

const kebab = z
  .string()
  .max(100)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const skill = z
  .string()
  .max(100)
  .regex(/^[a-z0-9-]+(\.[a-z0-9-]+){1,3}$/);
const fraction = z.number().min(0).max(1);

export const lessonWireSchema = z.object({
  lessonId: kebab,
  state: z.enum(LESSON_STATES),
  step: z.enum(STEP_ORDER),
  questionIndex: z.number().int().min(0).max(1000),
  bestScore: fraction.nullable(),
});
export type LessonWire = z.infer<typeof lessonWireSchema>;

/** ISO 8601 with a zone, between 2020-01-01 and a day from now (the same bounds merge_guest_progress applies). */
const isoAt = (now: () => number) =>
  z
    .string()
    .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?(Z|[+-][0-9]{2}:[0-9]{2})$/)
    .refine((s) => {
      const t = Date.parse(s);
      return Number.isFinite(t) && t >= MIN_AT && t <= now() + DAY_MS;
    });

export function attemptWireSchema(now: () => number = Date.now) {
  return z.object({
    lessonId: kebab,
    step: z.enum(STEP_ORDER),
    questionId: kebab,
    skill,
    type: z.enum(DB_QUESTION_TYPES),
    correct: z.boolean(),
    score: fraction,
    msTaken: z.number().int().min(0).max(3_600_000),
    seed: z
      .number()
      .int()
      .refine((n) => Math.abs(n) < 1e15)
      .optional(),
    at: isoAt(now),
  });
}
export type AttemptWire = z.infer<ReturnType<typeof attemptWireSchema>>;

export const GAME_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const gameWireSchema = z.object({
  gameId: z.string().max(50).regex(GAME_ID),
  score: z.number().int().min(0).max(1_000_000),
});
export type GameWire = z.infer<typeof gameWireSchema>;

const breakdownSchema = z
  .record(z.string().max(60).regex(/^[a-z0-9-]+(\.[a-z0-9-]+){0,3}$/), fraction)
  .refine((b) => Object.keys(b).length <= 60 && JSON.stringify(b).length <= 4096);
export const mockWireSchema = z.object({
  grade: z.enum(GRADES),
  score: fraction,
  breakdown: breakdownSchema,
});
export type MockWire = z.infer<typeof mockWireSchema>;

// --- mastery checkpoint (0007) ----------------------------------------------------
// The same rules as private.checkpoint_skills_ok and save_my_checkpoint in 0007_mastery.sql, so a checkpoint the
// route accepts is one the database accepts. Times are epoch milliseconds, as on the device.

export const CHECKPOINT_LIMITS = { skills: 1000, skillsBytes: 262_144, badges: 200 } as const;
const MAX_MS = 4_102_444_800_000; // 2100-01-01
const int = (lo: number, hi: number) => z.number().int().min(lo).max(hi);
// Unit badges carry the grade and unit, e.g. `unit:start/pulse` (src/mastery/motivation.ts unitBadge).
export const BADGE_ID = /^[a-z0-9]+(-[a-z0-9]+)*(:[a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)?)?$/;

export const skillStateWireSchema = z
  .object({
    skill,
    halfLifeDays: z.number().min(0.25).max(365),
    accuracy: fraction,
    lastAt: int(0, MAX_MS),
    sessions: int(0, 1_000_000),
    lapses: int(0, 1_000_000),
    masteredAt: int(0, MAX_MS).nullable(),
    source: z.enum(['practice', 'placement']),
  })
  .strict();

export function checkpointWireSchema(now: () => number = Date.now) {
  const notAhead = (ms: number) => ms <= now() + DAY_MS;
  return z
    .object({
      version: z.literal(1),
      settledThrough: int(0, MAX_MS).refine(notAhead),
      skills: z
        .record(skill, skillStateWireSchema)
        .refine((rec) => {
          const entries = Object.entries(rec);
          return (
            entries.length <= CHECKPOINT_LIMITS.skills &&
            entries.every(([k, v]) => k === v.skill) &&
            new TextEncoder().encode(JSON.stringify(rec)).length <= CHECKPOINT_LIMITS.skillsBytes
          );
        }),
      totals: z
        .object({
          xp: int(0, 100_000_000),
          streakDays: int(0, 100_000),
          streakLastDay: int(0, 100_000).nullable(),
          bestStreakDays: int(0, 100_000),
          freezeWeek: int(0, 20_000).nullable().optional(),
          freezeUsed: int(0, 7).optional(),
          goalWeeksMet: int(0, 10_000),
          goalRunWeeks: int(0, 10_000),
          goalLastWeek: int(0, 20_000).nullable(),
          weeklyGoalDays: int(1, 7),
          badges: z.array(z.string().max(60).regex(BADGE_ID)).max(CHECKPOINT_LIMITS.badges),
          placementAt: int(0, MAX_MS).refine(notAhead).nullable(),
        })
        .strict(),
    })
    .strict();
}
export type CheckpointWire = z.infer<ReturnType<typeof checkpointWireSchema>>;

/** The account's checkpoint and its revision (a guest merge says which revision it merged against). */
export interface CheckpointSnapshotWire {
  checkpoint: CheckpointWire;
  revision: number;
}

/** What GET /progress returns. Times are ISO strings. */
export interface SnapshotWire {
  lessons: {
    lessonId: string;
    state: (typeof LESSON_STATES)[number];
    step: (typeof STEP_ORDER)[number];
    questionIndex: number;
    bestScore: number | null;
    updatedAt: string;
  }[];
  attempts: (AttemptWire & { at: string })[];
  /** Best score per game id. */
  games: Record<string, number>;
  mocks: { grade: (typeof GRADES)[number]; score: number; at: string }[];
  /**
   * Only when checkpoint sync is on (0007 applied): the account's checkpoint, or null when it has none. Absent
   * means the server does not sync checkpoints, and the device must leave its own alone.
   */
  checkpoint?: CheckpointSnapshotWire | null;
}

export interface BatchWire {
  lessons: LessonWire[];
  attempts: AttemptWire[];
  games: GameWire[];
  mocks: MockWire[];
  /** The device's latest checkpoint, at most one per request (only when checkpoint sync is on). */
  checkpoint?: CheckpointWire;
}

export interface SkippedCounts {
  lessons: number;
  attempts: number;
  games: number;
  mocks: number;
  /** 1 when a checkpoint was sent and not stored (malformed, or over the write cap: the next sync tries again). */
  checkpoint?: number;
}

/** POST /merge: guest lessons and attempts, and optionally the guest checkpoint already merged with the account's. */
export interface MergeWire {
  lessons: LessonWire[];
  attempts: AttemptWire[];
  checkpoint?: CheckpointWire;
  /** The account checkpoint revision the device merged against (0 when the account had none). */
  baseRevision?: number;
}

/** Keeps the items that pass `schema`; counts the rest. Never throws. */
export function keepValid<T>(schema: z.ZodType<T>, items: readonly unknown[]): { ok: T[]; skipped: number } {
  const ok: T[] = [];
  for (const item of items) {
    const r = schema.safeParse(item);
    if (r.success) ok.push(r.data);
  }
  return { ok, skipped: items.length - ok.length };
}

// --- game ids -------------------------------------------------------------------

/** A stored game id is the game plus its variant, e.g. `key-hunt` + `grade-1:sig-to-key:timed`. */
const COLON = '-colon-';

export function encodeGameId(game: string, variant: string | null): string | null {
  const id = variant === null ? game : `${game}-${variant.replace(/:/g, COLON)}`;
  return id.length <= 50 && GAME_ID.test(id) ? id : null;
}

/** Splits a stored game id back into the game and the variant the device keys its best by. */
export function decodeGameId(id: string, games: readonly string[]): { game: string; variant: string | null } | null {
  for (const g of games) {
    if (id === g) return { game: g, variant: null };
    if (id.startsWith(`${g}-`)) return { game: g, variant: id.slice(g.length + 1).split(COLON).join(':') };
  }
  return null;
}

// --- mock results ---------------------------------------------------------------

/** The mock config id that goes with a grade. Mock tests are named `grade-<n>`. */
export const mockConfigIdFor = (grade: string) => `grade-${grade}`;
export function gradeOfMockConfig(configId: string): (typeof GRADES)[number] | null {
  const m = /^grade-(start|[1-8])$/.exec(configId);
  return m ? (m[1] as (typeof GRADES)[number]) : null;
}
