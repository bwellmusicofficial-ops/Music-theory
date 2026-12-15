import type { Lesson } from '../lesson/schema';
import type { LessonMeta } from '../progress-view';

/**
 * The questions of the reviewed lessons a learner has completed, fetched from static files (one per lesson, made
 * at build time by `src/app/mix/data/[id]/route.ts`), so the mix page carries none of the lesson data itself and
 * downloads only the lessons its learner can be reviewed on. Lessons come back in curriculum order (the order of
 * `metas`), which is what `buildDailyMix` expects.
 */
const cache = new Map<string, Promise<Lesson>>();

export const mixLessonUrl = (id: string): string => `/mix/data/${id}`;

function fetchLesson(id: string): Promise<Lesson> {
  let p = cache.get(id);
  if (!p) {
    p = fetch(mixLessonUrl(id)).then((r) => {
      if (!r.ok) throw new Error(`lesson ${id}: ${r.status}`);
      return r.json() as Promise<Lesson>;
    });
    cache.set(id, p);
    p.catch(() => cache.delete(id));
  }
  return p;
}

/** Ids worth fetching: reviewed (drafts never feed a mix) and completed. */
export function mixLessonIds(metas: readonly Pick<LessonMeta, 'id' | 'status'>[], completed: ReadonlySet<string>): string[] {
  return metas.filter((m) => m.status === 'reviewed' && completed.has(m.id)).map((m) => m.id);
}

export function loadMixLessons(metas: readonly Pick<LessonMeta, 'id' | 'status'>[], completed: ReadonlySet<string>): Promise<Lesson[]> {
  return Promise.all(mixLessonIds(metas, completed).map(fetchLesson));
}
