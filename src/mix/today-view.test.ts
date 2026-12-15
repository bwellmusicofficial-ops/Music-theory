import { describe, expect, it } from 'vitest';
import type { StoredMix } from '../mastery/store';
import type { MixPlan } from '../mastery/types';
import { chipsOf, describeToday, minutesOf, savedProgress, type TodayInput } from './today-view';
import { item } from './test-util';
import type { MixOutcome } from './types';

function plan(status: MixPlan['status'], kinds: MixPlan['items'][number]['kind'][] = [], seconds = 300): MixPlan {
  return { status, mode: 'daily', items: kinds.map((k, i) => ({ ...item(`s${i}`), kind: k })), budgetSeconds: 300, plannedSeconds: seconds, backlog: false, fixupsOpen: 0 };
}
function saved(p: MixPlan, outcomes: (MixOutcome | null)[] | null, position = 0): StoredMix {
  const session = outcomes ? { startedAt: 1, finishedAt: null, outcomes, xpBefore: 0, before: {} } : undefined;
  return { day: 1, seed: 0, position, plan: { ...p, ...(session ? { session } : {}) } as MixPlan };
}
const base = (over: Partial<TodayInput>): TodayInput => ({ plan: plan('ready'), saved: null, warmupAvailable: false, next: null, ...over });
const NEXT = { title: 'Rests', href: '/lessons/rests' };

describe('describeToday', () => {
  it('ready: about N minutes, with a chip per kind in words', () => {
    const p = plan('ready', ['fixup', 'due', 'due', 'due', 'due', 'weak', 'warmup', 'warmup']);
    const c = describeToday(base({ plan: p }));
    expect(c).toMatchObject({ state: 'ready', minutes: 5, startHref: '/mix' });
    expect((c as { chips: unknown }).chips).toEqual([
      { kind: 'fixup', count: 1, label: '1 fix-up' },
      { kind: 'due', count: 4, label: '4 reviews' },
      { kind: 'weak', count: 1, label: '1 to firm up' },
      { kind: 'warmup', count: 2, label: '2 warm-ups' },
    ]);
  });

  it('new learner, nothing available and caught up carry the next lesson; caught up offers a warm-up only when there is one', () => {
    expect(describeToday(base({ plan: plan('new-learner'), next: NEXT }))).toEqual({ state: 'new-learner', next: NEXT });
    expect(describeToday(base({ plan: plan('nothing-available'), next: NEXT }))).toEqual({ state: 'nothing-available', next: NEXT });
    expect(describeToday(base({ plan: plan('all-caught-up'), next: NEXT, warmupAvailable: true }))).toEqual({ state: 'all-caught-up', next: NEXT, warmupHref: '/mix?mode=quick-warmup' });
    expect(describeToday(base({ plan: plan('all-caught-up'), next: null }))).toEqual({ state: 'all-caught-up', next: null, warmupHref: null });
  });

  it('a half-done mix is in progress, counting finished questions out of those still in it', () => {
    const p = plan('ready', ['due', 'due', 'due', 'due']);
    const c = describeToday(base({ plan: p, saved: saved(p, ['first', 'missed', 'dropped', null], 3) }));
    expect(c).toEqual({ state: 'in-progress', done: 2, total: 3, startHref: '/mix' });
  });

  it('a saved mix with nothing answered is still just ready', () => {
    const p = plan('ready', ['due', 'due']);
    expect(describeToday(base({ plan: p, saved: saved(p, [null, null]) })).state).toBe('ready');
  });

  it('a finished mix is done for today, with another round offered', () => {
    const p = plan('all-caught-up');
    const done = saved(plan('ready', ['due', 'due']), ['first', 'hinted']);
    expect(describeToday(base({ plan: p, saved: done }))).toEqual({ state: 'done', anotherHref: '/mix?mode=another-round' });
  });

  it('reads a saved mix with no session record from its position', () => {
    const p = plan('ready', ['due', 'due', 'due']);
    expect(savedProgress(saved(p, null, 1))).toEqual({ done: 1, total: 3, finished: false });
    expect(savedProgress(saved(p, null, 3))).toEqual({ done: 3, total: 3, finished: true });
  });

  it('survives a session record that does not fit its plan', () => {
    const p = plan('ready', ['due', 'due']);
    expect(savedProgress(saved(p, ['first'], 1))).toEqual({ done: 1, total: 2, finished: false });
  });
});

describe('chips and minutes', () => {
  it('leaves out kinds that are not there and rounds to whole minutes, at least one', () => {
    expect(chipsOf(plan('ready', ['due']))).toHaveLength(1);
    expect(minutesOf({ plannedSeconds: 290 })).toBe(5);
    expect(minutesOf({ plannedSeconds: 40 })).toBe(1);
    expect(minutesOf({ plannedSeconds: 0 })).toBe(1);
  });
});
