import { Suspense } from 'react';
import { loadMixPageData } from '@/mix/lessons.server';
import { HomeHarness } from './harness';

/**
 * Test harness (dev routes only): puts a made-up learner on the device so the home page, /progress and Settings can
 * be seen in every state in a browser. /dev/home?scenario=new|due|caught-up|streak|mastered. The page says "seeded" when it is
 * done; then go to /, /progress or /settings (everything is in localStorage). "new" is a visitor with nothing saved,
 * "due" has reviews waiting and two practice days, "caught-up" has nothing due, "streak" is caught up with a
 * six-day streak (one rest day), a level, a met goal and some badges; "mastered" has
 * two lessons whose skills are all mastered and other skills at each status.
 */
export default function DevHomePage() {
  const { lessons } = loadMixPageData();
  return (
    <main id="main-content" tabIndex={-1} className="flex flex-1 flex-col outline-none">
      <Suspense fallback={null}>
        <HomeHarness lessons={lessons} />
      </Suspense>
    </main>
  );
}
