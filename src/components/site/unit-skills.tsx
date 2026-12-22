'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { ProgressBar } from '@/components/ui';
import { useLearnerModel } from '@/mastery/hooks';
import type { LessonMeta } from '@/progress-view';
import { skillRows, STATUS_WORDS } from './home/motivation-view';
import { IconArrowRight } from './icons';
import { SectionCard } from './section-card';
import { Skeleton } from './skeleton';
import { StatusMark } from './status-mark';

/** The skills a unit's lessons teach, each with its status word and a strength bar. Loaded on demand by the unit page. */
export default function UnitSkills({ lessons }: { lessons: readonly LessonMeta[] }) {
  const learner = useLearnerModel();
  const ready = learner.status === 'ready';
  const rows = useMemo(() => skillRows(lessons, learner.model.skills, learner.now), [lessons, learner.model.skills, learner.now]);

  if (!ready) return <Skeleton className="h-48 rounded-3xl" />;
  if (rows.length === 0) return null;
  return (
    <SectionCard title="Skills in this unit">
      <ul className="flex flex-col gap-2" data-testid="unit-skills">
        {rows.map((r) => (
          <li key={r.skill} className="flex items-start gap-3 rounded-2xl bg-surface-raised p-3" data-skill={r.skill} data-status={r.status}>
            <StatusMark status={r.status} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="font-bold">{r.label}</span>
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-fg-secondary">
                <span className="font-semibold">{STATUS_WORDS[r.status]}</span>
                {r.due ? <span className="rounded-full border border-accent px-2 py-0.5 text-xs font-bold text-accent">Ready for review</span> : null}
              </span>
              {r.status !== 'not-started' ? (
                <ProgressBar value={r.strength} strand={r.strand} aria-label={`${r.label}: how well you know it`} aria-valuetext={STATUS_WORDS[r.status]} className="h-1.5" />
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      <Link href="/progress" className="inline-flex min-h-11 items-center gap-2 self-start rounded-full bg-surface-raised px-4 text-sm font-bold text-fg hover:bg-border-subtle">
        See all your progress
        <IconArrowRight width={16} height={16} />
      </Link>
    </SectionCard>
  );
}
