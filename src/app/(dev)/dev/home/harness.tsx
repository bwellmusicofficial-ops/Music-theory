'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { PageContainer } from '@/components/site/page-container';
import type { AttemptEvent } from '@/lesson/contracts';
import { ATTEMPTS_KEY } from '@/lesson/progress/local';
import type { Lesson } from '@/lesson/schema';
import { DAY_MS } from '@/mastery/params';
import { localDayClock, MASTERY_KEY } from '@/mastery/store';
import type { Checkpoint } from '@/mastery/types';
import { seedScenario } from '@/mix/dev-seed';

export const HOME_SCENARIOS = ['new', 'due', 'caught-up', 'streak', 'mastered'] as const;
type HomeScenario = (typeof HOME_SCENARIOS)[number];

/** Ten correct answers on each of the given local days (a practice day is ten runs), noon, on one skill. */
function practiceAttempts(lesson: Lesson, skill: string, daysAgo: readonly number[], now: number): AttemptEvent[] {
  const out: AttemptEvent[] = [];
  for (const back of daysAgo) {
    const noon = new Date(now);
    noon.setDate(noon.getDate() - back);
    noon.setHours(12, 0, 0, 0);
    for (let i = 0; i < 10; i++) {
      out.push({
        lessonId: lesson.id,
        step: 'practice',
        questionId: `dev-practice-${back}-${i}`,
        skill,
        type: 'multiple-choice',
        correct: true,
        score: 1,
        msTaken: 4000,
        at: new Date(noon.getTime() + i * 20_000).toISOString(),
      });
    }
  }
  return out;
}

/**
 * On top of the caught-up learner: every skill of the first two reviewed lessons is mastered (both stay saved as
 * complete, so the app's own upgrade has to mark them), and the next skills stand at the other status words.
 */
function seedMastered(lessons: readonly Lesson[], now: number): void {
  const reviewed = lessons.filter((l) => l.status === 'reviewed');
  const cp = JSON.parse(localStorage.getItem(MASTERY_KEY) ?? '{}') as Checkpoint;
  const mastered = new Set(reviewed.slice(0, 2).flatMap((l) => l.skills));
  const rest = [...new Set(reviewed.slice(2, 8).flatMap((l) => l.skills))].filter((s) => !mastered.has(s));
  const set = (skill: string, halfLifeDays: number, accuracy: number, masteredAt: number | null, ago = 1) => {
    cp.skills[skill] = { skill, halfLifeDays, accuracy, lastAt: now - ago * DAY_MS, sessions: 4, lapses: 0, masteredAt, source: 'practice' };
  };
  mastered.forEach((s) => set(s, 32, 0.95, now - 2 * DAY_MS));
  rest.forEach((s, i) => {
    if (i % 3 === 0) set(s, 10, 0.9, null);
    else if (i % 3 === 1) set(s, 5, 0.85, null, 4);
    else set(s, 2, 0.5, null);
  });
  localStorage.setItem(MASTERY_KEY, JSON.stringify(cp));
}

function seed(scenario: HomeScenario, lessons: readonly Lesson[], now: number): void {
  if (scenario === 'new') {
    for (const key of Object.keys(localStorage)) if (key.startsWith('mtn:v1:') && key !== 'mtn:v1:settings') localStorage.removeItem(key);
    return;
  }
  seedScenario(scenario === 'due' ? 'due' : 'caught-up', lessons, now);
  if (scenario === 'mastered') {
    seedMastered(lessons, now);
    return;
  }
  const reviewed = lessons.filter((l) => l.status === 'reviewed');
  const lesson = reviewed[0]!;
  // A skill the made-up learner has not been tested on elsewhere, so these answers do not change what is due.
  const skill = lesson.skills[0] ?? 'pitch.high-low.hear';
  const days = scenario === 'due' ? [1, 2] : [1, 2, 4, 5, 6, 7];
  const extra = practiceAttempts(lesson, skill, days, now);
  const existing = JSON.parse(localStorage.getItem(ATTEMPTS_KEY) ?? '[]') as AttemptEvent[];
  localStorage.setItem(ATTEMPTS_KEY, JSON.stringify([...existing, ...extra]));
  if (scenario === 'streak') {
    const cp = JSON.parse(localStorage.getItem(MASTERY_KEY) ?? '{}');
    const lastWeek = localDayClock.weekIndex(now - 7 * DAY_MS);
    cp.totals = {
      ...cp.totals,
      xp: 1240,
      goalWeeksMet: 2,
      goalRunWeeks: 2,
      goalLastWeek: lastWeek,
      badges: ['first-steps', 'goal-met', 'mastered-1', 'steady-7'],
    };
    localStorage.setItem(MASTERY_KEY, JSON.stringify(cp));
  }
}

export function HomeHarness({ lessons }: { lessons: readonly Lesson[] }) {
  const params = useSearchParams();
  const raw = params.get('scenario');
  const scenario: HomeScenario = HOME_SCENARIOS.includes(raw as HomeScenario) ? (raw as HomeScenario) : 'due';
  const [done, setDone] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      seed(scenario, lessons, Date.now());
      setDone(true);
    });
    return () => {
      cancelled = true;
    };
  }, [scenario, lessons]);
  return (
    <PageContainer>
      <h1 className="text-2xl font-extrabold tracking-tight">Home harness</h1>
      <p className="text-sm text-fg-secondary">Scenarios: {HOME_SCENARIOS.join(', ')}</p>
      <p data-testid="home-seeded" role="status">
        {done ? `seeded ${scenario}` : 'seeding'}
      </p>
    </PageContainer>
  );
}
