'use client';

import type { ReactNode } from 'react';
import { Button, IconButton, ProgressBar } from '@/components/ui';

export interface ShellProps {
  /** 0..1 */
  progress: number;
  label: string;
  labelSpoken: string;
  onExit: () => void;
  onPlaceNow?: () => void;
  announce: string;
  children: ReactNode;
}

/** The full-screen frame of the test, like a lesson's and the mix's: close, a progress bar, "Place me now", one task below. */
export function PlacementShell({ progress, label, labelSpoken, onExit, onPlaceNow, announce, children }: ShellProps) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-bg text-fg" data-testid="placement-test">
      <header className="z-10 shrink-0 border-b border-border-subtle bg-bg px-4 pt-3 pb-2">
        <div className="mx-auto flex w-full max-w-xl items-center gap-3">
          <IconButton
            aria-label="Stop for now"
            onClick={onExit}
            icon={
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            }
          />
          <ProgressBar value={progress} aria-label="Test progress" aria-valuetext={labelSpoken} className="flex-1" />
          {onPlaceNow ? (
            <Button variant="ghost" size="md" onClick={onPlaceNow} data-testid="place-now" className="shrink-0">
              Place me now
            </Button>
          ) : null}
        </div>
        <p data-testid="placement-position" className="mx-auto w-full max-w-xl pt-1 pl-14 text-xs font-semibold text-muted">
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
