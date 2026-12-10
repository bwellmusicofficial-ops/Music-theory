import { z } from 'zod';
import { pitch } from '@/engine/pitch';
import type { Pitch, ScoreEvent } from '@/engine/types';
import { richTextSchema } from '@/lesson/schema';
import { passageSchema, pitchSchema, plainText, wordCount } from '@/lesson/questions/face-view';
import { readPlacedPitches } from '@/components/stave';
import { HIGHEST_POSITION, LOWEST_POSITION, MAX_BLANKS, type PlaceNotesPayload } from './types';

const MAX_ROLE_WORDS = 8;
const MAX_WHY_WORDS = 12;

const blankSchema = z.strictObject({
  bar: z.number().int().min(0),
  event: z.number().int().min(0),
  head: z.number().int().min(0).optional(),
  alsoAccept: z.array(pitchSchema).optional(),
  role: richTextSchema,
  why: richTextSchema.optional(),
});

const same = (a: Pitch, b: Pitch) => a.letter === b.letter && a.accidental === b.accidental && a.octave === b.octave;

/** docs/question-payloads.md 2.14 */
export const payloadSchema: z.ZodType<PlaceNotesPayload> = z
  .strictObject({
    passage: passageSchema,
    blanks: z.array(blankSchema).min(1).max(MAX_BLANKS),
    source: z.strictObject({ passage: passageSchema, hideTime: z.boolean().optional() }).optional(),
    accidentals: z.boolean().default(true),
    hideTime: z.boolean().default(false),
    speech: z.enum(['names', 'positions']).default('names'),
  })
  .superRefine((payload, ctx) => {
    const { passage, blanks } = payload;
    const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });

    if (passage.expression?.ottava?.length) issue(['passage', 'expression', 'ottava'], 'The passage may not use ottava: written and sounding pitch must agree');
    if (passage.expression?.multiBarRests?.length) issue(['passage', 'expression', 'multiBarRests'], 'The passage may not use multi-bar rests: every blank must be drawn');

    blanks.forEach((blank, i) => {
      const path = ['blanks', i];
      const prev = blanks[i - 1];
      if (prev) {
        const a = [prev.bar, prev.event, prev.head ?? -1];
        const b = [blank.bar, blank.event, blank.head ?? -1];
        const cmp = a[0]! - b[0]! || a[1]! - b[1]! || a[2]! - b[2]!;
        if (cmp >= 0) {
          issue(path, 'Blanks must be ordered by bar, then event, then head, with no repeats');
        }
      }
      const event: ScoreEvent | undefined = passage.bars[blank.bar]?.events[blank.event];
      if (!event || event.kind !== 'note') {
        issue(path, 'A blank must point at a note of the passage');
        return;
      }
      if (blank.head === undefined) {
        if (event.pitches.length !== 1) issue(path, 'A blank without `head` needs an event with exactly one pitch');
        if (blanks.some((b, j) => j !== i && b.bar === blank.bar && b.event === blank.event)) issue(path, 'A blank without `head` must be the only blank on its event');
      } else {
        if (blank.head >= event.pitches.length) issue([...path, 'head'], 'The `head` must be an index into the event\'s pitches');
        for (let k = 1; k < event.pitches.length; k++) {
          if (pitch.comparePitch(event.pitches[k - 1]!, event.pitches[k]!) >= 0) {
            issue(path, 'The pitches of a chord blank\'s event must be strictly ascending, lowest first');
            break;
          }
        }
      }
      // Ties: the blank is not tied to the next note, and does not continue a tie.
      if (event.tieToNext) issue(path, 'A blank may not be tied to the next note');
      const events = passage.bars.flatMap((b) => b.events);
      const before = passage.bars.slice(0, blank.bar).reduce((n, b) => n + b.events.length, 0) + blank.event - 1;
      const previous = events[before];
      if (previous && previous.kind === 'note' && previous.tieToNext) issue(path, 'A blank may not continue a tie');

      // Accepted pitches.
      const model = event.pitches[blank.head ?? 0];
      if (!model) return;
      const accepted = [model, ...(blank.alsoAccept ?? [])];
      accepted.forEach((p, k) => {
        const where = k === 0 ? 'The model answer in the passage' : `alsoAccept ${k}`;
        if (p.accidental !== -1 && p.accidental !== 0 && p.accidental !== 1) issue(path, `${where} may only use a flat, natural or sharp`);
        const position = pitch.stavePosition(p, passage.clef);
        if (position < LOWEST_POSITION || position > HIGHEST_POSITION) issue(path, `${where} is off the stave (positions ${LOWEST_POSITION} to ${HIGHEST_POSITION})`);
      });
      accepted.forEach((p, a) => {
        if (accepted.findIndex((q) => same(p, q)) !== a) issue([...path, 'alsoAccept'], 'alsoAccept may not repeat the model answer or another accepted pitch');
        if (a > 0 && blank.head !== undefined && event.pitches.some((q, hi) => hi !== blank.head && same(p, q))) {
          issue([...path, 'alsoAccept'], 'An accepted pitch may not equal another head of the chord');
        }
      });

      if (payload.accidentals === false) {
        // Every accepted pitch must be writable with no sign.
        accepted.forEach((p) => {
          const values = blanks.map((b, j) => {
            const e = passage.bars[b.bar]?.events[b.event];
            const m = e && e.kind === 'note' ? e.pitches[b.head ?? 0] : undefined;
            const q = j === i ? p : m;
            return q ? { position: pitch.stavePosition(q, passage.clef), sign: null } : null;
          });
          const read = readPlacedPitches(passage, blanks, values)[i];
          if (read && read.accidental !== p.accidental) issue(path, `With accidentals off, ${pitch.formatPitch(p)} cannot be written without a sign`);
        });
      }
    });

    blanks.forEach((blank, i) => {
      const words = wordCount(plainText(blank.role));
      if (words < 1 || words > MAX_ROLE_WORDS) issue(['blanks', i, 'role'], `The role is 1 to ${MAX_ROLE_WORDS} words`);
      if (!/^[a-z]/.test(plainText(blank.role))) issue(['blanks', i, 'role'], 'The role starts with a lower-case letter (the template capitalises it)');
      if (blank.why !== undefined && wordCount(plainText(blank.why)) > MAX_WHY_WORDS) issue(['blanks', i, 'why'], `The why is 1 to ${MAX_WHY_WORDS} words`);
    });
  });
