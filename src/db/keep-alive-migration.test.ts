// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHarness, type Harness } from './test-harness';

const SQL = readFileSync(join(process.cwd(), 'supabase', 'migrations', '0008_keep_alive.sql'), 'utf8');

let h: Harness;
beforeAll(async () => {
  h = await createHarness();
}, 60_000);
afterAll(async () => {
  await h?.close();
});

describe('0008_keep_alive', () => {
  it('is safe to run twice and lets the public role call keep_alive(), which returns 1', async () => {
    await h.db.exec(SQL);
    await h.db.exec(SQL);
    const rows = await h.asAnon((s) => s.q<{ v: number }>('select public.keep_alive() as v'));
    expect(rows[0]?.v).toBe(1);
  });

  it('gives the public role no new access to learner data', async () => {
    await expect(h.asAnon((s) => s.q('select * from public.profiles limit 1'))).rejects.toThrow();
  });
});
