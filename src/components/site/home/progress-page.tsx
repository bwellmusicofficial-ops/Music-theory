'use client';

import Link from 'next/link';
import { ProgressBar, STRAND_NAMES } from '@/components/ui';
import { cn } from '@/components/ui/cn';
import type { StatusWord } from '@/mastery/types';
import type { LessonMeta } from '@/progress-view';
import { useStoredProgress } from '@/progress-view/hooks';
import { IconArrowRight, IconCheck, IconFlame, IconStar } from '../icons';
import { PageContainer, PageTitle } from '../page-container';
import { SectionCard } from '../section-card';
import { Skeleton } from '../skeleton';
import { strandColour } from '../strand-colour';
import { badgeInfo, STATUS_WORDS, strandSentence, waysToEarn, type SkillRow, type StrandStatus } from './motivation-view';
import { SegmentedBar } from './strand-meters';
import { useMotivation } from './use-motivation';

/** How full the pie is for each status. Mastered is a tick instead. Words go with every one of them. */
const FILL: Record<StatusWord, number> = { 'not-started': 0, learning: 0.25, 'getting-there': 0.5, strong: 0.75, mastered: 1 };

function StatusMark({ status }: { status: StatusWord }) {
  if (status === 'mastered') {
    return (
      <span aria-hidden="true" className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-success text-on-success">
        <IconCheck width={14} height={14} strokeWidth={3} />
      </span>
    );
  }
  const circumference = 2 * Math.PI * 5;
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width={24} height={24} className="shrink-0 text-accent" data-status={status}>
      <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray={status === 'not-started' ? '3 3' : undefined} />
      {FILL[status] > 0 ? (
        <circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" strokeWidth="10" strokeDasharray={`${FILL[status] * circumference} ${circumference}`} transform="rotate(-90 12 12)" />
      ) : null}
    </svg>
  );
}

function SkillItem({ row }: { row: SkillRow }) {
  return (
    <li>
      <Link href={row.href} className="group flex min-h-11 items-center gap-3 rounded-2xl bg-surface-raised p-3 hover:bg-border-subtle" data-status={row.status} data-due={row.due ? 'true' : undefined}>
        <StatusMark status={row.status} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="font-bold">{row.label}</span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-fg-secondary">
            <span className="font-semibold">{STATUS_WORDS[row.status]}</span>
            {row.due ? (
              <span className="inline-flex items-center rounded-full border border-accent px-2 py-0.5 text-xs font-bold text-accent" data-testid="due-tag">
                Ready for review
              </span>
            ) : null}
          </span>
          {row.status !== 'not-started' ? (
            <ProgressBar value={row.strength} strand={row.strand} aria-label={`${row.label}: how well you know it`} aria-valuetext={STATUS_WORDS[row.status]} className="h-1.5" />
          ) : null}
          <span className="sr-only">Opens the lesson {row.lesson.title}</span>
        </span>
        <IconArrowRight width={20} height={20} className="shrink-0 text-fg-secondary group-hover:text-fg" />
      </Link>
    </li>
  );
}

function StrandSection({ strand, rows, defaultOpen }: { strand: StrandStatus; rows: SkillRow[]; defaultOpen: boolean }) {
  return (
    <details open={defaultOpen} className="group rounded-3xl border border-border-subtle bg-surface shadow-md" data-strand={strand.strand}>
      <summary className="flex min-h-11 cursor-pointer list-none flex-col gap-1.5 rounded-3xl p-5 marker:hidden [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="size-3 shrink-0 rounded-full" style={{ background: strandColour(strand.strand) }} />
          <span className="flex-1 text-lg font-extrabold tracking-tight">{STRAND_NAMES[strand.strand]}</span>
          <span aria-hidden="true" className="text-xl font-bold text-fg-secondary group-open:rotate-90 motion-safe:transition-transform">
            &rsaquo;
          </span>
        </span>
        <SegmentedBar strand={strand.strand} counts={strand.counts} />
        <span className="text-sm text-fg-secondary">{strandSentence(strand)}</span>
      </summary>
      <ul className="flex flex-col gap-2 px-5 pb-5">
        {rows.map((r) => (
          <SkillItem key={r.skill} row={r} />
        ))}
      </ul>
    </details>
  );
}

/** The progress page: level and goal, badges earned and how to earn the rest, then every skill by strand. */
export function ProgressPage({ lessons }: { lessons: readonly LessonMeta[] }) {
  const stored = useStoredProgress();
  const m = useMotivation(lessons, stored);
  return (
    <PageContainer width="md">
      <PageTitle title="Your progress" eyebrow="Level, badges and skills" />
      {!m.ready ? (
        <div aria-busy="true" className="flex flex-col gap-6">
          <span className="sr-only" role="status">
            Loading your progress
          </span>
          <Skeleton className="h-48 rounded-3xl" />
          <Skeleton className="h-64 rounded-3xl" />
          <Skeleton className="h-40 rounded-3xl" />
        </div>
      ) : (
        <>
          <SectionCard title={`Level ${m.week.level.level}`}>
            <div className="flex flex-col gap-2" data-testid="level">
              <ProgressBar
                value={m.week.level.xpIntoLevel / m.week.level.xpForNext}
                aria-label={`Progress to Level ${m.week.level.level + 1}`}
                aria-valuetext={`${m.week.level.xpToNext} XP to Level ${m.week.level.level + 1}`}
                className="h-2"
              />
              <p className="text-sm font-semibold text-fg-secondary">
                {m.week.level.xpToNext} XP to Level {m.week.level.level + 1}. {m.week.xp} XP in all.
              </p>
            </div>
            <ul className="flex flex-col gap-1 text-fg-secondary" data-testid="goal-summary">
              <li>
                This week: {m.week.done} of {m.week.goalDays} {m.week.goalDays === 1 ? 'day' : 'days'}. Change your goal in{' '}
                <Link href="/settings" className="font-bold text-accent underline underline-offset-2">
                  Settings
                </Link>
                .
              </li>
              <li>
                Weeks with your goal met: {m.week.goalWeeksMet}
                {m.week.weeksInARow > 1 ? ` (${m.week.weeksInARow} in a row)` : ''}.
              </li>
              {m.showStreak ? (
                <li className="flex items-center gap-2">
                  <IconFlame width={18} height={18} className="shrink-0 text-accent" />
                  {m.week.streak.current > 0 ? `${m.week.streak.current} ${m.week.streak.current === 1 ? 'day' : 'days'} in a row` : 'Start a new streak today'}
                  {m.week.streak.best > 0 ? `. Best: ${m.week.streak.best} ${m.week.streak.best === 1 ? 'day' : 'days'}.` : '.'}
                </li>
              ) : null}
            </ul>
          </SectionCard>

          <BadgesSection earned={m.badges.earned} announced={m.announced} />

          <section aria-labelledby="skills-heading" className="flex flex-col gap-4">
            <h2 id="skills-heading" className="text-xl font-extrabold tracking-tight">
              Skills by strand
            </h2>
            {m.strands.map((s, i) => (
              <StrandSection key={s.strand} strand={s} rows={m.rows.filter((r) => r.strand === s.strand)} defaultOpen={i === 0} />
            ))}
          </section>
        </>
      )}
    </PageContainer>
  );
}

function BadgesSection({ earned, announced }: { earned: readonly string[]; announced: readonly string[] }) {
  const earnedSet = new Set(earned);
  const ways = waysToEarn(earnedSet);
  return (
    <SectionCard title="Badges">
      <span id="badges" className="-mt-4" />
      {announced.length > 0 ? (
        <p role="status" className="sr-only">
          {`New ${announced.length === 1 ? 'badge' : 'badges'}: ${announced.map((b) => badgeInfo(b).title).join(', ')}`}
        </p>
      ) : null}
      {earned.length === 0 ? (
        <p className="text-fg-secondary">No badges yet. Finish a lesson and your first one is yours to keep.</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2" data-testid="earned-badges">
          {earned.map((id) => {
            const b = badgeInfo(id);
            return (
              <li key={id} className="flex items-start gap-3 rounded-2xl bg-surface-raised p-3" data-badge={id}>
                <span aria-hidden="true" className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent">
                  <IconStar width={18} height={18} />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="font-bold">
                    {b.title}
                    {announced.includes(id) ? <span className={cn('ml-2 rounded-full border border-accent px-2 py-0.5 text-xs font-bold text-accent')}>New</span> : null}
                  </span>
                  <span className="text-sm text-fg-secondary">{b.how}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {ways.length > 0 ? (
        <details className="group rounded-2xl border border-border-subtle" data-testid="ways-to-earn">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 font-bold marker:hidden [&::-webkit-details-marker]:hidden">
            Ways to earn badges
            <span aria-hidden="true" className="text-xl text-fg-secondary group-open:rotate-90 motion-safe:transition-transform">
              &rsaquo;
            </span>
          </summary>
          <ul className="flex flex-col gap-3 px-4 pb-4">
            {ways.map((w) => (
              <li key={w.id}>
                <p className="font-semibold">{w.title}</p>
                <p className="text-sm text-fg-secondary">{w.how}</p>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </SectionCard>
  );
}
