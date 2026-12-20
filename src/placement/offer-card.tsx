'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { buttonClasses } from '@/components/site/button-link';
import { IconArrowRight } from '@/components/site/icons';
import { dismissOffer, hasSaved, isOfferDismissed, placementTaken } from './storage';

/** Fewer lessons finished than this, and no test taken: the offer shows (docs 7.1). */
export const OFFER_UNTIL_LESSONS = 3;

type Offer = 'hidden' | 'offer' | 'resume';

/** Read after mount (never on the server). The offer is for someone who has not taken the test, has not said no, and has finished fewer than 3 lessons. */
function readOffer(completed: number): Offer {
  if (hasSaved()) return 'resume';
  if (isOfferDismissed() || placementTaken() || completed >= OFFER_UNTIL_LESSONS) return 'hidden';
  return 'offer';
}

/**
 * "Know some theory already?" for the welcome page and /learn. A quiet card, not a banner: one line, one link, and a
 * "No thanks" that stops the offer for good on this device. Nothing shows until the device has been read.
 */
export function PlacementCard({ completed }: { completed: number }) {
  const [offer, setOffer] = useState<Offer>('hidden');
  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) setOffer(readOffer(completed));
    });
    return () => {
      cancelled = true;
    };
  }, [completed]);
  if (offer === 'hidden') return null;
  const resume = offer === 'resume';
  return (
    <section aria-labelledby="placement-card-title" data-testid="placement-card" data-state={offer} className="flex flex-col gap-3 rounded-3xl border border-border-subtle bg-surface p-5 shadow-md">
      <h2 id="placement-card-title" className="text-lg font-extrabold tracking-tight">
        {resume ? 'Carry on finding your level' : 'Know some theory already?'}
      </h2>
      <p className="text-fg-secondary">
        {resume ? 'Your answers are saved. Pick up where you stopped.' : 'Find your level in about 10 minutes, and skip what you know. Or just start at lesson 1.'}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Link href="/placement" className={buttonClasses('secondary', 'lg', 'w-full sm:w-auto')}>
          {resume ? 'Carry on' : 'Find my level'}
          <IconArrowRight width={20} height={20} />
        </Link>
        {resume ? null : (
          <button
            type="button"
            onClick={() => {
              dismissOffer();
              setOffer('hidden');
            }}
            className={buttonClasses('ghost', 'lg', 'w-full sm:w-auto')}
          >
            No thanks
          </button>
        )}
      </div>
    </section>
  );
}
