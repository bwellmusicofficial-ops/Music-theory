/**
 * The pin test (docs/generators-grades-2-3.md 0.1): old params draw exactly as before.
 * The snapshot holds a short hash of every generated question for every Grade 1 quick-reference
 * example, every use of this generator in content/lessons/1 and content/mocks/grade-1.json, and a
 * few extra old param sets that reach every branch, seeds 0 to 49, both terminologies. It was
 * recorded before the Grade 2 and 3 changes (task C1b).
 * Re-record only deliberately: PIN_UPDATE=1 npx vitest run <this file>.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createRng } from '@/engine/rng';
import { generators } from '../index';
import { quickReferenceRows } from '../shared/quick-reference';

const ID = 'choose-note-value';
const SNAPSHOT = join(__dirname, 'pin-snapshot.json');

/** Old param sets beyond the authored ones, so every branch of the old generator is pinned. */
const EXTRA: unknown[] = [{}, { question: "beats" }, { question: "longer", options: 2 }, { question: "shorter", values: [{ value: "crotchet", dots: 0 }, { value: "minim", dots: 0 }, { value: "semibreve", dots: 0 }, { value: "quaver", dots: 0 }] }, { kind: "rest", question: "whole-bar" }, { kind: "rest", question: "whole-bar", time: { beats: 3, beatUnit: 4 } }, { kind: "rest", question: "whole-bar", time: { beats: 2, beatUnit: 4 }, options: 4 }, { kind: "rest", question: "name", values: [{ value: "crotchet", dots: 0 }, { value: "minim", dots: 0 }, { value: "semibreve", dots: 0 }] }, { question: "beats", values: [{ value: "quaver", dots: 0 }, { value: "semiquaver", dots: 0 }, { value: "crotchet", dots: 0 }, { value: "minim", dots: 1 }], options: 4, time: { beats: 3, beatUnit: 4 } }];

function jsonFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? jsonFiles(join(dir, e.name)) : e.name.endsWith('.json') ? [join(dir, e.name)] : []));
}

/** Every authored params object for this generator, as written in the Grade 1 lessons and mock. */
function authoredParams(): unknown[] {
  const found = new Map<string, unknown>();
  const walk = (x: unknown): void => {
    if (Array.isArray(x)) x.forEach(walk);
    else if (typeof x === 'object' && x !== null) {
      const g = (x as { generator?: { id?: string; params?: unknown } }).generator;
      if (g && g.id === ID) found.set(JSON.stringify(g.params ?? {}), g.params ?? {});
      Object.values(x).forEach(walk);
    }
  };
  for (const file of [...jsonFiles(join(process.cwd(), 'content/lessons/1')), join(process.cwd(), 'content/mocks/grade-1.json')]) walk(JSON.parse(readFileSync(file, 'utf8')));
  for (const row of quickReferenceRows()) if (row.example.id === ID) found.set(JSON.stringify(row.example.params), row.example.params);
  for (const params of EXTRA) found.set(JSON.stringify(params), params);
  return [...found.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, p]) => p);
}

function record(): Record<string, string[]> {
  const generator = generators[ID]!;
  const out: Record<string, string[]> = {};
  for (const params of authoredParams()) {
    const parsed = generator.paramsSchema.parse(params);
    for (const t of ['uk', 'us'] as const) {
      out[`${JSON.stringify(params)} ${t}`] = Array.from({ length: 50 }, (_, seed) =>
        createHash('sha256').update(JSON.stringify(generator.generate(parsed, createRng(seed), t))).digest('hex').slice(0, 12),
      );
    }
  }
  return out;
}

describe(`${ID}: old params draw exactly as before`, () => {
  it('matches the snapshot recorded before the Grade 2 and 3 changes', () => {
    const now = record();
    if (process.env.PIN_UPDATE === '1' || !existsSync(SNAPSHOT)) {
      writeFileSync(SNAPSHOT, JSON.stringify(now, null, 1) + '\n');
      return;
    }
    const before = JSON.parse(readFileSync(SNAPSHOT, 'utf8')) as Record<string, string[]>;
    expect(Object.keys(now)).toEqual(Object.keys(before));
    for (const [key, hashes] of Object.entries(before)) {
      const differing = hashes.flatMap((h, seed) => (now[key]![seed] === h ? [] : [seed]));
      expect(differing, `seeds that changed for ${key}`).toEqual([]);
    }
  });
});
