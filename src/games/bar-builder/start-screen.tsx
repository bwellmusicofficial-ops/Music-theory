'use client';

import { useState } from 'react';
import { Button } from '@/components/ui';
import { FAMILIES, type FamilyId } from './families';

export interface StartScreenProps {
  untimed: boolean;
  untimedBars: number;
  roundSeconds: number;
  initialFamily: FamilyId;
  /** Best score for a family, from the parent. */
  bestFor: (family: FamilyId) => number | undefined;
  onStart: (family: FamilyId) => void;
  onExit: () => void;
}

export function StartScreen({ untimed, untimedBars, roundSeconds, initialFamily, bestFor, onStart, onExit }: StartScreenProps) {
  const [family, setFamily] = useState<FamilyId>(initialFamily);
  const best = bestFor(family);
  return (
    <div className="flex flex-col gap-5 p-5 sm:p-8">
      <div>
        <h1 className="bb-title m-0">Bar Builder</h1>
        <p className="mt-3 max-w-prose text-lg font-medium text-fg-secondary">
          {untimed
            ? `Add notes and rests until the bar adds up. Take your time: no clock, ${untimedBars} bars.`
            : `Add notes and rests until the bar adds up, as many bars as you can in ${roundSeconds} seconds.`}{' '}
          Write it neatly, with the rests and beats grouped the usual way, for a tidy bonus.
        </p>
        {best !== undefined && best > 0 ? (
          <p className="mt-2 text-sm font-bold text-strand-rhythm" data-testid="bb-best">
            Best score: {best}
          </p>
        ) : null}
      </div>

      <fieldset className="m-0 border-0 p-0">
        <legend className="mb-2 text-sm font-bold uppercase tracking-widest text-fg-secondary">Which bars</legend>
        <div className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-2">
          {FAMILIES.map((f) => (
            <label key={f.id} className="flex">
              <input type="radio" name="bb-family" value={f.id} checked={family === f.id} onChange={() => setFamily(f.id)} className="sr-only" />
              <span className="bb-choice">
                <span>{f.label}</span>
                <span className="text-xs font-semibold text-fg-secondary">{f.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" onClick={() => onStart(family)}>
          Start
        </Button>
        <Button size="lg" variant="ghost" onClick={onExit}>
          Exit
        </Button>
      </div>
    </div>
  );
}

