import { accountsEnabled } from './enabled';
import { fail, json, rateLimited, readBody, sameSite, type LoadDeps } from './handlers';
import { isKnownGameId, knownLessonIds } from './known-ids.server';
import { MERGE_REQUESTS_PER_HOUR, SYNC_REQUESTS_PER_HOUR } from './throttle';
import { RateLimitedError, RejectedError, type ProgressStore } from './progress/types';
import {
  CHECKPOINT_SYNC, LIMITS, attemptWireSchema, checkpointWireSchema, gameWireSchema, keepValid, lessonWireSchema, mockWireSchema,
  type CheckpointWire, type SkippedCounts,
} from '@/sync/wire';

/**
 * Request handling for /api/account/progress/*, kept apart from Next so it can be tested with plain `Request`
 * objects and the memory backend (like ./handlers.ts, whose rules it shares: 404 when the switch is off,
 * cross-site posts refused, small JSON bodies, nothing cached, a fixed error on a fault).
 *
 * Who is writing comes only from the session cookie. No request body ever names a user.
 */

const SYNC_BODY_CHARS = 512 * 1024;
/** 5000 attempts are about 1.3 MB of JSON; the database refuses a merge over 2 MiB (0005), so refuse earlier here. */
const MERGE_BODY_CHARS = 2 * 1024 * 1024;
/** With checkpoint sync on, room for one checkpoint as well (0007 takes at most 320 KiB). */
const MERGE_CHECKPOINT_CHARS = 330 * 1024;

/**
 * Whether the routes read and write the mastery checkpoint. Off until migration 0007 is applied (see
 * PENDING_DB_SYNC_KINDS in src/sync/wire.ts); while off the routes never touch the table, the snapshot has no
 * `checkpoint` field and a checkpoint in a request is ignored. Tests turn it on.
 */
export interface ProgressRouteOptions {
  checkpoints?: boolean;
}

const notSignedIn = () => fail(401, 'not-signed-in');

/** Signed-in store, or the response to send instead. */
async function withStore(
  req: Request,
  load: LoadDeps,
  run: (store: ProgressStore) => Promise<Response>,
  /** Writes are limited per learner: the request is counted BEFORE its body is read, so a flood of junk, duplicates
   *  or invalid items costs the same as real work. `GET` passes none. */
  limit?: { kind: 'sync' | 'merge'; perHour: number },
): Promise<Response> {
  if (!accountsEnabled()) return new Response(null, { status: 404 });
  try {
    const { backend, jar } = await load();
    const store = await backend.progress(jar);
    if (!store) return notSignedIn();
    if (limit) {
      const wait = await backend.throttle.hit(`${limit.kind}:user:${store.userId}`, limit.perHour);
      if (wait > 0) return rateLimited(wait);
    }
    return await run(store);
  } catch (err) {
    if (err instanceof RateLimitedError) {
      return json({ error: 'rate-limited', retryAfterSeconds: err.retryAfterSeconds }, 429, { 'retry-after': String(err.retryAfterSeconds) });
    }
    console.error('[accounts] progress request failed:', err instanceof Error ? err.message : 'unknown error');
    return fail(500, 'server-error');
  }
}

type Section = 'lessons' | 'attempts' | 'games' | 'mocks';

/** Keeps lessons whose id is a real lesson; the rest count as skipped. */
function onlyKnownLessons<T extends { lessonId: string }>(r: { ok: T[]; skipped: number }): { ok: T[]; skipped: number } {
  const known = knownLessonIds();
  const ok = r.ok.filter((l) => known.has(l.lessonId));
  return { ok, skipped: r.skipped + (r.ok.length - ok.length) };
}
const onlyKnownAttempts = onlyKnownLessons;

/** A section that may be absent, must be an array, and must fit the limit. Null means the request is malformed. */
function section(body: Record<string, unknown>, key: Section, max: number): unknown[] | null {
  const v = body[key];
  if (v === undefined) return [];
  return Array.isArray(v) && v.length <= max ? v : null;
}

/** GET /api/account/progress -> the snapshot */
export function handleProgressGet(req: Request, load: LoadDeps, opts: ProgressRouteOptions = {}): Promise<Response> {
  const checkpoints = opts.checkpoints ?? CHECKPOINT_SYNC;
  return withStore(req, load, async (store) => {
    const snapshot = await store.snapshot();
    return json(checkpoints ? { ...snapshot, checkpoint: await store.checkpoint() } : snapshot);
  });
}

/** A checkpoint field: absent, valid, or invalid (null). */
function readCheckpoint(v: unknown): CheckpointWire | undefined | null {
  if (v === undefined) return undefined;
  const r = checkpointWireSchema().safeParse(v);
  return r.success ? r.data : null;
}

/**
 * POST /api/account/progress/sync  { lessons?, attempts?, games?, mocks? } -> { ok, skipped }
 * Items that fail validation are counted and left out, never fatal: one bad item must not block the queue.
 */
export function handleProgressSync(req: Request, load: LoadDeps, opts: ProgressRouteOptions = {}): Promise<Response> {
  const checkpoints = opts.checkpoints ?? CHECKPOINT_SYNC;
  if (!accountsEnabled()) return Promise.resolve(new Response(null, { status: 404 }));
  if (!sameSite(req)) return Promise.resolve(fail(403, 'forbidden'));
  return withStore(req, load, async (store) => {
    const body = await readBody(req, SYNC_BODY_CHARS);
    if (body instanceof Response) return body;
    const raw = {
      lessons: section(body, 'lessons', LIMITS.syncLessons),
      attempts: section(body, 'attempts', LIMITS.syncAttempts),
      games: section(body, 'games', LIMITS.syncGames),
      mocks: section(body, 'mocks', LIMITS.syncMocks),
    };
    if (Object.values(raw).some((v) => v === null)) return fail(400, 'bad-request');

    const lessons = onlyKnownLessons(keepValid(lessonWireSchema, raw.lessons!));
    const attempts = onlyKnownAttempts(keepValid(attemptWireSchema(), raw.attempts!));
    const games = keepValid(gameWireSchema, raw.games!);
    const knownGames = games.ok.filter((g) => isKnownGameId(g.gameId));
    games.skipped += games.ok.length - knownGames.length;
    games.ok = knownGames;
    const mocks = keepValid(mockWireSchema, raw.mocks!);

    // Lessons first (they matter most), attempts last (the only writes with a rate cap).
    const l = await store.saveLessons(lessons.ok);
    await store.saveGameBests(games.ok);
    await store.saveMockResults(mocks.ok);
    await store.recordAttempts(attempts.ok);
    const skipped: SkippedCounts = {
      lessons: lessons.skipped + l.skipped,
      attempts: attempts.skipped,
      games: games.skipped,
      mocks: mocks.skipped,
    };
    // The checkpoint last, and never fatal: a refused or rate-limited checkpoint must not hold back the answers
    // queued behind it. The device sends it again at its next sign-in check, which compares it with the account's.
    if (body.checkpoint !== undefined) {
      const cp = checkpoints ? readCheckpoint(body.checkpoint) : null;
      skipped.checkpoint = 1;
      if (cp) {
        try {
          await store.saveCheckpoint(cp);
          skipped.checkpoint = 0;
        } catch (err) {
          if (!(err instanceof RateLimitedError || err instanceof RejectedError)) throw err;
        }
      }
    }
    return json({ ok: true, skipped });
  }, { kind: 'sync', perHour: SYNC_REQUESTS_PER_HOUR });
}

/**
 * POST /api/account/progress/merge  { lessons, attempts, checkpoint?, baseRevision? } -> merge_guest_progress's counts
 *
 * `checkpoint` is the guest's checkpoint already merged on the device with the account's checkpoint of revision
 * `baseRevision` (mergeCheckpoints: XP added once). It is saved only if the account's checkpoint is still that
 * revision; otherwise 409 and the device fetches the account again and redoes the merge. Lessons and attempts are
 * merged first either way (idempotent), so redoing is safe.
 */
export function handleProgressMerge(req: Request, load: LoadDeps, opts: ProgressRouteOptions = {}): Promise<Response> {
  const checkpoints = opts.checkpoints ?? CHECKPOINT_SYNC;
  if (!accountsEnabled()) return Promise.resolve(new Response(null, { status: 404 }));
  if (!sameSite(req)) return Promise.resolve(fail(403, 'forbidden'));
  return withStore(req, load, async (store) => {
    const body = await readBody(req, MERGE_BODY_CHARS + (checkpoints ? MERGE_CHECKPOINT_CHARS : 0));
    if (body instanceof Response) return body;
    const lessonsRaw = section(body, 'lessons', LIMITS.mergeLessons);
    const attemptsRaw = section(body, 'attempts', LIMITS.mergeAttempts);
    if (!lessonsRaw || !attemptsRaw) return fail(400, 'bad-request');
    const cp = checkpoints ? readCheckpoint(body.checkpoint) : undefined;
    const base = body.baseRevision;
    if (cp === null || (cp && !(typeof base === 'number' && Number.isInteger(base) && base >= 0 && base < 2 ** 31))) {
      return fail(400, 'bad-request');
    }
    const lessons = onlyKnownLessons(keepValid(lessonWireSchema, lessonsRaw));
    const attempts = onlyKnownAttempts(keepValid(attemptWireSchema(), attemptsRaw));
    const counts = await store.mergeGuest({ lessons: lessons.ok, attempts: attempts.ok });
    if (cp) {
      let saved;
      try {
        saved = await store.saveCheckpoint(cp, base as number);
      } catch (err) {
        if (err instanceof RejectedError) return fail(400, 'bad-request');
        throw err;
      }
      if (saved.status === 'conflict') return json({ error: 'conflict' }, 409);
    }
    return json({
      ...counts,
      lessons_skipped: counts.lessons_skipped + lessons.skipped,
      attempts_skipped: counts.attempts_skipped + attempts.skipped,
    });
  }, { kind: 'merge', perHour: MERGE_REQUESTS_PER_HOUR });
}
