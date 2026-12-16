import type { Metadata } from 'next';
import { Suspense } from 'react';
import { loadMixPageData } from '@/mix/lessons.server';
import { MixRunner } from '@/mix/mix-runner';

export const metadata: Metadata = { title: 'Daily mix' };

export default function MixPage() {
  const { metas, glossary } = loadMixPageData();
  return (
    // useSearchParams (the round asked for in the address) needs a Suspense boundary on a prerendered page.
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center text-fg-secondary" role="status">
          Loading your mix
        </div>
      }
    >
      <MixRunner lessonMetas={metas} glossary={glossary} />
    </Suspense>
  );
}
