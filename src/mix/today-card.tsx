import Link from 'next/link';
import type { ReactNode } from 'react';
import { buttonClasses } from '@/components/site/button-link';
import { IconArrowRight, IconCheck, IconPlay } from '@/components/site/icons';
import { ProgressBar } from '@/components/ui';
import type { MixItemKind } from '../mastery/types';
import type { NextTarget, TodayCardProps } from './today-view';

/**
 * "Today's mix" for the home page. Data in, markup out: it reads no storage and no URL. The container that
 * does is `TodayCardLive`. A new learner is shown a small, quiet card; the home page may leave it out (doc 9).
 */

const CARD = 'relative flex flex-col gap-4 overflow-hidden rounded-3xl border border-border-subtle p-6 shadow-lg';
const GRADIENT = { background: 'linear-gradient(145deg, color-mix(in srgb, var(--accent) 26%, var(--surface)), var(--surface) 75%)' };

function Glow() {
  return <span aria-hidden="true" className="absolute -right-10 -top-10 size-40 rounded-full bg-accent opacity-25 blur-2xl" />;
}

function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="relative text-sm font-extrabold uppercase tracking-wider text-fg">{children}</p>;
}

/** One small shape per kind, so a chip never relies on colour: review (loop), fix-up (pencil), firm up (target), warm-up (sun). */
function ChipIcon({ kind }: { kind: MixItemKind }) {
  const common = { viewBox: '0 0 24 24', width: 16, height: 16, fill: 'none', stroke: 'currentColor', strokeWidth: 2.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true, focusable: false };
  switch (kind) {
    case 'due':
      return (
        <svg {...common}>
          <path d="M20 12a8 8 0 1 1-2.5-5.8" />
          <path d="M20 4v5h-5" />
        </svg>
      );
    case 'fixup':
      return (
        <svg {...common}>
          <path d="M4 20l1-4L16 5l3 3L8 19z" />
        </svg>
      );
    case 'weak':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      );
    case 'warmup':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" />
        </svg>
      );
  }
}

function NextLink({ next, variant = 'primary' }: { next: NextTarget; variant?: 'primary' | 'secondary' }) {
  return (
    <Link href={next.href} className={buttonClasses(variant, 'lg', 'relative w-full py-2 sm:w-auto sm:self-start')}>
      <span className="min-w-0 text-center">Next lesson: {next.title}</span>
      <IconArrowRight width={20} height={20} />
    </Link>
  );
}

/** `hideNext`: the page around the card already offers the next lesson (the home page), so the card does not repeat it. */
export function TodayCard(props: TodayCardProps & { hideNext?: boolean }) {
  switch (props.state) {
    case 'ready':
      return (
        <section aria-labelledby="today-title" data-testid="today-card" data-state="ready" className={CARD} style={GRADIENT}>
          <Glow />
          <Eyebrow>Today&apos;s mix</Eyebrow>
          <h2 id="today-title" className="relative text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
            About {props.minutes} {props.minutes === 1 ? 'minute' : 'minutes'}
          </h2>
          <ul aria-label="What is in today's mix" className="relative flex flex-wrap gap-2">
            {props.chips.map((c) => (
              <li
                key={c.kind}
                data-kind={c.kind}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-raised px-3 py-1 text-sm font-semibold text-fg"
              >
                <span className="text-accent">
                  <ChipIcon kind={c.kind} />
                </span>
                {c.label}
              </li>
            ))}
          </ul>
          <Link href={props.startHref} className={buttonClasses('primary', 'lg', 'relative w-full sm:w-auto sm:self-start')}>
            <IconPlay width={20} height={20} />
            Start mix
          </Link>
        </section>
      );

    case 'in-progress':
      return (
        <section aria-labelledby="today-title" data-testid="today-card" data-state="in-progress" className={CARD} style={GRADIENT}>
          <Glow />
          <Eyebrow>Today&apos;s mix</Eyebrow>
          <h2 id="today-title" className="relative text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
            Pick up where you left off
          </h2>
          <div className="relative flex flex-col gap-2">
            <ProgressBar
              value={props.total > 0 ? props.done / props.total : 0}
              aria-label="Today's mix progress"
              aria-valuetext={`${props.done} of ${props.total} questions done`}
            />
            <p className="text-sm font-semibold text-fg-secondary">
              {props.done} of {props.total} questions done
            </p>
          </div>
          <Link href={props.startHref} className={buttonClasses('primary', 'lg', 'relative w-full sm:w-auto sm:self-start')}>
            <IconPlay width={20} height={20} />
            Continue mix
          </Link>
        </section>
      );

    case 'all-caught-up':
      return (
        <section aria-labelledby="today-title" data-testid="today-card" data-state="all-caught-up" className={CARD} style={GRADIENT}>
          <Glow />
          <Eyebrow>Today&apos;s mix</Eyebrow>
          <h2 id="today-title" className="relative flex items-center gap-3 text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
            <span aria-hidden="true" className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-success text-on-success">
              <IconCheck width={20} height={20} strokeWidth={3} />
            </span>
            All caught up
          </h2>
          <p className="relative text-fg-secondary">Nothing to review today.</p>
          <div className="relative flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {props.next && !props.hideNext ? <NextLink next={props.next} /> : null}
            {props.warmupHref ? (
              <Link href={props.warmupHref} className={buttonClasses(props.next ? 'secondary' : 'primary', 'lg', 'w-full px-3! py-2 text-center sm:w-auto sm:px-7!')}>
                Quick warm-up (2 minutes)
              </Link>
            ) : null}
          </div>
        </section>
      );

    case 'nothing-available':
      return (
        <section aria-labelledby="today-title" data-testid="today-card" data-state="nothing-available" className={CARD} style={GRADIENT}>
          <Glow />
          <Eyebrow>Today&apos;s mix</Eyebrow>
          <h2 id="today-title" className="relative text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
            No questions for today yet
          </h2>
          <p className="relative text-fg-secondary">
            There are no review questions ready for what you have learned so far. They appear as more lessons are checked, so carry on with your lessons.
          </p>
          {props.next && !props.hideNext ? <NextLink next={props.next} /> : null}
        </section>
      );

    case 'new-learner':
      return (
        <section aria-labelledby="today-title" data-testid="today-card" data-state="new-learner" className="flex flex-col gap-2 rounded-3xl border border-border-subtle bg-surface p-5 shadow-md">
          <p className="text-sm font-extrabold uppercase tracking-wider text-muted">Today&apos;s mix</p>
          <h2 id="today-title" className="text-lg font-extrabold tracking-tight">
            Your daily mix starts soon
          </h2>
          <p className="text-fg-secondary">After a few lessons, a short mix each day will bring back what you have learned, so it sticks.</p>
        </section>
      );

    case 'done':
      return (
        <section aria-labelledby="today-title" data-testid="today-card" data-state="done" className="flex flex-col gap-3 rounded-3xl border border-border-subtle bg-surface p-6 shadow-md">
          <Eyebrow>Today&apos;s mix</Eyebrow>
          <h2 id="today-title" className="flex items-center gap-3 text-2xl font-extrabold leading-tight tracking-tight">
            <span aria-hidden="true" className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-success text-on-success">
              <IconCheck width={20} height={20} strokeWidth={3} />
            </span>
            Done for today
          </h2>
          <p className="text-fg-secondary">A new mix tomorrow.</p>
          {props.anotherHref ? (
            <Link href={props.anotherHref} className={buttonClasses('secondary', 'md', 'w-full sm:w-auto sm:self-start')}>
              Another round
            </Link>
          ) : null}
        </section>
      );
  }
}
