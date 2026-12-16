import { describe, expect, it } from 'vitest';
import { ATTEMPTS_KEY, MAX_ATTEMPTS, createLocalProgressSink, setAttemptTrimmer } from '../lesson/progress/local';
import { MOCK_RESULTS_KEY } from '../mock/store';
import { PROGRESS_STORAGE_KEYS } from '../sync/local-cache';
import { currentModel, emptyCheckpoint, emptyTotals } from './checkpoint';
import { mistakeBank } from './mistakes';
import { SETTLE_WINDOW_MS } from './params';
import {
  MASTERY_KEY, MIX_KEY, createMasteryStore, modelNow, parseCheckpoint, settleCheckpoint, settleOnOpen, trimAttempts,
  weekStartMs, type StoredMix,
} from './store';
import { attempt, DAY, MIN, OPTS, randomAttempts, T0, utcClock } from './test-util';
import type { AttemptEvent, Checkpoint } from './types';

class MemStorage implements Storage {
  data = new Map<string, string>();
  failWrites = false;
  failReads = false;
  get length() { return this.data.size; }
  clear() { this.data.clear(); }
  getItem(k: string) { if (this.failReads) throw new Error('blocked'); return this.data.get(k) ?? null; }
  key(i: number) { return [...this.data.keys()][i] ?? null; }
  removeItem(k: string) { this.data.delete(k); }
  setItem(k: string, v: string) { if (this.failWrites) throw new Error('full'); this.data.set(k, v); }
}

function seeded(attempts: AttemptEvent[], extra: Record<string, string> = {}): MemStorage {
  const s = new MemStorage();
  s.setItem(ATTEMPTS_KEY, JSON.stringify(attempts));
  for (const [k, v] of Object.entries(extra)) s.setItem(k, v);
  return s;
}

/** Many answers a day for `days` days, so most days are practice days (10+ runs). */
function busy(seed: number, days: number): AttemptEvent[] {
  return randomAttempts(seed, days, days * 9);
}
const whole = (a: readonly AttemptEvent[], now: number) => modelNow(emptyCheckpoint(), a, [], now, OPTS, utcClock);

describe('weekStartMs', () => {
  it('finds the Monday 00:00 of the week', () => {
    expect(weekStartMs(T0 + 3 * DAY + 5 * MIN, utcClock)).toBe(T0);
    expect(weekStartMs(T0, utcClock)).toBe(T0);
    expect(weekStartMs(T0 - 1, utcClock)).toBe(T0 - 7 * DAY);
  });
});

describe('checkpoint storage', () => {
  it('round-trips and writes nothing for a learner with no answers', () => {
    const s = new MemStorage();
    const store = createMasteryStore({ storage: s, clock: utcClock });
    store.open(T0);
    expect(s.getItem(MASTERY_KEY)).toBeNull();
    const cp: Checkpoint = { ...emptyCheckpoint(), settledThrough: T0, totals: { ...emptyTotals(), xp: 42, badges: ['b', 'a'] } };
    store.writeCheckpoint(cp);
    expect(store.readCheckpoint()).toEqual({ ...cp, totals: { ...cp.totals, badges: ['a', 'b'] } });
  });

  it('an old checkpoint without the freeze fields still loads', () => {
    const old = { version: 1, settledThrough: 5, skills: {}, totals: emptyTotals() };
    const cp = parseCheckpoint(JSON.stringify(old));
    expect(cp).not.toBeNull();
    expect(cp?.totals.freezeWeek).toBeUndefined();
  });

  it.each([
    ['not json', '{oops'],
    ['an array', '[]'],
    ['wrong version', JSON.stringify({ version: 2, settledThrough: 0, skills: {}, totals: emptyTotals() })],
    ['negative settled', JSON.stringify({ version: 1, settledThrough: -5, skills: {}, totals: emptyTotals() })],
    ['bad totals', JSON.stringify({ version: 1, settledThrough: 0, skills: {}, totals: { xp: 'lots' } })],
    ['mismatched skill key', JSON.stringify({ version: 1, settledThrough: 0, totals: emptyTotals(), skills: { a: { skill: 'b', halfLifeDays: 1, accuracy: 1, lastAt: 0, sessions: 1, lapses: 0, masteredAt: null, source: 'practice' } } })],
    ['null', 'null'],
  ])('corrupt data (%s) is rebuilt from the answers', (_n, text) => {
    const attempts = busy(3, 30);
    const now = T0 + 40 * DAY;
    const s = seeded(attempts, { [MASTERY_KEY]: text });
    const r = createMasteryStore({ storage: s, clock: utcClock }).open(now);
    expect(r.rebuilt).toBe(true);
    const w = whole(attempts, now);
    expect({ skills: r.model.skills, totals: r.model.totals }).toEqual({ skills: w.skills, totals: w.totals });
    expect(parseCheckpoint(s.getItem(MASTERY_KEY))).toEqual(r.checkpoint);
  });

  it('never throws when storage is blocked, full or missing', () => {
    const s = seeded(busy(4, 20));
    s.failReads = true;
    expect(() => createMasteryStore({ storage: s, clock: utcClock }).open(T0 + 30 * DAY)).not.toThrow();
    s.failReads = false;
    s.failWrites = true;
    const r = createMasteryStore({ storage: s, clock: utcClock }).open(T0 + 40 * DAY);
    expect(Object.keys(r.model.skills).length).toBeGreaterThan(0);
    expect(() => createMasteryStore({ storage: undefined, clock: utcClock }).writeMix({ day: 1, seed: 1, position: 0, plan: {} as never })).not.toThrow();
  });

  it('garbage rows in answers and mock results are ignored', () => {
    const s = new MemStorage();
    s.setItem(ATTEMPTS_KEY, JSON.stringify([attempt({ atMs: T0 }), { nope: 1 }, attempt({ at: 'never' })]));
    s.setItem(MOCK_RESULTS_KEY, '[{"bad":true}]');
    const r = createMasteryStore({ storage: s, clock: utcClock }).open(T0 + DAY);
    expect(r.attempts).toHaveLength(1);
  });
});

describe('settle on open', () => {
  it('opening twice changes nothing (stored text and model)', () => {
    const attempts = busy(5, 45);
    const now = T0 + 50 * DAY;
    const s = seeded(attempts);
    const store = createMasteryStore({ storage: s, clock: utcClock });
    const a = store.open(now);
    const text = s.getItem(MASTERY_KEY);
    const b = store.open(now);
    expect(s.getItem(MASTERY_KEY)).toBe(text);
    expect(b.model).toEqual(a.model);
    expect(b.checkpoint).toEqual(a.checkpoint);
    // a later open on the same day too
    expect(store.open(now + 3 * MIN).checkpoint).toEqual(a.checkpoint);
  });

  it('settles at a Monday start and leaves at least 7 days unsettled', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const now = T0 + (30 + seed) * DAY + seed * 77 * MIN;
      const cp = settleOnOpen(emptyCheckpoint(), busy(seed, 40), [], now, OPTS, utcClock);
      expect(cp.settledThrough).toBeGreaterThan(0);
      expect(utcClock.weekIndex(cp.settledThrough)).not.toBe(utcClock.weekIndex(cp.settledThrough - 1));
      expect(cp.settledThrough).toBeLessThanOrEqual(now - SETTLE_WINDOW_MS);
    }
  });

  it('the model after settling equals folding everything: skills, XP, streak, goal weeks, badges', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const attempts = busy(seed, 50);
      // open on several days, as a real learner would, each settling a little more
      let cp = emptyCheckpoint();
      for (let d = 10; d <= 60; d += 7) cp = settleOnOpen(cp, attempts, [], T0 + d * DAY + 9 * 60 * MIN, OPTS, utcClock);
      const now = T0 + 60 * DAY + 9 * 60 * MIN;
      const settled = modelNow(cp, attempts, [], now, OPTS, utcClock);
      const direct = whole(attempts, now);
      expect(settled.skills).toEqual(direct.skills);
      expect(settled.totals.xp).toBe(direct.totals.xp);
      expect(settled.totals.streakDays).toBe(direct.totals.streakDays);
      expect(settled.totals.bestStreakDays).toBe(direct.totals.bestStreakDays);
      expect(settled.totals.goalWeeksMet).toBe(direct.totals.goalWeeksMet);
      expect(settled.totals.goalRunWeeks).toBe(direct.totals.goalRunWeeks);
      expect(settled.totals.badges).toEqual(direct.totals.badges);
    }
  }, 60_000);

  it('a streak carries across a checkpoint with the weekly rest day already used', () => {
    // 10 answers a day: practised Mon-Wed week 1, skipped Thu (rest day used), practised Fri, skipped Sat, then Sun..
    const days = [0, 1, 2, 4, 5, 7, 8]; // Thu rest day used; Sun missed too, so day 7 starts a new streak
    const attempts: AttemptEvent[] = [];
    for (const d of days) for (let i = 0; i < 10; i++) attempts.push(attempt({ questionId: `q${i}`, atMs: T0 + d * DAY + 10 * 60 * MIN + i * 2 * MIN }));
    const now = T0 + 12 * DAY;
    const cp = settleCheckpoint(emptyCheckpoint(), attempts, [], T0 + 7 * DAY, OPTS, utcClock);
    expect(cp.settledThrough).toBe(T0 + 7 * DAY);
    expect(cp.totals.freezeUsed).toBe(1); // Thu used the week's rest day
    const a = modelNow(cp, attempts, [], now, OPTS, utcClock).totals;
    const b = whole(attempts, now).totals;
    expect({ s: a.streakDays, best: a.bestStreakDays }).toEqual({ s: b.streakDays, best: b.bestStreakDays });
    expect(a.streakDays).toBe(2);
    expect(a.bestStreakDays).toBe(5);
  });

  it('a week is never split: the weekly goal counts the same settled or not', () => {
    const days = [0, 1, 2, 7, 8, 9, 10, 14]; // goal 3: weeks 1 and 2 met
    const attempts: AttemptEvent[] = [];
    for (const d of days) for (let i = 0; i < 10; i++) attempts.push(attempt({ questionId: `q${i}`, atMs: T0 + d * DAY + 600_000 + i * 120_000 }));
    const now = T0 + 20 * DAY;
    const cp = settleOnOpen(emptyCheckpoint(), attempts, [], now, OPTS, utcClock);
    expect(cp.settledThrough).toBe(T0 + 7 * DAY);
    expect(modelNow(cp, attempts, [], now, OPTS, utcClock).totals).toEqual(whole(attempts, now).totals);
  });

  it('does not settle anything newer than 7 days, and ignores a bad clock', () => {
    const attempts = busy(8, 5);
    expect(settleOnOpen(emptyCheckpoint(), attempts, [], T0 + 8 * DAY, OPTS, utcClock).settledThrough).toBeLessThanOrEqual(T0 + DAY);
    const cp = emptyCheckpoint();
    expect(settleOnOpen(cp, attempts, [], NaN, OPTS, utcClock)).toBe(cp);
  });
});

describe('trimming', () => {
  function many(days: number, perDay: number): AttemptEvent[] {
    const out: AttemptEvent[] = [];
    for (let d = 0; d < days; d++) {
      for (let i = 0; i < perDay; i++) {
        const wrong = (d * 7 + i) % 5 === 0;
        out.push(attempt({ skill: `skill.${i % 3}`, lessonId: `l${i % 3}`, questionId: `q${i % 11}`, correct: !wrong, score: wrong ? 0 : 1, atMs: T0 + d * DAY + 9 * 3600_000 + i * 90_000 }));
      }
    }
    return out;
  }

  it('settles first, then drops only answers the checkpoint holds; model and mistake bank are unchanged', () => {
    const all = many(40, 58); // 2320 answers
    const now = T0 + 40 * DAY;
    const r = trimAttempts({ attempts: all, cap: MAX_ATTEMPTS, checkpoint: emptyCheckpoint(), mocks: [], opts: OPTS, clock: utcClock });
    // settle never cuts inside a local day, so up to a day of unsettled answers can stay over the cap
    expect(r.kept.length).toBeLessThanOrEqual(MAX_ATTEMPTS + 58);
    expect(r.kept.length).toBeGreaterThan(MAX_ATTEMPTS - 130);
    const dropped = all.filter((a) => !r.kept.includes(a));
    expect(dropped.length).toBeGreaterThan(0);
    for (const d of dropped) expect(Date.parse(d.at)).toBeLessThan(r.checkpoint.settledThrough);
    const m = modelNow(r.checkpoint, r.kept, [], now, OPTS, utcClock);
    const w = whole(all, now);
    expect({ skills: m.skills, totals: m.totals }).toEqual({ skills: w.skills, totals: w.totals });
    // Same open mistakes. Only `firstAt` (earliest miss "still on record", never used to choose questions) can move.
    const noFirst = (l: ReturnType<typeof mistakeBank>) => l.map((m) => ({ ...m, firstAt: 0 }));
    expect(noFirst(mistakeBank(r.kept, utcClock, now, OPTS))).toEqual(noFirst(mistakeBank(all, utcClock, now, OPTS)));
    // the oldest are what went, so everything from the last 30 days is still held
    const cut30 = now - 30 * DAY;
    expect(r.kept.filter((a) => Date.parse(a.at) >= cut30).length).toBe(all.filter((a) => Date.parse(a.at) >= cut30).length);
  });

  it('keeps unsettled answers rather than lose them, up to the hard ceiling', () => {
    // 2100 answers all in one local day: settle cannot cut inside a day.
    const day: AttemptEvent[] = Array.from({ length: 2100 }, (_, i) => attempt({ questionId: `q${i % 9}`, atMs: T0 + 20 * DAY + i * 30_000 }));
    const soft = trimAttempts({ attempts: day, cap: 2000, checkpoint: emptyCheckpoint(), mocks: [], opts: OPTS, clock: utcClock });
    expect(soft.kept).toHaveLength(2100);
    const hard = trimAttempts({ attempts: day, cap: 2000, hardCeiling: 2050, checkpoint: emptyCheckpoint(), mocks: [], opts: OPTS, clock: utcClock });
    expect(hard.kept).toHaveLength(2050);
    expect(hard.kept[0]).toBe(day[50]);
  });

  it('through the lesson sink: recordAttempt over the cap settles first', async () => {
    const all = many(40, 58);
    const s = seeded(all.slice(0, MAX_ATTEMPTS));
    const store = createMasteryStore({ storage: s, clock: utcClock });
    setAttemptTrimmer(store.trimmer());
    try {
      const sink = createLocalProgressSink(s);
      for (const a of all.slice(MAX_ATTEMPTS)) await sink.recordAttempt(a);
      const kept = JSON.parse(s.getItem(ATTEMPTS_KEY) as string) as AttemptEvent[];
      expect(kept.length).toBeLessThanOrEqual(MAX_ATTEMPTS + 58);
      const cp = store.readCheckpoint() as Checkpoint;
      expect(cp.settledThrough).toBeGreaterThan(0);
      const now = T0 + 40 * DAY;
      expect(currentModel(cp, kept, [], OPTS, utcClock, now).skills).toEqual(currentModel(emptyCheckpoint(), all, [], OPTS, utcClock, now).skills);
    } finally {
      setAttemptTrimmer(null);
    }
  });

  it('without a trimmer the sink still caps (oldest first)', async () => {
    const s = seeded(many(40, 50).slice(0, MAX_ATTEMPTS));
    await createLocalProgressSink(s).recordAttempt(attempt({ atMs: T0 + 90 * DAY }));
    expect(JSON.parse(s.getItem(ATTEMPTS_KEY) as string)).toHaveLength(MAX_ATTEMPTS);
  });
});

describe('mix plan storage', () => {
  const plan = {
    status: 'ready', mode: 'daily', budgetSeconds: 300, plannedSeconds: 280, backlog: false, fixupsOpen: 0,
    items: [{ kind: 'due', skill: 's', lessonId: 'l', pool: 'practice', questionId: 'q', generated: false, step: 'practice', seconds: 20, question: { id: 'q' } }],
  } as unknown as StoredMix['plan'];
  const mix: StoredMix = { day: 100, seed: 7, position: 1, plan };

  it('round-trips for the same day and reads as none on another day', () => {
    const s = new MemStorage();
    const store = createMasteryStore({ storage: s, clock: utcClock });
    store.writeMix(mix);
    expect(store.readMix(100)).toEqual(mix);
    expect(store.readMix(101)).toBeNull();
    expect(s.getItem(MIX_KEY)).toBeNull(); // stale plan removed
  });

  it.each([['junk', 'zzz'], ['position past the end', JSON.stringify({ version: 1, day: 100, seed: 1, position: 9, plan: {} })], ['bad plan', JSON.stringify({ version: 1, day: 100, seed: 1, position: 0, plan: { status: 'x' } })]])(
    'corrupt mix (%s) reads as none',
    (_n, text) => {
      const s = new MemStorage();
      s.setItem(MIX_KEY, text);
      expect(createMasteryStore({ storage: s, clock: utcClock }).readMix(100)).toBeNull();
    },
  );
});

describe('progress keys', () => {
  it('export, delete and reset cover the new keys', () => {
    expect(PROGRESS_STORAGE_KEYS).toContain(MASTERY_KEY);
    expect(PROGRESS_STORAGE_KEYS).toContain(MIX_KEY);
  });
});

describe('stored shapes are checked by hand', () => {
  const good = () => {
    const cp = emptyCheckpoint();
    cp.skills.a = { skill: 'a', halfLifeDays: 2, accuracy: 0.9, lastAt: 5, sessions: 1, lapses: 0, masteredAt: null, source: 'practice' };
    return JSON.parse(JSON.stringify(cp));
  };
  const parse = (cp: unknown) => parseCheckpoint(JSON.stringify(cp));

  it('accepts a good checkpoint and refuses each kind of bad field', () => {
    expect(parse(good())).not.toBeNull();
    const bad: ((c: ReturnType<typeof good>) => void)[] = [
      (c) => { c.version = 2; },
      (c) => { c.settledThrough = -1; },
      (c) => { c.skills.a.accuracy = 1.5; },
      (c) => { c.skills.a.halfLifeDays = 'x'; },
      (c) => { c.skills.a.source = 'other'; },
      (c) => { c.skills.a.sessions = 1.5; },
      (c) => { c.skills.b = c.skills.a; },
      (c) => { c.totals.weeklyGoalDays = 9; },
      (c) => { c.totals.xp = Infinity; },
      (c) => { c.totals.badges = [1]; },
      (c) => { c.skills = []; },
    ];
    for (const mutate of bad) {
      const c = good();
      mutate(c);
      expect(parse(c)).toBeNull();
    }
    expect(parseCheckpoint('{')).toBeNull();
    expect(parseCheckpoint(null)).toBeNull();
  });

  it('refuses a saved mix whose items are the wrong shape, and removes it', () => {
    const s = new MemStorage();
    const store = createMasteryStore({ storage: s, clock: utcClock });
    const plan = { status: 'ready', mode: 'daily', items: [{ kind: 'nope' }], budgetSeconds: 300, plannedSeconds: 0, backlog: false, fixupsOpen: 0 };
    s.setItem(MIX_KEY, JSON.stringify({ version: 1, day: 3, seed: 0, position: 0, plan }));
    expect(store.readMix(3)).toBeNull();
    expect(s.getItem(MIX_KEY)).toBeNull();
  });
});
