'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { PageContainer } from '@/components/site/page-container';
import type { LessonMeta } from '@/progress-view';
import type { Lesson } from '@/lesson/schema';
import { isScenario, seedMixProgress, seedScenario, SCENARIOS, type Scenario } from '@/mix/dev-seed';
import { TodayCardLive, type TodayMixSummary } from '@/mix/today-card-live';

export function MixHarness({ lessons, metas }: { lessons: readonly Lesson[]; metas: readonly LessonMeta[] }) {
  const params = useSearchParams();
  const raw = params.get('scenario');
  const scenario: Scenario = isScenario(raw) ? raw : 'due';
  const keep = params.get('keep') === '1';
  const [seeded, setSeeded] = useState<Scenario | 'kept' | null>(null);
  const [summary, setSummary] = useState<TodayMixSummary | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Off the effect's own turn, like the hooks that read this storage.
    void Promise.resolve().then(async () => {
      if (cancelled) return;
      if (!keep) {
        const now = Date.now();
        seedScenario(scenario, lessons, now);
        await seedMixProgress(scenario, lessons, now);
      }
      if (cancelled) return;
      setSeeded(keep ? 'kept' : scenario);
    });
    return () => {
      cancelled = true;
    };
  }, [scenario, keep, lessons]);

  return (
    <PageContainer className="gap-4">
      <h1 className="text-2xl font-extrabold tracking-tight">Mix harness</h1>
      <p className="text-sm text-fg-secondary" data-testid="harness-scenarios">
        Scenarios: {SCENARIOS.join(', ')}
      </p>
      {seeded ? (
        <>
          <TodayCardLive lessonMetas={metas} onSummary={setSummary} />
          <p className="sr-only" data-testid="harness-summary">
            {summary ? `${summary.state} mix=${summary.hasMix} backlog=${summary.backlog}` : 'waiting'}
          </p>
        </>
      ) : null}
    </PageContainer>
  );
}
