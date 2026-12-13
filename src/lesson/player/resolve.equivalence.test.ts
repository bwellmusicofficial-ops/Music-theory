/**
 * Task M3 proof of "no behaviour change".
 *
 * `__snapshots__/resolve-before.json.gz` (gzipped JSON) was recorded from the lesson player's machine
 * BEFORE question resolution moved into resolve.ts. For every content lesson, every attempt seed 0 to 4
 * and both terminologies it holds the practice items and the challenge items the machine produced.
 * The tests replay the machine now (the machine path) and call resolve.ts directly (the new path),
 * and compare both deep-equal with the recorded snapshot.
 *
 * To re-record (only ever for a deliberate behaviour change): RECORD_RESOLVE_SNAPSHOT=1 npx vitest run <this file>
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import type { Terminology } from '@/engine/types';
import { generators } from '../generators';
import type { Lesson } from '../schema';
import { createInitialState, reduce, type MachineContext } from './machine';
import { drawChallengeQuestions, resolveAll } from './resolve';
import { loadContentLessons, SEEDS, TERMINOLOGIES } from './resolve-fixtures';

const SNAPSHOT = join(process.cwd(), 'src/lesson/player/__snapshots__/resolve-before.json.gz');

/** Plain JSON, so `undefined` fields compare the way they are stored. */
const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

interface Recorded {
  practice: unknown;
  challenge: unknown;
}

/** What the machine produces for one lesson, seed and terminology. */
function viaMachine(lesson: Lesson, seed: number, terminology: Terminology): Recorded {
  const ctx: MachineContext = { lesson, generators, terminology };
  const at = (step: 'practice' | 'challenge') =>
    createInitialState(ctx, {
      attemptBase: seed,
      now: 0,
      progress: { lessonId: lesson.id, state: 'in-progress', step, questionIndex: 0, bestScore: null, updatedAt: '2026-01-01T00:00:00.000Z' },
    });
  const practice = at('practice').practice?.items ?? null;
  const started = reduce(at('challenge'), { type: 'START_CHALLENGE', now: 0, timed: false }, ctx);
  return { practice: plain(practice), challenge: plain(started.challenge.items) };
}

const keyOf = (lesson: Lesson, seed: number, t: Terminology) => `${lesson.id}|${seed}|${t}`;

describe('resolution snapshot: the machine path', () => {
  const lessons = loadContentLessons();

  if (process.env.RECORD_RESOLVE_SNAPSHOT === '1') {
    it('records the snapshot', () => {
      const out: Record<string, Recorded> = {};
      for (const lesson of lessons) {
        for (const seed of SEEDS) for (const t of TERMINOLOGIES) out[keyOf(lesson, seed, t)] = viaMachine(lesson, seed, t);
      }
      writeFileSync(SNAPSHOT, gzipSync(JSON.stringify(out), { level: 9 }));
    });
    return;
  }

  const recorded = JSON.parse(gunzipSync(readFileSync(SNAPSHOT)).toString('utf8')) as Record<string, Recorded>;

  it('covers every content lesson, seed and terminology', () => {
    expect(lessons.length).toBeGreaterThan(0);
    expect(Object.keys(recorded).length).toBe(lessons.length * SEEDS.length * TERMINOLOGIES.length);
  });

  for (const lesson of lessons) {
    it(`${lesson.id}: the machine still resolves exactly the recorded items`, () => {
      for (const seed of SEEDS) {
        for (const t of TERMINOLOGIES) {
          expect(viaMachine(lesson, seed, t), keyOf(lesson, seed, t)).toEqual(recorded[keyOf(lesson, seed, t)]);
        }
      }
    });
  }
});

describe('resolution snapshot: resolve.ts called directly', () => {
  if (process.env.RECORD_RESOLVE_SNAPSHOT === '1') return;
  const lessons = loadContentLessons();
  const recorded = JSON.parse(gunzipSync(readFileSync(SNAPSHOT)).toString('utf8')) as Record<string, Recorded>;

  for (const lesson of lessons) {
    it(`${lesson.id}: resolveAll and drawChallengeQuestions give exactly the recorded items`, () => {
      for (const seed of SEEDS) {
        for (const t of TERMINOLOGIES) {
          const ctx = { lesson, generators, terminology: t };
          const practice = resolveAll(ctx, lesson.steps.practice.questions, seed).items;
          const spec = lesson.steps.challenge;
          const drawn = drawChallengeQuestions(spec.questions, spec.count, lesson.id, seed);
          const challenge = resolveAll(ctx, drawn, seed).items;
          const want = recorded[keyOf(lesson, seed, t)]!;
          expect(plain(practice), `${keyOf(lesson, seed, t)} practice`).toEqual(want.practice);
          expect(plain(challenge), `${keyOf(lesson, seed, t)} challenge`).toEqual(want.challenge);
        }
      }
    });
  }
});
