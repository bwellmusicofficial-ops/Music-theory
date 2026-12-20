import type { GlossaryEntry, Lesson } from '../lesson/schema';

/**
 * The lessons the test draws from, fetched from one static file (made at build time by
 * `src/app/placement/data/route.ts`) once the learner starts, so the page itself carries no lesson data.
 * Each lesson is cut down to its details and challenge pool, which is all the engine reads.
 */
export const PLACEMENT_DATA_URL = '/placement/data';

export interface PlacementData {
  lessons: Lesson[];
  glossary: GlossaryEntry[];
}

let cached: Promise<PlacementData> | null = null;

export function fetchPlacementData(): Promise<PlacementData> {
  if (!cached) {
    cached = fetch(PLACEMENT_DATA_URL).then((r) => {
      if (!r.ok) throw new Error(`placement data: ${r.status}`);
      return r.json() as Promise<PlacementData>;
    });
    cached.catch(() => {
      cached = null;
    });
  }
  return cached;
}

/** A lesson cut down to what placement reads (typed as a `Lesson`: the steps left out are never read). */
export function slimForPlacement(lesson: Lesson): Lesson {
  const { steps, ...rest } = lesson;
  return { ...rest, steps: { challenge: steps.challenge } } as unknown as Lesson;
}
