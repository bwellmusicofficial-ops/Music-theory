import Link from 'next/link';
import { IconArrowRight, IconStar } from '../icons';
import { SectionCard } from '../section-card';
import { badgeInfo } from './motivation-view';

/**
 * Badges the learner has earned since the last visit. Shown once; every badge stays on the progress page. A
 * polite live region says it aloud without moving focus.
 */
export function NewBadgeCard({ ids }: { ids: readonly string[] }) {
  if (ids.length === 0) return null;
  const shown = ids.slice(0, 3).map(badgeInfo);
  const more = ids.length - shown.length;
  return (
    <SectionCard title={ids.length === 1 ? 'New badge' : 'New badges'}>
      <p role="status" className="sr-only">
        {`New ${ids.length === 1 ? 'badge' : 'badges'}: ${shown.map((b) => b.title).join(', ')}${more > 0 ? ` and ${more} more` : ''}`}
      </p>
      <ul className="flex flex-col gap-2" data-testid="new-badges">
        {shown.map((b) => (
          <li key={b.id} className="flex items-center gap-3 rounded-2xl bg-surface-raised p-3">
            <span aria-hidden="true" className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent">
              <IconStar width={18} height={18} />
            </span>
            <span className="font-bold">{b.title}</span>
          </li>
        ))}
        {more > 0 ? <li className="px-1 text-sm font-semibold text-fg-secondary">and {more} more</li> : null}
      </ul>
      <Link href="/progress#badges" className="inline-flex min-h-11 items-center gap-1 self-start font-bold text-accent underline underline-offset-2">
        See your badges
        <IconArrowRight width={16} height={16} />
      </Link>
    </SectionCard>
  );
}
