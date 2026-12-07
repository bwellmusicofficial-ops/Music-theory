import { describe, expect, it } from 'vitest';
import { createRng } from '../engine/rng';
import { emptyTotals } from './checkpoint';
import {
  BADGE,
  badgesEarned,
  cleanGoalDays,
  dayStreak,
  foldMotivation,
  levelOf,
  levelStartXp,
  newBadges,
  practiceDays,
  weekGoal,
  weeksInARow,
  type BadgeInputs,
} from './motivation';
import { DAY_MS } from './params';
import { attempt, DAY, MIN, T0, utcClock } from './test-util';
import type { DayClock, Run, Totals } from './types';

const D0 = utcClock.dayIndex(T0); // a Monday
const W0 = utcClock.weekIndex(T0);

/** n runs on one local day (offset from the Monday), at a given hour. */
function runsOn(clock: DayClock, ms: number, n: number): Run[] {
  return Array.from({ length: n }, (_, i) => {
    const at = ms + i * MIN;
    return {
      lessonId: 'l',
      step: 'practice' as const,
      questionId: `q${i}`,
      skill: 'skill.a',
      type: 'tap-rhythm' as const,
      at,
      first: attempt({ atMs: at, questionId: `q${i}` }),
    };
  });
}
const dayRuns = (offset: number, n = 10, hour = 10): Run[] => runsOn(utcClock, T0 + offset * DAY + hour * 60 * MIN, n);
const daysOf = (...offsets: number[]): Set<number> => new Set(offsets.map((o) => D0 + o));

describe('levels', () => {
  it('starts levels at 50 n (n - 1) XP', () => {
    expect([1, 2, 3, 4, 5, 10, 20].map(levelStartXp)).toEqual([0, 100, 300, 600, 1000, 4500, 19000]);
    expect(levelOf(0)).toEqual({ level: 1, xpIntoLevel: 0, xpForNext: 100, xpToNext: 100 });
    expect(levelOf(99).level).toBe(1);
    expect(levelOf(100)).toEqual({ level: 2, xpIntoLevel: 0, xpForNext: 200, xpToNext: 200 });
    expect(levelOf(4499).level).toBe(9);
    expect(levelOf(4500).level).toBe(10);
    expect(levelOf(19000).level).toBe(20);
  });
  it('treats bad numbers as 0', () => {
    expect(levelOf(-5).level).toBe(1);
    expect(levelOf(NaN).level).toBe(1);
  });
  it('never goes down as XP rises, and is right at every boundary', () => {
    let prev = 1;
    for (let xp = 0; xp < 30000; xp += 7) {
      const v = levelOf(xp);
      expect(v.level).toBeGreaterThanOrEqual(prev);
      expect(levelStartXp(v.level)).toBeLessThanOrEqual(xp);
      expect(levelStartXp(v.level + 1)).toBeGreaterThan(xp);
      expect(v.xpIntoLevel + v.xpToNext).toBe(v.xpForNext);
      prev = v.level;
    }
    for (let n = 1; n < 400; n++) {
      expect(levelOf(levelStartXp(n)).level).toBe(n);
      if (n > 1) expect(levelOf(levelStartXp(n) - 1).level).toBe(n - 1);
    }
  });
});

describe('practice days', () => {
  it('needs 10 runs on a local day; games and other days do not add up', () => {
    const runs = [...dayRuns(0, 10), ...dayRuns(1, 9), ...dayRuns(2, 5), ...dayRuns(2, 5, 12)];
    expect([...practiceDays(runs, utcClock)]).toEqual([D0, D0 + 2]);
  });
});

describe('weekly goal: a week of practice', () => {
  it('shows days done, then met on the third practice day, and pays +100 XP once', () => {
    const goal = 3;
    const mon = daysOf(0);
    expect(weekGoal(mon, W0, goal, utcClock)).toMatchObject({ done: 1, met: false, remaining: 2 });
    const wed = daysOf(0, 2);
    expect(weekGoal(wed, W0, goal, utcClock)).toMatchObject({ done: 2, met: false });
    const fri = daysOf(0, 2, 4);
    const view = weekGoal(fri, W0, goal, utcClock);
    expect(view).toMatchObject({ done: 3, met: true, remaining: 0 });
    expect(view.days.map((d) => d.practised)).toEqual([true, false, true, false, true, false, false]);
    expect(view.days[0].day).toBe(D0);

    const runs = [0, 2, 4].flatMap((o) => dayRuns(o));
    const base = { ...emptyTotals(), xp: 500 };
    const t = foldMotivation(base, runs, utcClock);
    expect(t).toMatchObject({ xp: 600, goalWeeksMet: 1, goalRunWeeks: 1, goalLastWeek: W0 });
    expect(t.badges).toContain(BADGE.goalMet);
    // Folding the same runs onto the result must not pay twice (the week is already counted).
    const again = foldMotivation(t, runs, utcClock);
    expect(again.xp).toBe(600);
    expect(again.goalWeeksMet).toBe(1);
  });
  it('counts weeks in a row, and a missed week says nothing but resets the run', () => {
    const week = (w: number) => [0, 1, 2].flatMap((o) => dayRuns(w * 7 + o));
    const t = foldMotivation(emptyTotals(), [...week(0), ...week(1), ...week(3)], utcClock);
    expect(t.goalWeeksMet).toBe(3);
    expect(t.goalRunWeeks).toBe(1);
    expect(t.goalLastWeek).toBe(W0 + 3);
    const two = foldMotivation(emptyTotals(), [...week(0), ...week(1)], utcClock);
    expect(two.goalRunWeeks).toBe(2);
    expect(weeksInARow(two, W0 + 1)).toBe(2);
    expect(weeksInARow(two, W0 + 2)).toBe(2); // this week not met yet: still going
    expect(weeksInARow(two, W0 + 3)).toBe(0);
  });
  it('uses the learner chosen goal and cleans odd values', () => {
    const runs = [0, 1].flatMap((o) => dayRuns(o));
    expect(foldMotivation({ ...emptyTotals(), weeklyGoalDays: 2 }, runs, utcClock).goalWeeksMet).toBe(1);
    expect(foldMotivation({ ...emptyTotals(), weeklyGoalDays: 3 }, runs, utcClock).goalWeeksMet).toBe(0);
    expect([0, 9, NaN, 2.7].map(cleanGoalDays)).toEqual([1, 7, 3, 2]);
  });
});

describe('day streak and the weekly freeze', () => {
  it('counts consecutive practice days', () => {
    const v = dayStreak(daysOf(0, 1, 2), D0 + 2, utcClock);
    expect(v).toMatchObject({ current: 3, best: 3, practisedToday: true });
  });
  it('today never breaks a streak', () => {
    const v = dayStreak(daysOf(0, 1), D0 + 2, utcClock);
    expect(v).toMatchObject({ current: 2, practisedToday: false });
    expect(v.restDays.size).toBe(0);
  });
  it('a missed day is covered by the freeze and shown as a rest day', () => {
    const v = dayStreak(daysOf(0, 1, 3), D0 + 3, utcClock);
    expect(v.current).toBe(3);
    expect([...v.restDays]).toEqual([D0 + 2]);
    // While Wednesday is still unpractised, Tuesday-to-Wednesday gap is pending but alive.
    const pending = dayStreak(daysOf(0, 1), D0 + 3, utcClock);
    expect(pending.current).toBe(2);
    expect([...pending.restDays]).toEqual([D0 + 2]);
  });
  it('a second missed day in the same week breaks the streak, best is kept', () => {
    const days = daysOf(0, 1, 4); // Wed and Thu missed
    const v = dayStreak(days, D0 + 4, utcClock);
    expect(v).toMatchObject({ current: 1, best: 2 });
    const over = dayStreak(daysOf(0, 1), D0 + 4, utcClock); // today Fri: Wed, Thu both missed
    expect(over).toMatchObject({ current: 0, best: 2 });
    expect(over.restDays.size).toBe(0);
    expect(dayStreak(daysOf(0, 1), D0 + 3, utcClock).current).toBe(2); // only Wed missed so far
  });
  it('the freeze renews each Monday', () => {
    // Mon, miss Tue (freeze), Wed ... Sun practised, miss next Mon? Mon is the new week's freeze.
    const v = dayStreak(daysOf(0, 2, 3, 4, 5, 6, 8), D0 + 8, utcClock);
    expect(v.current).toBe(7);
    expect([...v.restDays].sort()).toEqual([D0 + 1, D0 + 7]);
  });
  it('a gap that straddles Sunday and Monday uses one freeze from each week', () => {
    const v = dayStreak(daysOf(5, 8), D0 + 8, utcClock);
    expect(v.current).toBe(2);
  });
  it('a long break ends the streak and starts again at 1', () => {
    const v = dayStreak(daysOf(0, 1, 2, 30), D0 + 30, utcClock);
    expect(v).toMatchObject({ current: 1, best: 3, returnedAfterBreak: true });
  });
  it('carries on from the stored Totals fields and ignores days already counted', () => {
    const base = { streakDays: 5, streakLastDay: D0 + 1, bestStreakDays: 9 };
    const v = dayStreak(daysOf(0, 1, 2), D0 + 2, utcClock, base);
    expect(v).toMatchObject({ current: 6, best: 9 });
  });
  it('carrying the freeze state across a split gives the same result as one pass', () => {
    const all = daysOf(0, 2, 3, 5, 6);
    const full = dayStreak(all, D0 + 6, utcClock);
    const first = dayStreak(daysOf(0, 2), D0 + 2, utcClock);
    const rest = dayStreak(all, D0 + 6, utcClock, first.state);
    expect(rest.state).toEqual(full.state);
    expect(rest.current).toBe(full.current);
  });
});

describe('welcome back', () => {
  it('is earned by practising after 14 whole days away, not 13', () => {
    const base = { ...emptyTotals(), streakDays: 1, streakLastDay: D0 };
    const at = (gap: number) => foldMotivation(base, dayRuns(gap + 1), utcClock).badges;
    expect(at(13)).not.toContain(BADGE.welcomeBack);
    expect(at(14)).toContain(BADGE.welcomeBack);
  });
});

function inputs(over: Partial<BadgeInputs> = {}): BadgeInputs {
  return {
    held: [],
    lessonsComplete: 0,
    mixesFinished: 0,
    placementDone: false,
    completeUnits: [],
    completeGrades: [],
    skillsMastered: 0,
    goalWeeksMet: 0,
    bestStreakDays: 0,
    mockPassed: false,
    ...over,
  };
}

describe('badges', () => {
  it('earns nothing from nothing', () => {
    expect(badgesEarned(inputs())).toEqual([]);
  });
  it('earns each badge exactly when its rule is met', () => {
    const cases: [Partial<BadgeInputs>, string[]][] = [
      [{ lessonsComplete: 1 }, ['first-steps']],
      [{ mixesFinished: 1 }, ['first-mix']],
      [{ placementDone: true }, ['placed']],
      [{ completeUnits: ['u1'] }, ['unit:u1']],
      [{ completeGrades: ['g1'] }, ['grade:g1']],
      [{ skillsMastered: 1 }, ['mastered-1']],
      [{ skillsMastered: 10 }, ['mastered-1', 'mastered-10']],
      [{ skillsMastered: 25 }, ['mastered-1', 'mastered-10', 'mastered-25']],
      [{ skillsMastered: 50 }, ['mastered-1', 'mastered-10', 'mastered-25', 'mastered-50']],
      [{ goalWeeksMet: 1 }, ['goal-met']],
      [{ goalWeeksMet: 4 }, ['goal-met', 'weeks-4']],
      [{ goalWeeksMet: 12 }, ['goal-met', 'weeks-12', 'weeks-4']],
      [{ bestStreakDays: 6 }, []],
      [{ bestStreakDays: 7 }, ['steady-7']],
      [{ bestStreakDays: 30 }, ['steady-30', 'steady-7']],
      [{ mockPassed: true }, ['mock-pass']],
    ];
    for (const [over, want] of cases) expect(badgesEarned(inputs(over))).toEqual([...want].sort());
  });
  it('each badge appears once however often it is asked for, and held badges are never lost', () => {
    const full = inputs({ lessonsComplete: 3, skillsMastered: 12, goalWeeksMet: 5, bestStreakDays: 8 });
    const once = badgesEarned(full);
    expect(new Set(once).size).toBe(once.length);
    expect(badgesEarned({ ...full, held: once })).toEqual(once);
    // Figures that drop (a different device, a reset count) lose nothing.
    expect(badgesEarned(inputs({ held: once }))).toEqual(once);
    expect(newBadges([], once)).toEqual(once);
    expect(newBadges(once, badgesEarned({ ...full, held: once, mockPassed: true }))).toEqual(['mock-pass']);
  });
  it('foldMotivation adds the steady badge from a 7-day streak and keeps unrelated ones', () => {
    const runs = [0, 1, 2, 3, 4, 5, 6].flatMap((o) => dayRuns(o));
    const t = foldMotivation({ ...emptyTotals(), badges: ['placed'] }, runs, utcClock);
    expect(t.badges).toEqual(['goal-met', 'placed', 'steady-7']);
    expect(t.bestStreakDays).toBe(7);
  });
});

// --- time zones ----------------------------------------------------------------------

/** Real local days and Monday-start weeks for an IANA zone, via Intl (handles daylight saving). */
function zoneClock(timeZone: string): DayClock {
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric' });
  const dayIndex = (ms: number): number => {
    const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((x) => [x.type, Number(x.value)]));
    return Math.round(Date.UTC(p.year, p.month - 1, p.day) / DAY_MS);
  };
  return { dayIndex, weekIndex: (ms) => Math.floor((dayIndex(ms) + 3) / 7) };
}
const ZONES = ['UTC', 'Europe/London', 'America/Los_Angeles', 'Pacific/Auckland', 'Pacific/Kiritimati', 'Pacific/Pago_Pago'];

describe('time-zone day boundaries', () => {
  it('a late-evening and an early-morning run are different days locally, same day elsewhere', () => {
    // 23:30 and 00:30 UTC straddle midnight in UTC but both fall on one day in Auckland (UTC+13 in summer).
    const a = Date.UTC(2026, 11, 1, 23, 30);
    const b = Date.UTC(2026, 11, 2, 0, 30);
    const runs = [...runsOn(utcClock, a, 5), ...runsOn(utcClock, b, 5)];
    expect(practiceDays(runs, utcClock).size).toBe(0);
    expect(practiceDays(runs, zoneClock('Pacific/Auckland')).size).toBe(1);
  });
  it('practice days, week goal and streak agree with an independent local-date count in every zone', () => {
    for (const zone of ZONES) {
      const clock = zoneClock(zone);
      const rng = createRng(zone.length * 101);
      const runs: Run[] = [];
      // Spans the autumn and spring clock changes of both hemispheres.
      const start = Date.UTC(2026, 2, 1);
      for (let d = 0; d < 260; d++) {
        if (rng.int(0, 2) === 0) continue;
        const ms = start + d * DAY + rng.int(0, 23) * 60 * MIN;
        runs.push(...runsOn(clock, ms, rng.int(8, 14)));
      }
      const byKey = new Map<string, number>();
      const key = new Intl.DateTimeFormat('en-CA', { timeZone: zone });
      for (const r of runs) byKey.set(key.format(r.at), (byKey.get(key.format(r.at)) ?? 0) + 1);
      const want = [...byKey].filter(([, n]) => n >= 10).map(([k]) => Math.round(Date.parse(k) / DAY_MS));
      const got = practiceDays(runs, clock);
      expect([...got].sort((x, y) => x - y)).toEqual(want.sort((x, y) => x - y));

      // Week marks: every Monday really starts a week, and day counts add up.
      for (const d of [...got].slice(0, 40)) {
        const wk = clock.weekIndex(Date.UTC(1970, 0, 1) + d * DAY_MS + 12 * 60 * MIN);
        const view = weekGoal(got, wk, 3, clock);
        expect(view.days).toHaveLength(7);
        expect(new Date(view.days[0].day * DAY_MS).getUTCDay()).toBe(1);
        expect(view.days.every((x, i) => x.day === view.days[0].day + i)).toBe(true);
        expect(view.done).toBe([...got].filter((g) => g >= view.days[0].day && g <= view.days[6].day).length);
      }
    }
  });
});

// --- properties (seeded) -------------------------------------------------------------

describe('properties', () => {
  function randomDays(seed: number, span: number): Set<number> {
    const rng = createRng(seed);
    const p = rng.next();
    const out = new Set<number>();
    for (let d = 0; d < span; d++) if (rng.next() < p) out.add(D0 + d);
    return out;
  }

  it('streak is never negative, best >= current, best never falls, current <= practised days', () => {
    for (let seed = 1; seed <= 400; seed++) {
      const days = randomDays(seed, 90);
      let prevBest = 0;
      for (let t = 0; t < 90; t += 3) {
        const v = dayStreak(days, D0 + t, utcClock);
        expect(v.current).toBeGreaterThanOrEqual(0);
        expect(v.best).toBeGreaterThanOrEqual(v.current);
        expect(v.best).toBeGreaterThanOrEqual(prevBest);
        expect(v.current).toBeLessThanOrEqual([...days].filter((d) => d <= D0 + t).length);
        prevBest = v.best;
      }
    }
  });

  it('never counts a streak past an uncovered gap: every missed day in the streak is a rest day, at most one per week', () => {
    for (let seed = 1; seed <= 400; seed++) {
      const days = randomDays(seed, 60);
      const t = D0 + 60;
      const v = dayStreak(days, t, utcClock);
      if (v.current === 0) continue;
      const practised = [...days].filter((d) => d <= t).sort((a, b) => a - b);
      const last = practised[practised.length - 1];
      // walk back through the streak: current practice days, rest days in between
      let n = 0;
      let d = last;
      const rests: number[] = [];
      while (n < v.current) {
        if (days.has(d)) n++;
        else rests.push(d);
        d--;
      }
      for (const r of rests) expect(days.has(r)).toBe(false);
      const perWeek = new Map<number, number>();
      for (const r of rests) perWeek.set(Math.floor((r + 3) / 7), (perWeek.get(Math.floor((r + 3) / 7)) ?? 0) + 1);
      for (const c of perWeek.values()) expect(c).toBeLessThanOrEqual(1);
    }
  });

  it('splitting the days at any point and carrying the full state gives the same streak as one pass', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const days = randomDays(seed + 1000, 80);
      const full = dayStreak(days, D0 + 79, utcClock);
      const cut = D0 + createRng(seed).int(0, 78);
      const first = dayStreak(new Set([...days].filter((d) => d <= cut)), cut, utcClock);
      const rest = dayStreak(days, D0 + 79, utcClock, first.state);
      expect(rest.state).toEqual(full.state);
      expect(rest.current).toBe(full.current);
    }
  });

  it('foldMotivation at a Monday split matches one pass for goal weeks, XP, and never lowers any field', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const rng = createRng(seed + 5000);
      const runs: Run[] = [];
      for (let d = 0; d < 56; d++) if (rng.next() < 0.5) runs.push(...dayRuns(d, rng.int(5, 14)));
      const goal = [2, 3, 5][rng.int(0, 2)];
      const start: Totals = { ...emptyTotals(), weeklyGoalDays: goal };
      const full = foldMotivation(start, runs, utcClock);
      const cutDay = 7 * rng.int(1, 7);
      const cutMs = T0 + cutDay * DAY;
      const a = foldMotivation(start, runs.filter((r) => r.at < cutMs), utcClock);
      const b = foldMotivation(a, runs.filter((r) => r.at >= cutMs), utcClock);
      expect(b.goalWeeksMet).toBe(full.goalWeeksMet);
      expect(b.goalRunWeeks).toBe(full.goalRunWeeks);
      expect(b.goalLastWeek).toBe(full.goalLastWeek);
      expect(b.xp).toBe(full.xp);
      expect(b.xp).toBe(full.goalWeeksMet * 100);
      // Monotone: more runs never lowers any total.
      expect(b.bestStreakDays).toBeGreaterThanOrEqual(a.bestStreakDays);
      expect(b.goalWeeksMet).toBeGreaterThanOrEqual(a.goalWeeksMet);
      expect(b.badges).toEqual(expect.arrayContaining(a.badges));
      expect(full.streakDays).toBeGreaterThanOrEqual(0);
      expect(full.bestStreakDays).toBeGreaterThanOrEqual(full.streakDays);
    }
  });

  it('badges only grow as the figures grow, and held badges are always kept', () => {
    for (let seed = 1; seed <= 500; seed++) {
      const rng = createRng(seed);
      let cur = inputs();
      let held: string[] = [];
      for (let step = 0; step < 15; step++) {
        const next: BadgeInputs = {
          ...cur,
          held,
          lessonsComplete: cur.lessonsComplete + rng.int(0, 1),
          mixesFinished: cur.mixesFinished + rng.int(0, 1),
          skillsMastered: cur.skillsMastered + rng.int(0, 6),
          goalWeeksMet: cur.goalWeeksMet + rng.int(0, 2),
          bestStreakDays: cur.bestStreakDays + rng.int(0, 9),
          placementDone: cur.placementDone || rng.int(0, 9) === 0,
          mockPassed: cur.mockPassed || rng.int(0, 9) === 0,
          completeUnits: rng.int(0, 3) === 0 ? [...cur.completeUnits, `u${step}`] : cur.completeUnits,
        };
        const earned = badgesEarned(next);
        expect(earned).toEqual(expect.arrayContaining(held));
        expect(new Set(earned).size).toBe(earned.length);
        expect(earned).toEqual([...earned].sort());
        // Even with every figure dropped, nothing is lost.
        expect(badgesEarned(inputs({ held: earned }))).toEqual(earned);
        held = earned;
        cur = next;
      }
    }
  });

  it('is deterministic and does not change its inputs', () => {
    const runs = [0, 1, 3].flatMap((o) => dayRuns(o));
    const snap = structuredClone(runs);
    const base = emptyTotals();
    expect(foldMotivation(base, runs, utcClock)).toEqual(foldMotivation(base, runs, utcClock));
    expect(runs).toEqual(snap);
    expect(base).toEqual(emptyTotals());
  });
});
