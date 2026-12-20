'use client';

import { Button } from '@/components/ui';
import { KIND_LABELS } from './decks';
import type { GameResult } from './engine';

export interface ResultsScreenProps {
  result: GameResult;
  /** Previous best for this deck, when the parent knows one. */
  bestScore?: number;
  onPlayAgain: () => void;
  onExit: () => void;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="se-stat">
      <dt className="text-xs font-bold uppercase tracking-widest text-muted">{label}</dt>
      <dd className="m-0 text-2xl font-black tabular-nums">{value}</dd>
    </div>
  );
}

export function ResultsScreen({ result, bestScore, onPlayAgain, onExit }: ResultsScreenProps) {
  const isBest = bestScore !== undefined && result.score > bestScore;
  return (
    <div className="flex flex-col gap-5 p-5 sm:p-8">
      <div>
        <h1 className="m-0 text-sm font-bold uppercase tracking-widest text-fg-secondary">Round over</h1>
        <p className="se-score m-0 mt-1" data-testid="se-final-score">
          {result.score}
        </p>
        <p className="m-0 text-sm font-bold uppercase tracking-widest text-muted">points</p>
        {isBest ? (
          <p className="mt-3 inline-block rounded-full bg-warning px-4 py-1 text-base font-black text-on-warning" data-testid="se-pb">
            <span aria-hidden="true">★ </span>New personal best!
          </p>
        ) : null}
      </div>
      <dl className="m-0 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Spotted" value={String(result.found)} />
        <Stat label="Missed" value={String(result.missed + result.timedOut)} />
        <Stat label="Best streak" value={String(result.bestStreak)} />
        <Stat label="Top level" value={String(result.maxLevel)} />
      </dl>
      <section aria-labelledby="se-practise">
        <h2 id="se-practise" className="m-0 text-lg font-black">
          {result.slips.length > 0 ? 'Worth practising' : 'No slips'}
        </h2>
        {result.slips.length > 0 ? (
          <ul className="m-0 mt-2 grid list-none grid-cols-1 gap-2 p-0 min-[480px]:grid-cols-2" data-testid="se-slips">
            {result.slips.map((s) => (
              <li key={s.kind} className="se-stat">
                <p className="m-0 text-lg font-black">{KIND_LABELS[s.kind]}</p>
                <p className="m-0 text-sm font-bold text-fg-secondary">missed {s.missed}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 mt-1 text-fg-secondary">You spotted every mistake.</p>
        )}
      </section>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" onClick={onPlayAgain}>
          Play again
        </Button>
        <Button size="lg" variant="ghost" onClick={onExit}>
          Exit
        </Button>
      </div>
    </div>
  );
}
