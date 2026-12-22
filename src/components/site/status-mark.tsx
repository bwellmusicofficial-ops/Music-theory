import type { StatusWord } from '@/mastery/types';
import { IconCheck } from './icons';

/** How full the pie is for each status. Mastered is a tick instead. Words go with every one of them. */
const FILL: Record<StatusWord, number> = { 'not-started': 0, learning: 0.25, 'getting-there': 0.5, strong: 0.75, mastered: 1 };

export function StatusMark({ status }: { status: StatusWord }) {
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
