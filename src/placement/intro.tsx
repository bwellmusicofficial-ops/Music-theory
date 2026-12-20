'use client';

import Link from 'next/link';
import { buttonClasses } from '@/components/site/button-link';
import { IconArrowLeft } from '@/components/site/icons';
import { ScreenHeading } from '@/lesson/player/screen-heading';
import type { TestHint } from './storage';

export type StartChoice = TestHint | 'new';

const CHOICES: { id: StartChoice; title: string; detail: string }[] = [
  { id: 'new', title: "I'm new to music theory", detail: 'No test. Start at the first lesson.' },
  { id: 'some', title: 'I can read some notes and rhythms', detail: 'The test starts at the easier end.' },
  { id: 'grade1', title: "I've done Grade 1 or more", detail: 'The test starts further along.' },
];

/** First screen (docs 7.1): which sounds most like you. The answer only chooses where to start; it is not kept. */
export function Intro({ onChoose, retake, note }: { onChoose: (c: StartChoice) => void; retake: boolean; note: string | null }) {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-6" data-testid="placement-intro">
      <div>
        <Link href="/" className={buttonClasses('ghost', 'md', '-ml-3')}>
          <IconArrowLeft width={20} height={20} />
          Back to home
        </Link>
      </div>
      <ScreenHeading eyebrow="Find your level" size="lg">
        Which sounds most like you?
      </ScreenHeading>
      {note ? (
        <p role="status" className="rounded-2xl border border-border-subtle bg-surface p-4 text-fg-secondary">
          {note}
        </p>
      ) : null}
      <ul className="flex flex-col gap-3">
        {CHOICES.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => onChoose(c.id)}
              data-testid={`choice-${c.id}`}
              className="flex min-h-16 w-full flex-col items-start gap-0.5 rounded-2xl border border-border bg-surface px-4 py-3 text-left shadow-md hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span className="text-lg font-bold">{c.title}</span>
              <span className="text-sm text-fg-secondary">{c.detail}</span>
            </button>
          </li>
        ))}
      </ul>
      <ul className="flex flex-col gap-2 text-fg-secondary">
        <li>About 10 minutes of quick questions, one at a time.</li>
        <li>There is no timer on a question, and answers are not marked as you go.</li>
        <li>You can stop and place yourself whenever you like.</li>
        <li>Lessons we mark as done stay open, and every other lesson is open too.</li>
        {retake ? <li>You have taken this before. Taking it again can only move you on.</li> : null}
        <li>Your answers stay on this device.</li>
      </ul>
    </div>
  );
}
