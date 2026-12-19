'use client';

import { Button } from '@/components/ui';
import type { GameResult, Slip } from './engine';

export interface ResultsScreenProps {
  result: GameResult;
  /** Previous best for this family, when the parent knows one. */
  bestScore?: number;
  onPlayAgain: () => void;
  onExit: () => void;
}

const TOP_SLIPS = 4;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bb-stat">
      <dt className="text-xs font-bold uppercase tracking-widest text-muted">{label}</dt>
      <dd className="m-0 text-2xl font-black tabular-nums">{value}</dd>
    </div>
  );
}

function slipText(s: Slip): string {
  const parts: string[] = [];
  if (s.short > 0) parts.push(`${s.short} short`);
  if (s.long > 0) parts.push(`${s.long} over`);
  if (s.skipped > 0) parts.push(`${s.skipped} skipped`);
  return parts.join(', ');
}

export function ResultsScreen({ result, bestScore, onPlayAgain, onExit }: ResultsScreenProps) {
  const isBest = bestScore !== undefined && result.score > bestScore;
  const worst = result.slips.slice(0, TOP_SLIPS);
  return (
    <div className="flex flex-col gap-5 p-5 sm:p-8">
      <div>
        <h1 className="m-0 text-sm font-bold uppercase tracking-widest text-fg-secondary">Round over</h1>
        <p className="bb-score m-0 mt-1" data-testid="bb-final-score">
          {result.score}
        </p>
        <p className="m-0 text-sm font-bold uppercase tracking-widest text-muted">points</p>
        {isBest ? (
          <p className="mt-3 inline-block rounded-full bg-warning px-4 py-1 text-base font-black text-on-warning" data-testid="bb-pb">
            <span aria-hidden="true">★ </span>New personal best!
          </p>
        ) : null}
      </div>
      <dl className="m-0 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Bars solved" value={String(result.solved)} />
        <Stat label="Tidy bars" value={String(result.tidy)} />
        <Stat label="First try" value={String(result.firstTry)} />
        <Stat label="Best streak" value={String(result.bestStreak)} />
      </dl>
      <section aria-labelledby="bb-practise">
        <h2 id="bb-practise" className="m-0 text-lg font-black">
          {worst.length > 0 ? 'Time signatures to practise' : 'No slips'}
        </h2>
        {worst.length > 0 ? (
          <ul className="m-0 mt-2 grid list-none grid-cols-1 gap-2 p-0 min-[480px]:grid-cols-2" data-testid="bb-slips">
            {worst.map((s) => (
              <li key={s.name} className="bb-stat">
                <p className="m-0 text-lg font-black">{s.name}</p>
                <p className="m-0 text-sm font-bold text-fg-secondary">{slipText(s)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 mt-1 text-fg-secondary">Every bar added up first time.</p>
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
