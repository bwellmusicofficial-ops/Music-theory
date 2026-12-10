// @vitest-environment node
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { QUESTION_TYPES } from '@/lesson/schema';
import { createHarness, PLACE_NOTES_MIGRATION_PATH, type Harness } from './test-harness';

let h: Harness;
beforeAll(async () => {
  h = await createHarness({ placeNotes: false });
}, 60_000);
afterAll(async () => {
  await h?.close();
});

const enumValues = async () => (await h.db.query<{ v: string }>('select unnest(enum_range(null::public.question_type))::text as v')).rows.map((r) => r.v);

describe('0006_place_notes', () => {
  it('adds place-notes to the enum, is safe to run twice, and then holds every app question type', async () => {
    expect(await enumValues()).not.toContain('place-notes');
    const sql = readFileSync(PLACE_NOTES_MIGRATION_PATH, 'utf8');
    await h.db.exec(sql);
    await h.db.exec(sql);
    const after = await enumValues();
    expect(after.filter((v) => v === 'place-notes')).toHaveLength(1);
    expect(new Set(after)).toEqual(new Set(QUESTION_TYPES));
  });

  it('lets an attempt at place-notes be saved, and leaves existing rows alone', async () => {
    const user = await h.newUser({ codeName: 'PlaceNotes' });
    const row = (type: string, q: string) => [user, 'g2-pitch-02-same-pitch-other-clef', 'practice', q, 'pitch.clefs.same-note', type, true, 1, 1200, 'authored', '2026-12-01T10:00:00Z'];
    const insert = `insert into public.attempts (user_id, lesson_id, step, question_id, skill, type, correct, score, ms_taken, source, occurred_at)
      values ($1, $2, $3::public.lesson_step, $4, $5, $6::public.question_type, $7, $8, $9, $10::public.question_source, $11)`;
    await h.asOwner((s) => s.run(insert, row('multiple-choice', 'q-1')));
    await h.asOwner((s) => s.run(insert, row('place-notes', 'q-2')));
    const types = await h.asOwner((s) => s.q<{ type: string }>('select type::text as type from public.attempts order by question_id'));
    expect(types.map((t) => t.type)).toEqual(['multiple-choice', 'place-notes']);
  });
});
