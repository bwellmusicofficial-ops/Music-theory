'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { PlacementCard } from '@/placement/offer-card';
import { useSettings } from '@/settings';
import { TodayCardLive, type TodayMixSummary } from '@/mix/today-card-live';
import { buildCourse, hasAnyProgress, journeyPosition, nextLesson, recentlyOpened, type LessonMeta } from '@/progress-view';
import { useBests, useStoredProgress } from '@/progress-view/hooks';
import { GAMES } from '../games';
import { PageContainer } from '../page-container';
import { Skeleton } from '../skeleton';
import { ContinueCard } from './continue-card';
import { FinishedCard } from './finished-card';
import { LazyLandingDemo } from '../landing-demo/lazy';
import type { LandingDemoContent } from '../landing-demo/content';
import { HomeSkeleton } from './home-skeleton';
import { JourneyCard } from './journey-card';
import { NewBadgeCard } from './new-badge-card';
import { PracticeCards } from './practice-cards';
import { RecentLessons } from './recent-lessons';
import { StrandMeters } from './strand-meters';
import { useMotivation } from './use-motivation';
import { WeekCard } from './week-card';
import { Welcome } from './welcome';

/** How long the place held for Today's mix waits for the plan before it gives the space back. */
const MIX_WAIT_MS = 4000;

/**
 * The home page: a welcome for someone new, a dashboard for someone who has
 * started. Progress is read after mount; until then a skeleton shows, so there
 * is no flash of the wrong one and no hydration mismatch.
 */
export function HomeView({ lessons, demo }: { lessons: readonly LessonMeta[]; demo?: LandingDemoContent }) {
  const stored = useStoredProgress(undefined, lessons);
  const motivation = useMotivation(lessons, stored);
  // While the demo's finish card shows, the page's own "Start here" buttons would duplicate it, so they step aside.
  const [demoFinished, setDemoFinished] = useState(false);
  const [mix, setMix] = useState<TodayMixSummary | null>(null);
  const [mixWaited, setMixWaited] = useState(false);
  const bests = useBests(GAMES);
  const { settings } = useSettings();
  const course = useMemo(() => buildCourse(lessons), [lessons]);
  const startHref = useMemo(() => {
    const first = lessons.find((l) => l.grade === 'start') ?? lessons[0];
    return first ? `/lessons/${first.id}` : '/learn';
  }, [lessons]);
  const onSummary = useCallback((s: TodayMixSummary) => setMix(s), []);
  const returning = stored.status === 'ready' && hasAnyProgress(stored.progress, stored.attempts.length);
  useEffect(() => {
    if (!returning) return;
    const t = window.setTimeout(() => setMixWaited(true), MIX_WAIT_MS);
    return () => window.clearTimeout(t);
  }, [returning]);

  if (stored.status === 'loading') {
    return (
      <PageContainer>
        <HomeSkeleton />
      </PageContainer>
    );
  }

  const { progress } = stored;
  if (!returning) {
    return (
      <PageContainer className="gap-6">
        <Welcome
          startHref={startHref}
          hideActions={demoFinished}
          demo={demo ? <LazyLandingDemo content={demo} startHref={startHref} defaultOpen onFinishChange={setDemoFinished} /> : undefined}
        />
        <PlacementCard completed={0} />
        <PracticeCards bests={bests} />
      </PageContainer>
    );
  }

  const terminology = settings.terminology;
  const next = nextLesson(lessons, progress);
  // Reviews pile up: the mix goes above the next lesson, which says "After your mix" (nothing is locked). A mix that is
  // ready or half done also leads. When the learner is caught up, has finished, or has nothing to review, the lesson leads.
  const mixLeads = mix ? mix.backlog || mix.state === 'ready' || mix.state === 'in-progress' : true;
  const afterMix = Boolean(mix?.backlog && (mix.state === 'ready' || mix.state === 'in-progress'));
  // A learner with fewer than three skills started gets no mix card (the lesson leads), and the space is not held.
  const mixHidden = mix?.state === 'new-learner';
  const mixPlace = (
    <div key="mix" hidden={mixHidden} className="flex min-w-0 flex-col gap-6 empty:hidden" data-testid="mix-slot">
      {/* The lesson card beside it is the one offer of the next lesson. */}
      <TodayCardLive lessonMetas={lessons} onSummary={onSummary} hideNext />
      {mix === null && !mixWaited ? <Skeleton className="h-60 rounded-3xl" /> : null}
    </div>
  );
  const lessonPlace = (
    <div key="lesson" className="min-w-0">
      {next ? <ContinueCard next={next} terminology={terminology} afterMix={afterMix} /> : <FinishedCard />}
    </div>
  );

  return (
    // One column on a phone. From 1024px: the page widens to two columns, with the
    // heading and the practice cards spanning both.
    <PageContainer className="lg:grid lg:max-w-5xl lg:grid-cols-2 lg:items-start">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl lg:col-span-2">Welcome back</h1>
      <div className="flex min-w-0 flex-col gap-6">
        {mixLeads ? [mixPlace, lessonPlace] : [lessonPlace, mixPlace]}
        {motivation.ready ? <WeekCard week={motivation.week} showStreak={motivation.showStreak} /> : <Skeleton className="h-96 rounded-3xl" />}
        <JourneyCard course={course} journey={journeyPosition(lessons, progress)} progress={progress} />
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        {motivation.ready ? <StrandMeters meters={motivation.strands} /> : null}
        {motivation.ready ? <NewBadgeCard ids={motivation.announced} /> : null}
        <RecentLessons rows={recentlyOpened(lessons, progress, 3)} terminology={terminology} />
      </div>
      {demo ? (
        // A returning learner's way back in stays first; the demo is a slim card further down.
        <div className="lg:col-span-2">
          <LazyLandingDemo content={demo} startHref={startHref} defaultOpen={false} />
        </div>
      ) : null}
      <div className="lg:col-span-2 lg:[&>div]:gap-6">
        <PracticeCards bests={bests} />
      </div>
    </PageContainer>
  );
}
