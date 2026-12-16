import type { Lesson } from '../lesson/schema';

/**
 * Only what the Daily Mix reads from a lesson: its details and the two question pools (the index of review
 * questions and the resolution of one question use nothing else). The other four steps hold much of a lesson's
 * size, so a page that plans a mix carries about two thirds of each file. The result is typed as a `Lesson`
 * because that is what `buildDailyMix` accepts; the steps left out are never read.
 */
export function slimForMix(lesson: Lesson): Lesson {
  const { steps, ...rest } = lesson;
  return { ...rest, steps: { practice: steps.practice, challenge: steps.challenge } } as unknown as Lesson;
}

/** The reviewed lessons, in the order given, cut down for the mix. Drafts never feed a mix. */
export function mixLessons(lessons: readonly Lesson[]): Lesson[] {
  return lessons.filter((l) => l.status === 'reviewed').map(slimForMix);
}
