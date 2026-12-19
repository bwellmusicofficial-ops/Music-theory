'use client';

import { LatencyCalibration } from '@/components/rhythm-pad';
import { Button, Card } from '@/components/ui';
import { useSettings } from '@/settings';
import { useWeeklyGoal } from '@/settings/goals';
import { WEEKLY_GOAL_MAX_DAYS, WEEKLY_GOAL_MIN_DAYS } from '@/mastery/params';
import { Choice } from './choice';

const onOff = [
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' },
] as const;

const GOAL_OPTIONS = Array.from({ length: WEEKLY_GOAL_MAX_DAYS - WEEKLY_GOAL_MIN_DAYS + 1 }, (_, i) => {
  const n = WEEKLY_GOAL_MIN_DAYS + i;
  return { value: String(n), label: String(n), ariaLabel: n === 1 ? '1 day' : `${n} days` };
});

export function SettingsForm() {
  const { settings, update, loaded } = useSettings();
  const goal = useWeeklyGoal();
  // Until the stored settings are read the controls would show the defaults, so they are drawn but hidden and
  // unreachable. The page keeps its final height (no jump when they appear) and nobody can change a default by mistake.
  return (
    <div className="relative">
      {loaded ? null : (
        <p role="status" className="absolute inset-x-0 top-0 text-fg-secondary">
          Loading settings
        </p>
      )}
      <div className={loaded ? 'flex flex-col gap-6' : 'invisible flex flex-col gap-6'} inert={!loaded} aria-hidden={loaded ? undefined : true}>
        <Card className="flex flex-col gap-6">
          <Choice
            legend="Theme"
            options={[
              { value: 'dark', label: 'Dark' },
              { value: 'light', label: 'Light' },
            ]}
            value={settings.theme}
            onChange={(theme) => update({ theme })}
          />
          <Choice
            legend="Sound"
            options={[...onOff]}
            value={settings.soundOn ? 'on' : 'off'}
            onChange={(v) => update({ soundOn: v === 'on' })}
          />
          <Choice
            legend="Terminology"
            description="UK names are crotchet and minim; US names are quarter note and half note."
            options={[
              { value: 'uk', label: 'UK' },
              { value: 'us', label: 'US' },
            ]}
            value={settings.terminology}
            onChange={(terminology) => update({ terminology })}
          />
          <Choice
            legend="Reduced motion"
            description="Turns animation down. It starts from your device setting."
            options={[...onOff]}
            value={settings.reducedMotion ? 'on' : 'off'}
            onChange={(v) => update({ reducedMotion: v === 'on' })}
          />
          <Choice
            legend="Untimed challenges"
            description="Challenges and games run without a clock."
            options={[...onOff]}
            value={settings.untimed ? 'on' : 'off'}
            onChange={(v) => update({ untimed: v === 'on' })}
          />
        </Card>

        <Card as="section" aria-labelledby="goals-heading" className="flex flex-col gap-6">
          <div>
            <h2 id="goals-heading" className="text-lg font-bold">
              Goals
            </h2>
            <p className="text-fg-secondary">
              A practice day is a day you answer about ten questions, which one lesson or one Daily Mix does. Missing a
              week costs nothing: the next Monday is a fresh start.
            </p>
          </div>
          <div data-testid="goal-choice" className={goal.loaded ? undefined : 'invisible'} inert={!goal.loaded}>
            <Choice
              legend="Weekly goal"
              description="How many days a week you would like to practise, Monday to Sunday."
              options={GOAL_OPTIONS}
              value={String(goal.days)}
              onChange={(v) => goal.setDays(Number(v))}
              buttonClassName="min-w-11 px-0"
            />
            <p className="mt-2 text-fg-secondary" data-testid="goal-current">
              {`Your goal: ${goal.days} ${goal.days === 1 ? 'day' : 'days'} a week.`}
            </p>
          </div>
          <Choice
            legend="Show my day streak"
            description="Counts days in a row, with one rest day a week built in. Turn it off to hide it everywhere."
            options={[...onOff]}
            value={settings.showStreak === false ? 'off' : 'on'}
            onChange={(v) => update({ showStreak: v === 'on' })}
          />
        </Card>

        <Card as="section" aria-labelledby="latency-heading" className="flex flex-col gap-4">
          <div>
            <h2 id="latency-heading" className="text-lg font-bold">
              Tap timing
            </h2>
            <p className="text-fg-secondary">
              Some devices register taps a little late. Tap along with the clicks and the app will correct for it in
              rhythm questions.
            </p>
          </div>
          <p className="text-lg font-semibold" data-testid="latency-current">
            {`Current offset: ${settings.latencyOffsetMs} ms`}
          </p>
          {settings.soundOn ? (
            <LatencyCalibration onCalibrated={(latencyOffsetMs) => update({ latencyOffsetMs })} />
          ) : (
            <p className="text-fg-secondary">Turn sound on to calibrate: you need to hear the clicks.</p>
          )}
          <div>
            <Button
              variant="secondary"
              disabled={settings.latencyOffsetMs === 0}
              onClick={() => update({ latencyOffsetMs: 0 })}
            >
              Reset offset
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
