import Link from 'next/link';
import { STRAND_NAMES } from '@/components/ui';
import { cn } from '@/components/ui/cn';
import type { Strand } from '@/lesson/schema';
import type { StatusWord } from '@/mastery/types';
import { IconArrowRight } from '../icons';
import { SectionCard } from '../section-card';
import { strandColour } from '../strand-colour';
import { strandSentence, type StrandStatus } from './motivation-view';

/**
 * How each skill stands, as a bar in four patterns so it never relies on colour: mastered is solid, strong has a
 * dense hatch, getting there and learning have a light hatch, not started is an outline. The sentence underneath
 * says the same in words (and is what a screen reader hears; the bar itself is hidden from it).
 */
const SEGMENTS: { id: string; words: StatusWord[]; pattern: (c: string) => string | undefined; border: boolean }[] = [
  { id: 'mastered', words: ['mastered'], pattern: (c) => c, border: false },
  { id: 'strong', words: ['strong'], pattern: (c) => `repeating-linear-gradient(135deg, ${c} 0 3px, transparent 3px 5px)`, border: true },
  { id: 'learning', words: ['getting-there', 'learning'], pattern: (c) => `repeating-linear-gradient(135deg, ${c} 0 1.5px, transparent 1.5px 6px)`, border: true },
  { id: 'to-start', words: ['not-started'], pattern: () => undefined, border: true },
];

export function SegmentedBar({ strand, counts, className }: { strand: Strand; counts: Record<StatusWord, number>; className?: string }) {
  const colour = strandColour(strand);
  return (
    <div aria-hidden="true" className={cn('flex h-3 w-full gap-0.5 overflow-hidden rounded-full', className)} data-testid="segmented-bar">
      {SEGMENTS.map((seg) => {
        const n = seg.words.reduce((sum, w) => sum + counts[w], 0);
        if (n === 0) return null;
        return (
          <span
            key={seg.id}
            data-segment={seg.id}
            className="h-full first:rounded-l-full last:rounded-r-full"
            style={{
              flexGrow: n,
              flexBasis: 0,
              minWidth: 6,
              background: seg.pattern(colour),
              boxShadow: seg.border ? `inset 0 0 0 1.5px ${colour}` : undefined,
            }}
          />
        );
      })}
    </div>
  );
}

/** One strand: its name, the bar and the sentence. */
export function StrandMeter({ meter }: { meter: StrandStatus }) {
  const sentence = strandSentence(meter);
  return (
    <li className="flex flex-col gap-1.5" data-strand={meter.strand}>
      <div className="flex items-center gap-2">
        <span aria-hidden="true" className="size-3 shrink-0 rounded-full" style={{ background: strandColour(meter.strand) }} />
        <span className="font-semibold">{STRAND_NAMES[meter.strand]}</span>
      </div>
      <SegmentedBar strand={meter.strand} counts={meter.counts} />
      <p className="text-sm text-fg-secondary">{sentence}</p>
    </li>
  );
}

/** Every strand's skills by status, with a link to the progress page. Nothing until some skill exists. */
export function StrandMeters({ meters }: { meters: readonly StrandStatus[] }) {
  if (meters.length === 0) return null;
  return (
    <SectionCard
      title="Strands"
      action={
        <Link href="/progress" className="inline-flex min-h-11 items-center gap-1 font-bold text-accent underline underline-offset-2">
          All skills
          <IconArrowRight width={16} height={16} />
        </Link>
      }
    >
      <ul className="flex flex-col gap-4">
        {meters.map((m) => (
          <StrandMeter key={m.strand} meter={m} />
        ))}
      </ul>
      <p className="text-xs text-fg-secondary">Solid: mastered. Dense stripes: strong. Light stripes: getting there. Outline: to start.</p>
    </SectionCard>
  );
}
