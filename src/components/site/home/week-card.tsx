import type { ReactNode } from 'react';
import Link from 'next/link';
import { ProgressBar } from '@/components/ui';
import { cn } from '@/components/ui/cn';
import { IconArrowRight, IconCheck, IconFlame } from '../icons';
import { SectionCard } from '../section-card';
import { DAY_WORDS, type DayKind, type DayMark, type WeekView } from './motivation-view';

/**
 * One day of the week. Four different shapes, each with a word for screen readers, and today has a dot under it:
 * a filled circle with a tick (practised), a half moon (rest day, the free one each week), an empty ring (not
 * practised, or still to come). Never colour alone.
 */
function DayShape({ kind }: { kind: DayKind }) {
  const box = 'inline-flex size-9 items-center justify-center rounded-full';
  switch (kind) {
    case 'practised':
      return (
        <span aria-hidden="true" className={cn(box, 'bg-success text-on-success')} data-shape="tick">
          <IconCheck width={18} height={18} strokeWidth={3} />
        </span>
      );
    case 'rest':
      return (
        <span aria-hidden="true" className={cn(box, 'border-2 border-border bg-surface-raised text-fg-secondary')} data-shape="moon">
          <svg viewBox="0 0 24 24" width={18} height={18} fill="currentColor" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round">
            <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />
          </svg>
        </span>
      );
    case 'today':
      return <span aria-hidden="true" className={cn(box, 'border-2 border-accent')} data-shape="ring-today" />;
    case 'open':
      return <span aria-hidden="true" className={cn(box, 'border-2 border-dashed border-border')} data-shape="ring" />;
  }
}

function DayCell({ mark }: { mark: DayMark }) {
  return (
    <li className="flex min-w-0 flex-col items-center gap-1" data-kind={mark.kind} data-today={mark.isToday ? 'true' : undefined}>
      <DayShape kind={mark.kind} />
      <span aria-hidden="true" className={cn('text-xs', mark.isToday ? 'font-extrabold text-fg' : 'font-semibold text-fg-secondary')}>
        {mark.short}
      </span>
      <span aria-hidden="true" className={cn('size-1.5 rounded-full', mark.isToday ? 'bg-accent' : 'bg-transparent')} />
      <span className="sr-only">
        {mark.name}
        {mark.isToday && mark.kind === 'practised' ? ', today, practised' : `, ${DAY_WORDS[mark.kind]}`}
      </span>
    </li>
  );
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

function headline(week: WeekView): { big: string; small: string } {
  const big = `${week.done} of ${week.goalDays} ${week.goalDays === 1 ? 'day' : 'days'}`;
  if (week.met) return { big, small: 'Goal met this week. Anything more is a bonus.' };
  if (week.done === 0) return { big, small: `Practise on ${plural(week.goalDays, 'day', 'days')} this week to meet your goal.` };
  return { big, small: `${plural(week.remaining, 'more day', 'more days')} to meet your goal.` };
}

function Row({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-surface-raised p-3">
      <span aria-hidden="true" className="shrink-0 text-accent">
        {icon}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** This week: the weekly goal as the headline, the seven day marks, the forgiving day streak (if shown) and the level. */
export function WeekCard({ week, showStreak }: { week: WeekView; showStreak: boolean }) {
  const { big, small } = headline(week);
  const { level } = week;
  const streak = week.streak;
  return (
    <SectionCard
      title="This week"
      action={
        <Link href="/progress" className="inline-flex min-h-11 items-center gap-1 font-bold text-accent underline underline-offset-2">
          Progress
          <IconArrowRight width={16} height={16} />
        </Link>
      }
    >
      <div className="flex flex-col gap-1" data-testid="week-goal">
        <p className="text-3xl font-extrabold leading-none tracking-tight">
          {big}
          <span className="sr-only"> practised this week</span>
        </p>
        <p className="text-fg-secondary">{small}</p>
      </div>
      <ol aria-label="Practice days this week, Monday to Sunday" className="grid grid-cols-7 gap-1">
        {week.marks.map((m) => (
          <DayCell key={m.day} mark={m} />
        ))}
      </ol>
      <p className="text-xs text-fg-secondary">Tick: practised. Moon: rest day. Ring: not practised yet.</p>
      {week.weeksInARow > 0 ? (
        <p className="text-sm font-semibold text-fg-secondary" data-testid="weeks-in-a-row">
          {plural(week.weeksInARow, 'week', 'weeks')} in a row with your goal met.
        </p>
      ) : null}
      {showStreak ? (
        <Row icon={<IconFlame width={22} height={22} />}>
          <p className="font-bold" data-testid="streak">
            {streak.current > 0 ? plural(streak.current, 'day', 'days') + ' in a row' : 'Start a new streak today'}
          </p>
          {streak.best > 0 ? <p className="text-sm text-fg-secondary">Best: {plural(streak.best, 'day', 'days')}. One rest day a week is built in.</p> : null}
        </Row>
      ) : null}
      <div className="flex flex-col gap-2" data-testid="level">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-lg font-extrabold">Level {level.level}</p>
          <p className="text-sm font-semibold text-fg-secondary">
            {level.xpToNext} XP to Level {level.level + 1}
          </p>
        </div>
        <ProgressBar
          value={level.xpIntoLevel / level.xpForNext}
          aria-label={`Progress to Level ${level.level + 1}`}
          aria-valuetext={`${level.xpToNext} XP to Level ${level.level + 1}`}
          className="h-2"
        />
      </div>
    </SectionCard>
  );
}
