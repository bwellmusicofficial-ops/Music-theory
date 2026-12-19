'use client';

/**
 * The weekly goal (Settings, "Goals"). The number of practice days a week lives with the learner's totals
 * (`Totals.weeklyGoalDays` in the mastery checkpoint), because that is where the mastery fold reads it to count
 * goal weeks, so the setting and the count can never disagree. The checkpoint is one of the progress keys, so it is
 * saved, exported, synced and deleted with the rest of the learner's progress. "Show my day streak" is an ordinary
 * setting (`showStreak` in `LearnerSettings`).
 *
 * Not re-exported from `index.ts`: it imports the mastery store, which itself imports the settings storage.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { emptyCheckpoint } from '@/mastery/checkpoint';
import { cleanGoalDays } from '@/mastery/motivation';
import { DEFAULT_WEEKLY_GOAL_DAYS } from '@/mastery/params';
import { createMasteryStore, type MasteryStore } from '@/mastery/store';

export function readWeeklyGoal(store: MasteryStore): number {
  const cp = store.readCheckpoint();
  return cp ? cleanGoalDays(cp.totals.weeklyGoalDays) : DEFAULT_WEEKLY_GOAL_DAYS;
}

/** Saves the goal (1 to 7 days) in the checkpoint, making an empty one for a learner who has none yet. Returns the goal kept. */
export function writeWeeklyGoal(store: MasteryStore, days: number): number {
  const goal = cleanGoalDays(days);
  const cp = store.readCheckpoint() ?? emptyCheckpoint();
  if (cp.totals.weeklyGoalDays !== goal) store.writeCheckpoint({ ...cp, totals: { ...cp.totals, weeklyGoalDays: goal } });
  return goal;
}

export interface WeeklyGoalState {
  /** False until the device has been read (so the control is not shown with the default and then jumps). */
  loaded: boolean;
  days: number;
  setDays(days: number): void;
}

export function useWeeklyGoal(options: { store?: MasteryStore } = {}): WeeklyGoalState {
  const store = useMemo(() => options.store ?? createMasteryStore(), [options.store]);
  const [days, setDaysState] = useState(DEFAULT_WEEKLY_GOAL_DAYS);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      setDaysState(readWeeklyGoal(store));
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [store]);
  const setDays = useCallback(
    (next: number) => {
      try {
        setDaysState(writeWeeklyGoal(store, next));
      } catch {
        setDaysState(cleanGoalDays(next));
      }
    },
    [store],
  );
  return { loaded, days, setDays };
}
