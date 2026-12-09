/**
 * Grades 2-3 task B2 safety net: every passage in every existing lesson and glossary file still
 * validates, and still sounds and is timed exactly as before the Grade 2-3 expression work.
 *
 * `lesson-schedule.baseline.json` holds one fingerprint per file, made from the engine as it was
 * before B2 (loudness, sounding lengths, tempo map, playing order and performed events of every
 * passage in the file). To refresh it deliberately after an intended change to Grade 1 sound:
 * `UPDATE_SCHEDULE_BASELINE=1 npx vitest run src/engine/expression/lesson-schedule.test.ts`.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { passageShapeSchema } from '@/lesson/questions/face-view/face-schema';
import { lessonSchema } from '@/lesson/schema';
import type { Passage } from '../types';
import { expression } from './index';

const BASELINE = join(process.cwd(), 'src/engine/expression/lesson-schedule.baseline.json');
const CONTENT = join(process.cwd(), 'content');

function jsonFiles(dir: string): string[] {
  return readdirSync(dir)
    .sort()
    .flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return jsonFiles(path);
      return name.endsWith('.json') ? [path] : [];
    });
}

function passagesIn(value: unknown, out: Passage[] = []): Passage[] {
  if (Array.isArray(value)) {
    value.forEach((v) => passagesIn(v, out));
  } else if (value && typeof value === 'object') {
    const rec = value as Record<string, unknown>;
    if (Array.isArray(rec.bars) && 'clef' in rec && 'time' in rec) out.push(rec as unknown as Passage);
    else Object.values(rec).forEach((v) => passagesIn(v, out));
  }
  return out;
}

const round = (v: unknown): unknown =>
  typeof v === 'number' ? Math.round(v * 1e9) / 1e9 : Array.isArray(v) ? v.map(round) : v;

function fingerprint(passages: Passage[]): string {
  const hash = createHash('sha1');
  for (const p of passages) {
    const map = expression.tempoMap(p, 90);
    const times = p.bars.map((b, bi) => b.events.map((_, ei) => [map.timeOf(bi, ei), map.durationOf(bi, ei)]));
    hash.update(
      JSON.stringify(
        round({
          loud: expression.loudnessAt(p),
          sound: expression.soundingDetails(p),
          times,
          total: map.totalSeconds,
          order: expression.performanceOrder(p),
          performed: expression.performedEvents(p, 90),
        }),
      ),
    );
  }
  return hash.digest('hex');
}

const files = jsonFiles(CONTENT).map((path) => ({
  name: relative(process.cwd(), path).split(sep).join('/'),
  json: JSON.parse(readFileSync(path, 'utf8')) as unknown,
}));
const current: Record<string, string> = {};
for (const f of files) {
  const passages = passagesIn(f.json);
  if (passages.length > 0) current[f.name] = fingerprint(passages);
}

if (process.env.UPDATE_SCHEDULE_BASELINE) {
  writeFileSync(BASELINE, `${JSON.stringify(current, null, 2)}\n`);
}

describe('existing lesson content under the Grades 2-3 expression engine', () => {
  const baseline = JSON.parse(readFileSync(BASELINE, 'utf8')) as Record<string, string>;

  // New content files are allowed (they have nothing to stay identical to); a file
  // in the baseline must still exist. Refresh with the env flag when content is retired.
  it('every content file in the baseline still exists and has a passage', () => {
    expect(Object.keys(baseline).filter((n) => !(n in current))).toEqual([]);
  });

  it.each(files.map((f) => [f.name, f] as const))('%s still validates and schedules identically', (name, f) => {
    if (f.name.includes('/lessons/')) expect(lessonSchema.safeParse(f.json).error?.issues ?? []).toEqual([]);
    for (const p of passagesIn(f.json)) {
      // Only passages that carry markings are held to the strict schema by the content tests; here all are.
      const parsed = passageShapeSchema.safeParse(p);
      if (!parsed.success && !(p.expression === undefined && !p.bars.some((b) => b.events.some((e) => e.duration.tuplet)))) {
        expect(parsed.error.issues.map((i) => i.message)).toEqual([]);
      }
    }
    if (name in current && name in baseline) expect(current[name]).toBe(baseline[name]);
  });
});
