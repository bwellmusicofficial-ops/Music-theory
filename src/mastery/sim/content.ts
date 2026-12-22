/** The real lesson files, in teaching order. Node only (reads content/ from the working directory). */

import { sortInTeachingOrder } from '../../content/order';
import { loadContentLessons } from '../../lesson/player/resolve-fixtures';
import type { Lesson } from '../../lesson/schema';

/** `reviewedOnly` false pretends every draft lesson has been reviewed, to see the load of a bigger course. */
export function simLessons(reviewedOnly = true): Lesson[] {
  const all = sortInTeachingOrder(loadContentLessons());
  return reviewedOnly ? all.filter((l) => l.status === 'reviewed') : all.map((l) => ({ ...l, status: 'reviewed' as const }));
}
