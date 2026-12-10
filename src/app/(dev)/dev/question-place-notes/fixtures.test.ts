import { describe, expect, it } from 'vitest';
import { acceptedPitches, mark } from '@/lesson/questions/place-notes/mark';
import { payloadSchema } from '@/lesson/questions/place-notes/schema';
import { ITEMS } from './fixtures';

describe('place-notes dev harness fixtures', () => {
  for (const item of ITEMS) {
    it(`${item.id}: a valid payload, right when the model notes are written`, () => {
      const payload = payloadSchema.parse(item.payload);
      const notes = payload.blanks.map((blank) => ({ pitch: acceptedPitches(payload, blank)[0]!, sign: null }));
      // The model pitches are what the stave reads, whatever signs it takes to write them.
      expect(mark(payload, { notes: notes.map((n) => ({ pitch: n.pitch, sign: n.pitch.accidental })) })).toEqual({ correct: true, score: 1 });
    });
  }
});
