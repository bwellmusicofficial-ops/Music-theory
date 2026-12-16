import { Suspense } from 'react';
import { loadMixPageData } from '@/mix/lessons.server';
import { MixHarness } from './harness';

/**
 * Test harness (dev routes only): puts a made-up learner on the device and shows the home page's "Today's mix"
 * card for it. /dev/mix?scenario=due|caught-up|new-learner|nothing-available|in-progress|done, and add keep=1
 * to look at the card again without re-seeding (after playing some of the mix, say). The card's button goes to
 * the real /mix page.
 */
export default function DevMixPage() {
  const { lessons, metas } = loadMixPageData();
  return (
    <main id="main-content" tabIndex={-1} className="flex flex-1 flex-col outline-none">
      <Suspense fallback={null}>
        <MixHarness lessons={lessons} metas={metas} />
      </Suspense>
    </main>
  );
}
