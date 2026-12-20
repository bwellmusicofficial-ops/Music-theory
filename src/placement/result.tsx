'use client';

import Link from 'next/link';
import { buttonClasses } from '@/components/site/button-link';
import { IconArrowRight, IconCheck } from '@/components/site/icons';
import { strandColour } from '@/components/site/strand-colour';
import { STRAND_NAMES, type StrandId } from '@/components/ui';
import { ActionBar } from '@/lesson/player/action-bar';
import { ScreenHeading } from '@/lesson/player/screen-heading';
import type { ResultView } from './result-view';

/** The result (docs 7.1): where they start in each strand, in words. Nothing is scored or ranked. */
export function Result({ view, saved }: { view: ResultView; saved: boolean }) {
  return (
    <>
      <div className="flex flex-1 flex-col gap-6" data-testid="placement-result">
        <ScreenHeading eyebrow="Your level">{view.headline}</ScreenHeading>
        <p className="text-lg text-fg-secondary" data-testid="placement-marked">
          {view.marked}
        </p>
        {view.why ? <p className="rounded-2xl border border-border-subtle bg-surface p-4 text-fg-secondary">{view.why}</p> : null}
        <section aria-labelledby="placement-strands" className="flex flex-col gap-3">
          <h2 id="placement-strands" className="text-lg font-extrabold tracking-tight">
            Where you start in each strand
          </h2>
          <ul className="flex flex-col gap-2" data-testid="placement-strands">
            {view.rows.map((r) => (
              <li key={r.strand} data-strand={r.strand} className="flex flex-col gap-1 rounded-xl bg-surface-raised px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 font-semibold">
                    <span aria-hidden="true" className="size-3 shrink-0 rounded-full" style={{ background: strandColour(r.strand as StrandId) }} />
                    {STRAND_NAMES[r.strand as StrandId] ?? r.strand}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-fg-secondary">
                    {r.startTitle === null ? <IconCheck width={16} height={16} className="text-success" /> : null}
                    {r.done} of {r.total} done
                  </span>
                </div>
                <p className="text-fg-secondary">{r.sentence}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <ActionBar>
        <Link href="/" className={buttonClasses('secondary', 'lg', saved ? '' : 'pointer-events-none opacity-60')} aria-disabled={!saved}>
          Back home
        </Link>
        {view.startLessonId ? (
          <Link href={`/lessons/${view.startLessonId}`} className={buttonClasses('primary', 'lg', saved ? '' : 'pointer-events-none opacity-60')} aria-disabled={!saved} data-testid="placement-start">
            Start
            <IconArrowRight width={20} height={20} />
          </Link>
        ) : null}
      </ActionBar>
    </>
  );
}
