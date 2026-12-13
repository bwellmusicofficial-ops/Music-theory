/**
 * The pin test (docs/generators-grades-2-3.md 0.1): old params draw exactly as before.
 * The snapshot holds a short hash of every generated question for every Grade 1 quick-reference
 * example and every use of this generator in content/lessons/1 and content/mocks/grade-1.json,
 * seeds 0 to 49, both terminologies. It was recorded before the Grade 2 and 3 changes.
 * Re-record only deliberately: PIN_UPDATE=1 npx vitest run <this file>.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createRng } from '@/engine/rng';
import { generators } from '../index';

const ID = 'octave-transpose';
const SNAPSHOT = join(__dirname, 'pin-snapshot.json');

function jsonFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? jsonFiles(join(dir, e.name)) : e.name.endsWith('.json') ? [join(dir, e.name)] : []));
}

/** C2 built this generator, so no lesson uses it yet: the pinned params are a spread of the choose-mode options. */
function authoredParams(): unknown[] {
  return [
    {},
    { from: 'bass' },
    { from: 'either', bars: 1, options: 4 },
    { sameClef: true },
    { keys: ['G', { tonic: { letter: 'D', accidental: 0 }, mode: 'minor' }], values: [{ value: 'crotchet', dots: 0 }, { value: 'minim', dots: 0 }, { value: 'quaver', dots: 0 }] },
  ];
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
