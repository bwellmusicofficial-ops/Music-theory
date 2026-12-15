import 'server-only';
import { listLessons, loadGlossary } from '@/content/load';
import { toLessonMeta, type LessonMeta } from '@/progress-view';
import type { GlossaryEntry, Lesson } from '@/lesson/schema';
import { mixLessons } from './slim';

export interface MixPageData {
  /** Reviewed lessons, cut down to their question pools, in teaching order. */
  lessons: Lesson[];
  /** Every lesson's card data (for "next lesson"). */
  metas: LessonMeta[];
  glossary: GlossaryEntry[];
}

/** What the mix page needs from content/ (cards and glossary; the questions are fetched per lesson). The dev harness also uses `lessons`. Server only. */
export function loadMixPageData(): MixPageData {
  const all = listLessons();
  return { lessons: mixLessons(all), metas: all.map(toLessonMeta), glossary: loadGlossary('3') };
}
