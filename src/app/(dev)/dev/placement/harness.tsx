'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import type { Lesson } from '@/lesson/schema';
import { buildTracks } from '@/mastery/placement';
import { SETTINGS_KEY } from '@/settings/storage';
import { writeSaved } from '@/placement/storage';
import { PlacementRunner } from '@/placement/runner';
import type { PlacementQuestion } from '@/mastery/placement';

export function PlacementHarness() {
  const params = useSearchParams();
  const known = Number(params.get('known') ?? 3);
  const until = params.get('until') === null ? undefined : Number(params.get('until'));
  const keep = params.get('keep') === '1';
  const hint = params.get('hint') === 'grade1' ? 'grade1' : 'some';
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void Promise.resolve().then(() => {
      if (!keep) {
        for (const key of Object.keys(localStorage)) if (key.startsWith('mtn:v1:') && key !== SETTINGS_KEY) localStorage.removeItem(key);
        // Start the test directly: the harness is about the test, not the first screen.
        const now = Date.now();
        writeSaved({ version: 1, setup: { hint, seed: 11, startedAt: now, terminology: 'uk', completed: [] }, answers: [] });
      }
      setReady(true);
    });
  }, [keep, hint]);

  const simulate = useCallback(
    (q: PlacementQuestion, lessons: readonly Lesson[]) => {
      const ids = new Set(buildTracks(lessons).flatMap((t) => t.lessons.slice(0, known).map((l) => l.id)));
      return ids.has(q.lessonId);
    },
    [known],
  );
  return ready ? <PlacementRunner simulate={simulate} simulateUntil={until} /> : null;
}
