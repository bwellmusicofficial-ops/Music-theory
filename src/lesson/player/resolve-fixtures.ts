/** Test helpers for resolve tests: every content lesson, parsed. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Terminology } from '@/engine/types';
import { lessonSchema, type Lesson } from '../schema';

const ROOT = process.cwd();
export const SEEDS = [0, 1, 2, 3, 4] as const;
export const TERMINOLOGIES: Terminology[] = ['uk', 'us'];

function jsonFiles(dir: string): string[] {
  return readdirSync(dir)
    .sort()
    .flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return jsonFiles(path);
      return name.endsWith('.json') ? [path] : [];
    });
}

export function loadContentLessons(): Lesson[] {
  return jsonFiles(join(ROOT, 'content/lessons')).map((f) => lessonSchema.parse(JSON.parse(readFileSync(f, 'utf8'))));
}
