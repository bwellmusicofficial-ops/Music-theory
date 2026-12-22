// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any -- these tests read untyped JSON */
/**
 * 0007_mastery.sql: the learner's mastery checkpoint. Runs the real migration in PGlite and checks, as the
 * signed-in user under the real grants and row level security: own row only, nothing for signed-out requests, no
 * direct writes, every field checked, the later checkpoint kept and nothing lowered, replays harmless, stale guest
 * merges refused, the caps, delete and export. Also that the database and `reconcileCheckpoints` (the device's copy
 * of the same rule) agree on many generated cases, and that the app's list of pending sync kinds is honest.
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkpointFromRow } from '@/accounts/progress/checkpoint-row';
import { emptyCheckpoint } from '@/mastery/checkpoint';
import type { Checkpoint, SkillState } from '@/mastery/types';
import { normaliseCheckpoint, reconcileCheckpoints } from '@/sync/checkpoint';
import { ALL_SYNC_KINDS, DB_SYNC_KINDS, PENDING_DB_SYNC_KINDS, checkpointWireSchema } from '@/sync/wire';
import { countRows, seedUserData } from './fixtures';
import { MASTERY_MIGRATION_PATH, createHarness, type Harness } from './test-harness';

let h: Harness;
beforeAll(async () => {
  h = await createHarness({ seed: true });
}, 60_000);
afterAll(async () => {
  await h.close();
});

const T0 = Date.UTC(2026, 10, 2); // a Monday
const DAY = 86_400_000;

const skill = (id: string, over: Partial<SkillState> = {}): SkillState => ({
  skill: id, halfLifeDays: 4, accuracy: 0.8, lastAt: T0 - DAY, sessions: 3, lapses: 0, masteredAt: null, source: 'practice', ...over,
});

function cp(over: { settledThrough?: number; skills?: SkillState[]; totals?: Partial<Checkpoint['totals']> } = {}): Checkpoint {
  const base = emptyCheckpoint();
  return {
    version: 1,
    settledThrough: over.settledThrough ?? T0,
    skills: Object.fromEntries((over.skills ?? [skill('rhythm.note.value')]).map((s) => [s.skill, s])),
    totals: { ...base.totals, xp: 120, ...over.totals },
  };
}

type SaveResult = { status: string; revision: number };
const save = (uid: string, c: unknown, base: number | null = null) =>
  h.asUser(uid, (s) => s.scalar<SaveResult>(`select public.save_my_checkpoint($1::jsonb, $2)`, [JSON.stringify(c), base]));
const saveFails = (uid: string, c: unknown) =>
  h.asUser(uid, (s) => s.fails(`select public.save_my_checkpoint($1::jsonb, null)`, [JSON.stringify(c)]));
const readOwn = async (uid: string) => {
  const rows = await h.asUser(uid, (s) => s.q<Record<string, unknown>>(`select * from public.mastery_checkpoints`));
  return rows.length ? checkpointFromRow(rows[0]!) : null;
};

describe('the migration', () => {
  it('is safe to run twice and keeps the rows it holds', async () => {
    const u = await h.newUser();
    await save(u, cp());
    const sql = readFileSync(MASTERY_MIGRATION_PATH, 'utf8');
    await h.db.exec(sql);
    await h.db.exec(sql);
    expect((await readOwn(u))?.checkpoint.totals.xp).toBe(120);
  });

  it('refuses to run before 0005', async () => {
    const bare = await createHarness({ throttle: false });
    await expect(bare.db.exec(readFileSync(MASTERY_MIGRATION_PATH, 'utf8'))).rejects.toThrow(/0005_security_hardening/);
    await bare.close();
  });

  it('the app lists checkpoint sync as pending until 0007 is applied, and the lists together are every kind', async () => {
    expect([...DB_SYNC_KINDS, ...PENDING_DB_SYNC_KINDS].sort()).toEqual([...ALL_SYNC_KINDS].sort());
    for (const k of PENDING_DB_SYNC_KINDS) expect(DB_SYNC_KINDS as readonly string[]).not.toContain(k);
    // This test database has 0007, so releasing 'checkpoint' is only a matter of applying it to the real project.
    expect(await h.asOwner((s) => s.scalar(`select to_regclass('public.mastery_checkpoints')::text`))).toBe('mastery_checkpoints');
  });
});

describe('own row only; nothing for anyone else', () => {
  it('a learner saves and reads back exactly their checkpoint', async () => {
    const u = await h.newUser();
    const mine = cp({ skills: [skill('rhythm.note.value', { masteredAt: T0 - 2 * DAY }), skill('pitch.treble.lines')], totals: { badges: ['unit:rhythm-1', 'first-steps'], placementAt: T0 - 5 * DAY, streakLastDay: 20390, goalLastWeek: 2912, freezeWeek: 2912, freezeUsed: 1 } });
    expect(await save(u, mine)).toEqual({ status: 'saved', revision: 1 });
    const back = await readOwn(u);
    expect(back?.checkpoint).toEqual(normaliseCheckpoint(mine));
    expect(back?.revision).toBe(1);
  });

  it('learner A cannot see B\'s row, and nothing in the payload can aim a save at B', async () => {
    const a = await h.newUser();
    const b = await h.newUser();
    await save(b, cp({ totals: { xp: 999 } }));
    expect(await h.asUser(a, (s) => s.q(`select * from public.mastery_checkpoints`))).toEqual([]);
    expect(await h.asUser(a, (s) => s.q(`select * from public.mastery_checkpoints where user_id = $1`, [b]))).toEqual([]);
    // A user id in the payload is refused (no extra keys), and save always writes the caller's row.
    expect((await saveFails(a, { ...cp(), userId: b })).code).toBe('22023');
    expect((await saveFails(a, { ...cp(), user_id: b })).code).toBe('22023');
    await save(a, cp({ totals: { xp: 1 } }));
    expect((await readOwn(b))?.checkpoint.totals.xp).toBe(999);
    expect(await countRows(h, 'mastery_checkpoints', a)).toBe(1);
  });

  it('the learner cannot insert, update or delete rows directly, not even their own', async () => {
    const u = await h.newUser();
    await save(u, cp());
    expect((await h.asUser(u, (s) => s.fails(`update public.mastery_checkpoints set xp = 5000000`))).code).toBe('42501');
    expect((await h.asUser(u, (s) => s.fails(`delete from public.mastery_checkpoints`))).code).toBe('42501');
    expect((await h.asUser(u, (s) => s.fails(`insert into public.mastery_checkpoints (user_id, settled_through) values ($1, now())`, [u]))).code).toBe('42501');
  });

  it('row level security alone keeps B out even if the table were fully granted', async () => {
    const a = await h.newUser();
    const b = await h.newUser();
    await save(a, cp({ totals: { xp: 77 } }));
    await h.asOwner((s) => s.run(`grant select, insert, update, delete on public.mastery_checkpoints to authenticated, anon`));
    try {
      expect(await h.asUser(b, (s) => s.q(`select * from public.mastery_checkpoints`))).toEqual([]);
      const upd = await h.asUser(b, (s) => s.run(`update public.mastery_checkpoints set xp = 1 where user_id = $1`, [a]));
      expect(upd.affectedRows ?? 0).toBe(0);
      const del = await h.asUser(b, (s) => s.run(`delete from public.mastery_checkpoints where user_id = $1`, [a]));
      expect(del.affectedRows ?? 0).toBe(0);
      expect(await h.asUser(b, (s) => s.fails(`insert into public.mastery_checkpoints (user_id, settled_through) values ($1, now())`, [a])).then((e) => e.code)).toBe('42501');
      expect(await h.asAnon((s) => s.q(`select * from public.mastery_checkpoints`))).toEqual([]);
    } finally {
      await h.asOwner((s) => s.run(`revoke all on public.mastery_checkpoints from authenticated, anon`));
      await h.asOwner((s) => s.run(`grant select on public.mastery_checkpoints to authenticated`));
    }
    expect((await readOwn(a))?.checkpoint.totals.xp).toBe(77);
  });

  it('a signed-out request can read nothing and save nothing', async () => {
    expect((await h.asAnon((s) => s.fails(`select * from public.mastery_checkpoints`))).code).toBe('42501');
    expect((await h.asAnon((s) => s.fails(`select public.save_my_checkpoint('{}'::jsonb, null)`))).code).toBe('42501');
  });

  it('functions: save is for signed-in learners only; the helpers are closed to anon and learners', async () => {
    const rows = await h.asOwner((s) => s.q<{ sig: string; anon: boolean; auth: boolean }>(
      `select p.oid::regprocedure::text as sig,
              has_function_privilege('anon', p.oid, 'EXECUTE') as anon,
              has_function_privilege('authenticated', p.oid, 'EXECUTE') as auth
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'private') and (p.proname like '%checkpoint%' or p.proname = 'json_int_ok')`));
    expect(rows.length).toBeGreaterThanOrEqual(11);
    for (const r of rows) {
      expect(r.anon, r.sig).toBe(false);
      expect(r.auth, r.sig).toBe(r.sig.startsWith('save_my_checkpoint'));
    }
  });
});

describe('every field is checked', () => {
  const u = () => h.newUser();
  const bad: [string, unknown][] = [
    ['not an object', [1, 2]],
    ['version 2', { ...cp(), version: 2 }],
    ['missing totals', { version: 1, settledThrough: T0, skills: {} }],
    ['extra key in totals', { ...cp(), totals: { ...cp().totals, pad: 'x' } }],
    ['negative xp', cp({ totals: { xp: -1 } })],
    ['xp over the ceiling', cp({ totals: { xp: 100_000_001 } })],
    ['fractional xp', cp({ totals: { xp: 1.5 } })],
    ['goal of 8 days', cp({ totals: { weeklyGoalDays: 8 } })],
    ['settled a week ahead', cp({ settledThrough: Date.now() + 7 * DAY })],
    ['placement a week ahead', cp({ totals: { placementAt: Date.now() + 7 * DAY } })],
    ['badge with capitals', cp({ totals: { badges: ['First-Steps'] } })],
    ['badge too long', cp({ totals: { badges: ['a'.repeat(61)] } })],
    ['badge not a string', { ...cp(), totals: { ...cp().totals, badges: [7] } }],
    ['201 badges', cp({ totals: { badges: Array.from({ length: 201 }, (_, i) => `b-${i}`) } })],
    ['skill key and id differ', { ...cp(), skills: { 'rhythm.note.value': skill('pitch.treble.lines') } }],
    ['bad skill id', cp({ skills: [skill('Rhythm')] })],
    ['accuracy over 1', cp({ skills: [skill('rhythm.note.value', { accuracy: 1.1 })] })],
    ['half-life over a year', cp({ skills: [skill('rhythm.note.value', { halfLifeDays: 400 })] })],
    ['bad source', cp({ skills: [skill('rhythm.note.value', { source: 'teacher' as never })] })],
    ['extra key in a skill', { ...cp(), skills: { 'rhythm.note.value': { ...skill('rhythm.note.value'), note: 'hi' } } }],
    ['missing masteredAt', { ...cp(), skills: { 'rhythm.note.value': { ...skill('rhythm.note.value'), masteredAt: undefined } } }],
    ['1001 skills', cp({ skills: Array.from({ length: 1001 }, (_, i) => skill(`s.k${i}`)) })],
  ];
  it.each(bad)('refuses %s (22023) and stores nothing', async (_name, payload) => {
    const id = await u();
    expect((await saveFails(id, payload)).code).toBe('22023');
    expect(await countRows(h, 'mastery_checkpoints', id)).toBe(0);
  });

  it('the route\'s own validator refuses the same things (so a checkpoint the route takes is one the database takes)', () => {
    const schema = checkpointWireSchema();
    expect(schema.safeParse(cp()).success).toBe(true);
    for (const [name, payload] of bad) expect(schema.safeParse(payload).success, name).toBe(false);
  });

  it('refuses a request over 320 KiB (54000)', async () => {
    const id = await u();
    const huge = { ...cp(), pad: 'x'.repeat(330_000) };
    expect((await saveFails(id, huge)).code).toBe('54000');
  });

  it('takes a full-size checkpoint: 400 skills (about Grade 8) and every kind of badge', async () => {
    const id = await u();
    const big = cp({
      skills: Array.from({ length: 400 }, (_, i) => skill(`strand-${i % 9}.topic-${i}.part`, { halfLifeDays: 2.8284271247461903, accuracy: 0.8123456789, masteredAt: i % 3 ? null : T0 - i })),
      totals: { badges: ['first-steps', 'mastered-50', 'unit:harmony-1', 'unit:start/pulse', 'unit:2/rhythm-3', 'grade:start', 'weeks-12', 'steady-30'] },
    });
    expect((await save(id, big)).status).toBe('saved');
    expect((await readOwn(id))?.checkpoint).toEqual(normaliseCheckpoint(big));
  });
});

describe('the later checkpoint is kept and nothing goes down', () => {
  it('an older checkpoint from a slow device does not replace a newer one, but cannot lower anything either', async () => {
    const id = await h.newUser();
    const newer = cp({ settledThrough: T0 + 7 * DAY, skills: [skill('rhythm.note.value', { halfLifeDays: 9 })], totals: { xp: 500, streakDays: 4, bestStreakDays: 4 } });
    const older = cp({ settledThrough: T0, skills: [skill('rhythm.note.value', { halfLifeDays: 30 })], totals: { xp: 300, streakDays: 9, bestStreakDays: 9 } });
    await save(id, newer);
    const r = await save(id, older);
    expect(r.status).toBe('saved'); // best streak 9 is kept from it
    const back = (await readOwn(id))!.checkpoint;
    expect(back.settledThrough).toBe(T0 + 7 * DAY);
    expect(back.skills['rhythm.note.value']!.halfLifeDays).toBe(9);
    expect(back.totals).toMatchObject({ xp: 500, streakDays: 4, bestStreakDays: 9 });
  });

  it('mastered times, best streak, weeks met, badges, XP and placement never go down, and no skill is lost', async () => {
    const id = await h.newUser();
    await save(id, cp({
      skills: [skill('rhythm.note.value', { masteredAt: T0 - 9 * DAY }), skill('pitch.treble.lines')],
      totals: { xp: 900, bestStreakDays: 12, goalWeeksMet: 5, badges: ['first-steps', 'mastered-1'], placementAt: T0 - 20 * DAY },
    }));
    await save(id, cp({
      settledThrough: T0 + 7 * DAY,
      skills: [skill('rhythm.note.value', { masteredAt: T0 - 2 * DAY, halfLifeDays: 3 })],
      totals: { xp: 10, bestStreakDays: 2, goalWeeksMet: 1, badges: ['goal-met'], placementAt: T0 - 3 * DAY },
    }));
    const back = (await readOwn(id))!.checkpoint;
    expect(back.settledThrough).toBe(T0 + 7 * DAY);
    expect(back.skills['rhythm.note.value']).toMatchObject({ halfLifeDays: 3, masteredAt: T0 - 9 * DAY });
    expect(back.skills['pitch.treble.lines']).toBeDefined();
    expect(back.totals).toMatchObject({ xp: 900, bestStreakDays: 12, goalWeeksMet: 5, placementAt: T0 - 20 * DAY });
    expect(back.totals.badges).toEqual(['first-steps', 'goal-met', 'mastered-1']);
  });

  it('the weekly goal is the learner\'s latest choice, even from a checkpoint that is otherwise older', async () => {
    const id = await h.newUser();
    await save(id, cp({ settledThrough: T0 + 7 * DAY, totals: { weeklyGoalDays: 3 } }));
    await save(id, cp({ settledThrough: T0, totals: { weeklyGoalDays: 5 } }));
    const back = (await readOwn(id))!.checkpoint;
    expect(back.totals.weeklyGoalDays).toBe(5);
    expect(back.settledThrough).toBe(T0 + 7 * DAY);
  });

  it('a replay changes nothing: no new revision, and it does not count towards the cap', async () => {
    const id = await h.newUser();
    const c = cp();
    await save(id, c);
    for (let i = 0; i < 5; i++) expect(await save(id, c)).toEqual({ status: 'unchanged', revision: 1 });
    const n = await h.asOwner((s) => s.scalar<number>(`select n from private.user_write_counters where user_id = $1 and kind = 'checkpoint_hour'`, [id]));
    expect(n).toBe(1);
  });

  it('a direct write by the service role obeys the same rules (the trigger, not only the function)', async () => {
    const id = await h.newUser();
    await save(id, cp({ totals: { xp: 400, badges: ['first-steps'] } }));
    await h.asService((s) => s.run(`update public.mastery_checkpoints set xp = 0, badges = '{}' where user_id = $1`, [id]));
    expect((await readOwn(id))!.checkpoint.totals).toMatchObject({ xp: 400, badges: ['first-steps'] });
    expect((await h.asService((s) => s.fails(`update public.mastery_checkpoints set user_id = gen_random_uuid() where user_id = $1`, [id]))).code).toMatch(/42501|23503/);
  });
});

describe('guest merge: base revision', () => {
  it('writes when the account has not changed since the device looked, and refuses (conflict) when it has', async () => {
    const id = await h.newUser();
    expect(await save(id, cp({ totals: { xp: 10 } }), 0)).toEqual({ status: 'saved', revision: 1 });
    // Another device saved in between: revision 2.
    await save(id, cp({ settledThrough: T0 + 7 * DAY, totals: { xp: 20 } }));
    expect(await save(id, cp({ totals: { xp: 999 } }), 1)).toEqual({ status: 'conflict', revision: 2 });
    expect((await readOwn(id))!.checkpoint.totals.xp).toBe(20);
    expect((await save(id, cp({ settledThrough: T0 + 7 * DAY, totals: { xp: 999 } }), 2)).status).toBe('saved');
    // 0 means "the account had none": refused once a row exists.
    expect((await save(id, cp(), 0)).status).toBe('conflict');
  });
});

describe('caps', () => {
  const bumpTo = (id: string, kind: string, n: number) =>
    h.asOwner((s) => s.run(`update private.user_write_counters set n = $2 where user_id = $1 and kind = $3`, [id, n, kind]));

  it('60 changed writes an hour (53400); a new hour starts again', async () => {
    const id = await h.newUser();
    await save(id, cp({ totals: { xp: 1 } }));
    await bumpTo(id, 'checkpoint_hour', 59);
    expect((await save(id, cp({ totals: { xp: 2 } }))).status).toBe('saved');
    expect((await saveFails(id, cp({ totals: { xp: 3 } }))).code).toBe('53400');
    await h.asOwner((s) => s.run(`update private.user_write_counters set window_started_at = now() - interval '61 minutes' where user_id = $1 and kind = 'checkpoint_hour'`, [id]));
    expect((await save(id, cp({ totals: { xp: 3 } }))).status).toBe('saved');
  });

  it('400 changed writes a day (53400)', async () => {
    const id = await h.newUser();
    await save(id, cp({ totals: { xp: 1 } }));
    await bumpTo(id, 'checkpoint_day', 400);
    expect((await saveFails(id, cp({ totals: { xp: 2 } }))).code).toBe('53400');
  });

  it('the union of skills cannot grow past 1000 (22023)', async () => {
    const id = await h.newUser();
    await save(id, cp({ skills: Array.from({ length: 600 }, (_, i) => skill(`a.k${i}`)) }));
    expect((await saveFails(id, cp({ settledThrough: T0 + DAY, skills: Array.from({ length: 600 }, (_, i) => skill(`b.k${i}`)) }))).code).toBe('22023');
  });
});

describe('delete and export', () => {
  it('delete_my_account() leaves no checkpoint and no write counter behind', async () => {
    const id = await h.newUser();
    await save(id, cp());
    await h.asUser(id, (s) => s.run(`select public.delete_my_account()`));
    expect(await countRows(h, 'mastery_checkpoints', id)).toBe(0);
    expect(Number(await h.asOwner((s) => s.scalar(`select count(*) from private.user_write_counters where user_id = $1`, [id])))).toBe(0);
  });

  it('export_my_data() has the caller\'s checkpoint only, and null for a learner without one', async () => {
    const a = await h.newUser();
    const b = await h.newUser();
    await seedUserData(h, a);
    await save(a, cp({ totals: { xp: 321 } }));
    await save(b, cp({ totals: { xp: 654 } }));
    const out = await h.asUser(a, (s) => s.scalar<Record<string, any>>(`select public.export_my_data()`));
    expect(out.mastery_checkpoint).toMatchObject({ user_id: a, xp: 321 });
    expect(JSON.stringify(out)).not.toContain(b);
    expect(out.lesson_progress).toHaveLength(1); // the rest of the export is as before
    const c = await h.newUser();
    expect((await h.asUser(c, (s) => s.scalar<Record<string, any>>(`select public.export_my_data()`))).mastery_checkpoint).toBeNull();
  });
});

describe('the database and the device agree (reconcileCheckpoints)', () => {
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)]!;
  const IDS = ['rhythm.note.value', 'rhythm.rest.value', 'pitch.treble.lines', 'pitch.bass.spaces', 'keys.major.sharps'];
  const BADGES = ['first-steps', 'first-mix', 'mastered-1', 'unit:harmony-1', 'grade:1', 'weeks-4'];

  function randomCheckpoint(): Checkpoint {
    const skills = IDS.filter(() => rnd() < 0.6).map((id) =>
      skill(id, {
        halfLifeDays: 0.25 + rnd() * 100, accuracy: rnd(), lastAt: T0 - Math.floor(rnd() * 30) * DAY, sessions: Math.floor(rnd() * 20),
        lapses: Math.floor(rnd() * 3), masteredAt: rnd() < 0.4 ? T0 - Math.floor(rnd() * 20) * DAY : null, source: pick(['practice', 'placement'] as const),
      }));
    const freeze = rnd() < 0.5 ? { freezeWeek: rnd() < 0.5 ? null : 2900 + Math.floor(rnd() * 3), freezeUsed: Math.floor(rnd() * 2) } : {};
    return cp({
      settledThrough: T0 + pick([0, 0, 7, 14]) * DAY,
      skills,
      totals: {
        xp: Math.floor(rnd() * 2000), streakDays: Math.floor(rnd() * 10), streakLastDay: rnd() < 0.3 ? null : 20390 + Math.floor(rnd() * 5),
        bestStreakDays: Math.floor(rnd() * 15), goalWeeksMet: Math.floor(rnd() * 6), goalRunWeeks: Math.floor(rnd() * 3),
        goalLastWeek: rnd() < 0.3 ? null : 2910, weeklyGoalDays: pick([2, 3, 5]), badges: BADGES.filter(() => rnd() < 0.3),
        placementAt: rnd() < 0.5 ? null : T0 - Math.floor(rnd() * 40) * DAY, ...freeze,
      },
    });
  }

  it('on 40 generated pairs the stored row equals reconcileCheckpoints(stored, incoming)', { timeout: 60_000 }, async () => {
    for (let i = 0; i < 40; i++) {
      const id = await h.newUser();
      const first = randomCheckpoint();
      const second = randomCheckpoint();
      await save(id, first);
      await save(id, second);
      const back = (await readOwn(id))!.checkpoint;
      expect(back, `case ${i}`).toEqual(reconcileCheckpoints(first, second));
    }
  });
});
