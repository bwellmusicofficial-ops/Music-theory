// The zod schema for Grade 1 to 3 time signatures, kept apart from bars.ts so that code which only builds bars
// (the Tap It game) does not download zod with it (docs/architecture.md, Performance budget).
import { timeSchema } from '@/lesson/questions/face-view/face-schema';
import { isGradeTime } from './bars';

/**
 * Any Grade 1 to 3 time signature: 2/4, 3/4, 4/4, 2/2, 3/2, 4/2, 3/8, 6/8, 9/8, 12/8. An optional `symbol`
 * (C or alla breve) changes only the drawing. Times are compared by `beats` and `beatUnit` only.
 */
export const gradeTimeSchema = timeSchema.refine((t) => isGradeTime(t), {
  message: 'Use 2/4, 3/4, 4/4, 2/2, 3/2, 4/2, 3/8, 6/8, 9/8 or 12/8',
});

