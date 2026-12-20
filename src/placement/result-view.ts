/** The result screen's wording, in plain words (docs 7.1). Pure. */

import type { Terminology } from '../engine/types';
import type { PlacementOutcome, StoppedBy } from '../mastery/placement';
import { lessonTitle } from '../progress-view/course';

interface Titled {
  id: string;
  title: string;
  usTitle?: string;
}

export interface StrandRow {
  strand: string;
  total: number;
  done: number;
  /** Where they will start in this strand, or null when the whole strand is done. */
  startTitle: string | null;
  sentence: string;
}

export interface ResultView {
  headline: string;
  startLessonId: string | null;
  startTitle: string | null;
  /** "We've marked 14 lessons as done; you can open any of them." */
  marked: string;
  why: string | null;
  rows: StrandRow[];
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const WHY: Record<StoppedBy, string | null> = {
  finished: null,
  'new-learner': null,
  learner: 'You stopped early, so this places you with what you have shown so far. Taking the test again can only move you on.',
  questions: 'The test reached its limit before every strand was settled, so we placed you cautiously. Taking it again can only move you on.',
  time: 'The 12 minutes were up before every strand was settled, so we placed you cautiously. Taking the test again can only move you on.',
};

export function describeResult(outcome: PlacementOutcome, lessons: readonly Titled[], terminology: Terminology): ResultView {
  const byId = new Map(lessons.map((l) => [l.id, l]));
  const title = (id: string | null) => {
    const l = id ? byId.get(id) : undefined;
    return l ? lessonTitle(l, terminology) : null;
  };
  const rows: StrandRow[] = outcome.tracks.map((t) => {
    const total = t.lessonIds.length;
    const startTitle = title(t.nextLessonId);
    const sentence =
      t.nextLessonId === null
        ? `All ${plural(total, 'lesson', 'lessons')} done`
        : t.placedCount === 0
          ? `Start at the beginning: ${startTitle}`
          : `Start at ${startTitle}`;
    return { strand: t.strand, total, done: t.placedCount, startTitle, sentence };
  });
  const n = outcome.placedLessonIds.length;
  const startTitle = title(outcome.startLessonId);
  return {
    headline: startTitle ? `You're ready to start at ${startTitle}` : "You've placed out of every lesson we have so far",
    startLessonId: outcome.startLessonId,
    startTitle,
    marked:
      n === 0
        ? 'No lessons are marked as done, so you start from the beginning. Every lesson is open if you want to look ahead.'
        : `We've marked ${plural(n, 'lesson', 'lessons')} as done. You can open any of them.`,
    why: WHY[outcome.stoppedBy],
    rows,
  };
}
