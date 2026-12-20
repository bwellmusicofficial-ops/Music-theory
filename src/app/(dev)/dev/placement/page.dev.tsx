import { Suspense } from 'react';
import { PlacementHarness } from './harness';

/**
 * Test harness (dev routes only): the real placement flow with an imaginary learner who answers for themselves.
 *   /dev/placement?known=N      the learner knows the first N lessons of every strand (default 3; 99 is everything)
 *   &until=K                    stop answering after K answers and show the real question (to reload and resume)
 *   &hint=some|grade1           where the test starts (default some)
 *   &keep=1                     do not wipe the device first
 * It wipes the progress keys (not settings) unless keep=1, so every visit starts as a new device.
 */
export default function DevPlacementPage() {
  return (
    <Suspense fallback={null}>
      <PlacementHarness />
    </Suspense>
  );
}
