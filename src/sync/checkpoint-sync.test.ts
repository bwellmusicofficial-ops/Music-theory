// @vitest-environment node
/**
 * Mastery checkpoint sync (D2), end to end without a browser: devices with their own storage and engine, the REAL
 * route handlers over the memory backend (whose checkpoint rules are checked against the SQL of 0007 in
 * src/accounts/progress/contract.test.ts and src/db/mastery-migration.test.ts).
 */
import { describe, expect, it } from 'vitest';
import { MASTERY_KEY } from '@/mastery/store';
import type { Checkpoint, SkillState } from '@/mastery/types';
import { emptyCheckpoint } from '@/mastery/checkpoint';
import { readCheckpoint, writeCheckpoint } from './local-cache';
import { createDevice, createServer, flush, lessonProgress, type Device, type Server } from './test-support';

process.env.NEXT_PUBLIC_ACCOUNTS_ENABLED = '1';

const DAY = 86_400_000;
const T = Date.UTC(2026, 9, 5); // a Monday, well in the past

const skill = (id: string, over: Partial<SkillState> = {}): SkillState => ({
  skill: id, halfLifeDays: 4, accuracy: 0.85, lastAt: T - DAY, sessions: 3, lapses: 0, masteredAt: null, source: 'practice', ...over,
});
function cp(over: { settledThrough?: number; skills?: SkillState[]; totals?: Partial<Checkpoint['totals']> } = {}): Checkpoint {
  return {
    version: 1,
    settledThrough: over.settledThrough ?? T,
    skills: Object.fromEntries((over.skills ?? [skill('rhythm.note.value')]).map((s) => [s.skill, s])),
    totals: { ...emptyCheckpoint().totals, ...over.totals },
  };
}

const on = (server: Server) => createDevice(server, { checkpoints: true });
async function account(server: Server, d: Device) {
  const store = await server.backend.progress(d.jar);
  return store!.checkpoint();
}
/** The mastery store saved a checkpoint on this device (what `syncCheckpoint()` reports). */
function saveLocal(d: Device, c: Checkpoint) {
  writeCheckpoint(d.storage, c);
  d.engine.enqueueCheckpoint();
}

describe('checkpoint sync between devices of one account', () => {
  it('a checkpoint saved on one device reaches the account and then another device at sign-in', async () => {
    const server = createServer({ checkpoints: true });
    const a = on(server);
    const user = await a.signUp();
    a.engine.signedIn(user);
    await flush();
    const mine = cp({ skills: [skill('rhythm.note.value', { masteredAt: T - 3 * DAY })], totals: { xp: 420, badges: ['first-steps'] } });
    saveLocal(a, mine);
    await flush();
    expect((await account(server, a))?.checkpoint).toMatchObject({ settledThrough: T, totals: { xp: 420, badges: ['first-steps'] } });
    expect(a.engine.getStatus().pending).toBe(0);

    const b = on(server);
    b.engine.signedIn(await b.signIn(user.codeName));
    await flush();
    expect(readCheckpoint(b.storage)).toEqual((await account(server, a))!.checkpoint);
  });

  it('a slow device\'s older checkpoint does not replace the newer one, and lowers nothing; both devices end the same', async () => {
    const server = createServer({ checkpoints: true });
    const a = on(server);
    const user = await a.signUp();
    a.engine.signedIn(user);
    const b = on(server);
    b.engine.signedIn(await b.signIn(user.codeName));
    await flush();
    saveLocal(a, cp({ settledThrough: T + 7 * DAY, skills: [skill('rhythm.note.value', { halfLifeDays: 9, masteredAt: T - 2 * DAY })], totals: { xp: 500, bestStreakDays: 3 } }));
    await flush();
    saveLocal(b, cp({ settledThrough: T, skills: [skill('rhythm.note.value', { halfLifeDays: 2, masteredAt: T - 6 * DAY }), skill('pitch.treble.lines')], totals: { xp: 300, bestStreakDays: 8, badges: ['placed'] } }));
    await flush();
    const acc = (await account(server, a))!.checkpoint;
    expect(acc.settledThrough).toBe(T + 7 * DAY);
    expect(acc.skills['rhythm.note.value']).toMatchObject({ halfLifeDays: 9, masteredAt: T - 6 * DAY });
    expect(acc.skills['pitch.treble.lines']).toBeDefined();
    expect(acc.totals).toMatchObject({ xp: 500, bestStreakDays: 8, badges: ['placed'] });
    await a.engine.pull();
    await b.engine.pull();
    await flush();
    expect(readCheckpoint(a.storage)).toEqual(acc);
    expect(readCheckpoint(b.storage)).toEqual(acc);
    // Pulling again changes nothing and sends nothing.
    const before = server.requests.length;
    await a.engine.pull();
    await flush();
    expect(server.requests.slice(before).map((r) => r.path)).toEqual(['/api/account/progress']);
  });

  it('a checkpoint the device has that the account lacks is sent on the next pull (self-healing after a refused write)', async () => {
    const server = createServer({ checkpoints: true });
    const a = on(server);
    a.engine.signedIn(await a.signUp());
    await flush();
    writeCheckpoint(a.storage, cp({ totals: { xp: 77 } })); // saved, but never queued (say the write was rate limited)
    await a.engine.pull();
    await flush();
    expect((await account(server, a))?.checkpoint.totals.xp).toBe(77);
  });

  it('signing out removes the account\'s checkpoint from the device', async () => {
    const server = createServer({ checkpoints: true });
    const a = on(server);
    a.engine.signedIn(await a.signUp());
    await flush();
    saveLocal(a, cp({ totals: { xp: 10 } }));
    await flush();
    await a.engine.prepareSignOut();
    await a.signOut();
    expect(a.storage.getItem(MASTERY_KEY)).toBeNull();
  });
});

describe('guest merge on first sign-in', () => {
  async function accountWith(server: Server, c: Checkpoint) {
    const a = on(server);
    const user = await a.signUp();
    a.engine.signedIn(user);
    await flush();
    saveLocal(a, c);
    await flush();
    return { a, user };
  }

  it('adds XP once, keeps the stronger state of each skill and the earliest mastered time, joins badges, lowers nothing', async () => {
    const server = createServer({ checkpoints: true });
    const { a, user } = await accountWith(server, cp({
      skills: [skill('rhythm.note.value', { halfLifeDays: 9, masteredAt: T - 5 * DAY })],
      totals: { xp: 500, bestStreakDays: 4, badges: ['first-steps'] },
    }));
    const g = on(server);
    await g.sink.saveLessonProgress(lessonProgress());
    writeCheckpoint(g.storage, cp({
      skills: [skill('rhythm.note.value', { halfLifeDays: 30, masteredAt: T - 9 * DAY }), skill('pitch.treble.lines', { halfLifeDays: 3 })],
      totals: { xp: 200, bestStreakDays: 7, badges: ['placed'] },
    }));
    g.engine.signedIn(await g.signIn(user.codeName));
    await flush();
    expect(g.engine.getStatus().phase).toBe('offered');
    expect(await g.engine.addGuestProgress()).toBe(true);
    await flush();

    const acc = (await account(server, g))!.checkpoint;
    expect(acc.totals).toMatchObject({ xp: 700, bestStreakDays: 7, badges: ['first-steps', 'placed'] });
    expect(acc.skills['rhythm.note.value']).toMatchObject({ halfLifeDays: 30, masteredAt: T - 9 * DAY });
    expect(acc.skills['pitch.treble.lines']).toMatchObject({ halfLifeDays: 3 });
    expect(readCheckpoint(g.storage)).toEqual(acc);

    // Nothing is added a second time by later pulls on either device.
    await g.engine.pull();
    await a.engine.pull();
    await flush();
    expect((await account(server, g))!.checkpoint.totals.xp).toBe(700);
    expect(readCheckpoint(a.storage)?.totals.xp).toBe(700);
  });

  it('if the account\'s checkpoint changes during the merge, the merge is redone against it (XP still added once)', async () => {
    const server = createServer({ checkpoints: true });
    const { user } = await accountWith(server, cp({ totals: { xp: 500 } }));
    const g = on(server);
    await g.sink.saveLessonProgress(lessonProgress());
    writeCheckpoint(g.storage, cp({ totals: { xp: 200 } }));
    g.engine.signedIn(await g.signIn(user.codeName));
    let once = true;
    server.state.beforeMerge = async (jar) => {
      if (!once) return;
      once = false;
      // Another device of the account saves a later checkpoint between our look and our save.
      const store = await server.backend.progress(jar);
      await store!.saveCheckpoint(cp({ settledThrough: T + 7 * DAY, totals: { xp: 800 } }));
    };
    expect(await g.engine.addGuestProgress()).toBe(true);
    await flush();
    expect(server.requests.filter((r) => r.path.endsWith('/merge'))).toHaveLength(2);
    const acc = (await account(server, g))!.checkpoint;
    expect(acc.settledThrough).toBe(T + 7 * DAY);
    expect(acc.totals.xp).toBe(1000);
  });

  it('a learner new to accounts: the guest checkpoint becomes the account\'s', async () => {
    const server = createServer({ checkpoints: true });
    const g = on(server);
    await g.sink.saveLessonProgress(lessonProgress());
    writeCheckpoint(g.storage, cp({ totals: { xp: 260, weeklyGoalDays: 5 } }));
    g.engine.signedIn(await g.signUp());
    expect(await g.engine.addGuestProgress()).toBe(true);
    await flush();
    expect((await account(server, g))!.checkpoint.totals).toMatchObject({ xp: 260, weeklyGoalDays: 5 });
  });

  it('"Not now", then adding the set-aside progress later, merges the set-aside checkpoint into the account\'s', async () => {
    const server = createServer({ checkpoints: true });
    const { user } = await accountWith(server, cp({ totals: { xp: 500 } }));
    const g = on(server);
    await g.sink.saveLessonProgress(lessonProgress());
    writeCheckpoint(g.storage, cp({ totals: { xp: 40 } }));
    g.engine.signedIn(await g.signIn(user.codeName));
    await flush();
    g.engine.keepSeparate();
    await flush();
    expect(readCheckpoint(g.storage)?.totals.xp).toBe(500); // the account's, shown while the guest's is set aside
    expect(await g.engine.addSetAsideProgress()).toBe(true);
    await flush();
    expect((await account(server, g))!.checkpoint.totals.xp).toBe(540);
    expect(readCheckpoint(g.storage)?.totals.xp).toBe(540);
  });
});

describe('switch: until 0007 is applied nothing about checkpoints is sent or read', () => {
  it('no checkpoint in any request or snapshot, and the device\'s own checkpoint is left exactly as it was', async () => {
    const server = createServer();
    const g = createDevice(server);
    await g.sink.saveLessonProgress(lessonProgress());
    const mine = cp({ totals: { xp: 99 } });
    writeCheckpoint(g.storage, mine);
    const before = g.storage.getItem(MASTERY_KEY);
    g.engine.signedIn(await g.signUp());
    expect(await g.engine.addGuestProgress()).toBe(true);
    g.engine.enqueueCheckpoint();
    await flush();
    await g.engine.pull();
    await flush();
    for (const r of server.requests) expect(JSON.stringify(r.body ?? {})).not.toMatch(/checkpoint|settledThrough/);
    expect(await (await server.backend.progress(g.jar))!.snapshot()).not.toHaveProperty('checkpoint');
    expect(g.storage.getItem(MASTERY_KEY)).toBe(before);
  });
});

describe('badge ids', () => {
  it('accepts the ids motivation writes, including grade/unit for unit badges, and rejects others', async () => {
    const { BADGE_ID } = await import('./wire');
    const { unitBadge, gradeBadge } = await import('@/mastery/motivation');
    for (const ok of ['first-steps', 'mastered-10', unitBadge('start/pulse'), unitBadge('2/rhythm-3'), gradeBadge('start'), gradeBadge('3')]) {
      expect(BADGE_ID.test(ok), ok).toBe(true);
    }
    for (const bad of ['Unit:start', 'unit:start/', 'unit:/pulse', 'unit:a/b/c', 'unit:start pulse', '../x']) {
      expect(BADGE_ID.test(bad), bad).toBe(false);
    }
  });
});
