'use client';

import type { ReactNode } from 'react';
import { IconButton, ProgressBar } from '@/components/ui';

export interface MixShellProps {
  /** 0..1. */
  progress: number;
  /** "3 of 12", or a word for a screen with no count. */
  label: string;
  /** The spoken form of `label`, for the progress bar. */
  labelSpoken: string;
  onExit: () => void;
  exitLabel?: string;
  /** Polite announcement for screen readers. */
  announce: string;
  children: ReactNode;
}

/** The full-screen frame of a mix, like a lesson's: a close button, a thin progress bar, one task below. No site navigation. */
export function MixShell({ progress, label, labelSpoken, onExit, exitLabel = 'Stop for now', announce, children }: MixShellProps) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-bg text-fg" data-testid="mix-player">
      <header className="z-10 shrink-0 border-b border-border-subtle bg-bg px-4 pt-3 pb-2">
        <div className="mx-auto flex w-full max-w-xl items-center gap-3">
          <IconButton
            aria-label={exitLabel}
            onClick={onExit}
            icon={
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            }
          />
          <ProgressBar value={progress} aria-label="Mix progress" aria-valuetext={labelSpoken} className="flex-1" />
        </div>
        <p data-testid="mix-position" className="mx-auto w-full max-w-xl pt-1 pl-14 text-xs font-semibold text-muted">
          {label}
        </p>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex min-h-full w-full max-w-xl flex-col px-4 pt-6">{children}</div>
      </div>
      <p role="status" aria-live="polite" className="sr-only" data-testid="announcer">
        {announce}
      </p>
    </div>
  );
}
