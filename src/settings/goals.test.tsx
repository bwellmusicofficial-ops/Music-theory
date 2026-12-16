import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyCheckpoint } from '@/mastery/checkpoint';
import { createMasteryStore, MASTERY_KEY } from '@/mastery/store';
import { SettingsForm } from '@/app/(site)/settings/settings-form';
import { SETTINGS_KEY, SettingsProvider, parseSettings } from './index';
import { readWeeklyGoal, useWeeklyGoal, writeWeeklyGoal } from './goals';
import { resetSettingsStoreForTests } from './store';

vi.mock('@/audio', () => ({ getAudioEngine: () => ({ setMuted() {} }), installGestureUnlock: () => () => {} }));

beforeEach(() => {
  localStorage.clear();
  resetSettingsStoreForTests();
});
afterEach(() => vi.unstubAllGlobals());

describe('showStreak', () => {
  it('defaults to on, keeps a stored boolean and ignores anything else', () => {
    expect(parseSettings(null).showStreak).toBe(true);
    expect(parseSettings('{"showStreak":false}').showStreak).toBe(false);
    expect(parseSettings('{"showStreak":"no"}').showStreak).toBe(true);
  });
});

describe('weekly goal storage', () => {
  it('defaults to 3, keeps a goal of 1 to 7 in the checkpoint and clamps anything else', () => {
    const store = createMasteryStore();
    expect(readWeeklyGoal(store)).toBe(3);
    expect(writeWeeklyGoal(store, 5)).toBe(5);
    expect(readWeeklyGoal(store)).toBe(5);
    expect(JSON.parse(localStorage.getItem(MASTERY_KEY)!).totals.weeklyGoalDays).toBe(5);
    expect(writeWeeklyGoal(store, 12)).toBe(7);
    expect(writeWeeklyGoal(store, 0)).toBe(1);
  });

  it('changes only the goal of an existing checkpoint', () => {
    const store = createMasteryStore();
    const cp = emptyCheckpoint();
    store.writeCheckpoint({ ...cp, totals: { ...cp.totals, xp: 420, badges: ['first-steps'] } });
    writeWeeklyGoal(store, 2);
    const kept = store.readCheckpoint()!;
    expect(kept.totals).toMatchObject({ xp: 420, badges: ['first-steps'], weeklyGoalDays: 2 });
  });

  it('is read after mount and saved by the hook', async () => {
    const store = createMasteryStore();
    writeWeeklyGoal(store, 4);
    const { result } = renderHook(() => useWeeklyGoal({ store }));
    expect(result.current.loaded).toBe(false);
    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.days).toBe(4);
    act(() => result.current.setDays(6));
    expect(result.current.days).toBe(6);
    expect(readWeeklyGoal(store)).toBe(6);
  });
});

describe('Settings, Goals', () => {
  it('sets the weekly goal from 1 to 7 days and turns the day streak off and on', async () => {
    const user = userEvent.setup();
    render(
      <SettingsProvider>
        <SettingsForm />
      </SettingsProvider>,
    );
    // A fieldset and the group inside it both carry the name; the group of buttons is the inner one.
    const group = (await screen.findAllByRole('group', { name: 'Weekly goal' })).find((g) => g.getAttribute('role') === 'group')!;
    await waitFor(() => expect(screen.getByTestId('goal-current')).toHaveTextContent('3 days a week'));
    expect(group.querySelectorAll('button')).toHaveLength(7);
    await user.click(screen.getByRole('button', { name: '5 days' }));
    expect(screen.getByRole('button', { name: '5 days' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('goal-current')).toHaveTextContent('Your goal: 5 days a week.');
    expect(readWeeklyGoal(createMasteryStore())).toBe(5);

    const streak = screen.getAllByRole('group', { name: 'Show my day streak' }).find((g) => g.getAttribute('role') === 'group')!;
    await user.click(streak.querySelectorAll('button')[1]!);
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!).showStreak).toBe(false);
    await user.click(streak.querySelectorAll('button')[0]!);
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!).showStreak).toBe(true);
  });
});
