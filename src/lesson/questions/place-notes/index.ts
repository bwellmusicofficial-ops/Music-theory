import type { QuestionTypeModule } from '@/lesson/contracts';
import { PlaceNotes } from './component';
import { mark } from './mark';
import { payloadSchema } from './schema';
import type { PlaceNotesAnswer, PlaceNotesPayload } from './types';

export type { PlaceNotesAnswer, PlaceNotesBlank, PlaceNotesPayload } from './types';
export { blankResults } from './mark';

export const placeNotes: QuestionTypeModule<PlaceNotesPayload, PlaceNotesAnswer> = {
  type: 'place-notes',
  payloadSchema,
  Component: PlaceNotes,
  mark,
};
