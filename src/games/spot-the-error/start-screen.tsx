'use client';

import { useState } from 'react';
import { Button } from '@/components/ui';
import { DECKS, type DeckId } from './decks';
import { passageMs } from './engine';

export interface StartScreenProps {
  untimed: boolean;
  passages: number;
  initialDeck: DeckId;
  /** Best score for a deck, from the parent. */
  bestFor: (deck: DeckId) => number | undefined;
  onStart: (deck: DeckId) => void;
  onExit: () => void;
}

export function StartScreen({ untimed, passages, initialDeck, bestFor, onStart, onExit }: StartScreenProps) {
  const [deck, setDeck] = useState<DeckId>(initialDeck);
  const best = bestFor(deck);
  return (
    <div className="flex flex-col gap-5 p-5 sm:p-8">
      <div>
        <h1 className="se-title m-0">Spot the Error</h1>
        <p className="mt-3 max-w-prose text-lg font-medium text-fg-secondary">
          {untimed
            ? `Each bit of music has one mistake in it. Tap it. Take your time: no clock, ${passages} passages.`
            : `Each bit of music has one mistake in it. Tap it before the bar runs out: ${passageMs(1) / 1000} seconds at first, down to ${passageMs(5) / 1000}. ${passages} passages.`}
        </p>
        {best !== undefined && best > 0 ? (
          <p className="mt-2 text-sm font-bold text-strand-score-reading" data-testid="se-best">
            Best score: {best}
          </p>
        ) : null}
      </div>

      <fieldset className="m-0 border-0 p-0">
        <legend className="mb-2 text-sm font-bold uppercase tracking-widest text-fg-secondary">Which deck</legend>
        <div className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-3">
          {DECKS.map((d) => (
            <label key={d.id} className="flex">
              <input type="radio" name="se-deck" value={d.id} checked={deck === d.id} onChange={() => setDeck(d.id)} className="sr-only" />
              <span className="se-choice">
                <span>{d.label}</span>
                <span className="text-xs font-semibold text-fg-secondary">{d.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" onClick={() => onStart(deck)}>
          Start
        </Button>
        <Button size="lg" variant="ghost" onClick={onExit}>
          Exit
        </Button>
      </div>
    </div>
  );
}
