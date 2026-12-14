'use client';

import Link from 'next/link';
import { buttonClasses } from '@/components/site/button-link';
import { IconArrowRight, IconCheck, IconStar } from '@/components/site/icons';
import { Button } from '@/components/ui';
import { ActionBar } from '@/lesson/player/action-bar';
import { ScreenHeading } from '@/lesson/player/screen-heading';
import type { MixMode } from '../mastery/types';
import { countLine, STATUS_WORDS, type EndSummary } from './summary';
import type { NextTarget } from './today-view';

export interface EndScreenProps {
  summary: EndSummary;
  mode: MixMode;
  next: NextTarget | null;
  /** What "Another round" would play (warm-up skills only), or null when there is nothing to ask. */
  another: { mode: MixMode; label: string } | null;
  onAnother: (mode: MixMode) => void;
  onHome: () => void;
}

/**
 * The end of a mix (docs 4.6): a plain count, what got stronger, the XP, a suggested next lesson and a way home.
 * It never starts anything by itself and shows no percentage. No animation: it appears as it is.
 */
export function EndScreen({ summary, mode, next, another, onAnother, onHome }: EndScreenProps) {
  const heading = mode === 'daily' ? 'Done for today' : 'Nice work';
  return (
    <>
      <div className="flex flex-1 flex-col gap-6" data-testid="mix-end">
        <ScreenHeading eyebrow="Mix complete">{heading}</ScreenHeading>

        <p className="text-lg text-fg-secondary" data-testid="mix-count">
          {countLine(summary)}
        </p>

        <section aria-labelledby="mix-xp-title" className="flex flex-col gap-1 rounded-2xl border border-border-subtle bg-surface p-4">
          <h2 id="mix-xp-title" className="sr-only">
            Points
          </h2>
          <p className="text-4xl font-extrabold tabular-nums tracking-tight" data-testid="mix-xp">
            +{summary.xp} XP
          </p>
          <p className="text-fg-secondary">
            Level {summary.level.level}, {summary.level.xpToNext} XP to Level {summary.level.level + 1}
          </p>
          {summary.levelUp ? (
            <p className="font-bold text-success" data-testid="mix-level-up">
              You reached Level {summary.level.level}
            </p>
          ) : null}
        </section>

        <section aria-labelledby="mix-stronger-title" className="flex flex-col gap-3">
          <h2 id="mix-stronger-title" className="text-lg font-extrabold tracking-tight">
            {summary.stronger.length === 1 ? '1 skill got stronger' : summary.stronger.length > 1 ? `${summary.stronger.length} skills got stronger` : 'Your answers are saved'}
          </h2>
          {summary.stronger.length > 0 ? (
            <ul className="flex flex-col gap-2" data-testid="mix-stronger">
              {summary.stronger.map((s) => (
                <li key={s.skill} className="flex items-center justify-between gap-3 rounded-xl bg-surface-raised px-4 py-3">
                  <span className="font-semibold">{s.label}</span>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-fg-secondary">
                    {s.status === 'mastered' ? <IconStar width={16} height={16} className="text-warning" /> : <IconCheck width={16} height={16} className="text-success" />}
                    {STATUS_WORDS[s.status]}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-fg-secondary">Each skill comes back when it is ready for another look.</p>
          )}
        </section>

        {summary.lookAgain.length > 0 ? (
          <section aria-labelledby="mix-again-title" className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface p-4" data-testid="mix-look-again">
            <h2 id="mix-again-title" className="text-lg font-extrabold tracking-tight">
              Look at this again
            </h2>
            <p className="text-fg-secondary">The mix moved on from these. A quick look at the lesson helps, and they will come back tomorrow.</p>
            <ul className="flex flex-col gap-2">
              {summary.lookAgain.map((l) => (
                <li key={l.skill} className="flex items-center justify-between gap-3">
                  <span className="font-semibold">{l.label}</span>
                  <Link href={`/lessons/${l.lessonId}`} className={buttonClasses('secondary', 'md', 'shrink-0')}>
                    Open the lesson
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {next ? (
          <section aria-labelledby="mix-next-title" className="flex flex-col gap-3">
            <h2 id="mix-next-title" className="text-lg font-extrabold tracking-tight">
              Up next
            </h2>
            <Link href={next.href} className={buttonClasses('secondary', 'lg', 'w-full')}>
              <span className="min-w-0 text-center">{next.title}</span>
              <IconArrowRight width={20} height={20} />
            </Link>
          </section>
        ) : null}
      </div>

      <ActionBar>
        {another ? (
          <Button variant="secondary" size="lg" onClick={() => onAnother(another.mode)}>
            {another.label}
          </Button>
        ) : null}
        <Button size="lg" onClick={onHome}>
          Back to home
        </Button>
      </ActionBar>
    </>
  );
}
