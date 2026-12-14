'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { buttonClasses } from '@/components/site/button-link';
import { IconArrowLeft } from '@/components/site/icons';
import type { GlossaryEntry, Lesson } from '@/lesson/schema';
import { useMixProgress, type MixProgress } from '../mastery/hooks';
import type { MixMode, MixPlan } from '../mastery/types';
import { lessonHref, lessonTitle, nextLesson, type LessonMeta } from '../progress-view';
import { MixPlayer, type PlayLaunch } from './mix-player';
import { newSessionRecord, planMix, roundSeed } from './plan';
import { firstUnsettled } from './session';
import { TodayCard } from './today-card';
import { describeToday, type NextTarget } from './today-view';
import { parseSessionRecord, type SessionRecord } from './types';
import { useMixInputs, type MixInputs } from './use-mix-inputs';

export interface MixRunnerProps {
  /** Reviewed lessons cut down to their question pools (`loadMixPageData().lessons`). */
  lessons: readonly Lesson[];
  lessonMetas: readonly LessonMeta[];
  glossary: readonly GlossaryEntry[];
}

const MODES: readonly MixMode[] = ['daily', 'another-round', 'quick-warmup'];

function Loading() {
  return (
    <div className="flex flex-1 items-center justify-center text-fg-secondary" role="status">
      Loading your mix
    </div>
  );
}

/**
 * The `/mix` page. It waits until the model, settings and lesson progress are read, then the half-done mix for
 * today, then decides once: resume it, show how a finished one went, or plan a new one.
 */
export function MixRunner(props: MixRunnerProps) {
  const inputs = useMixInputs();
  if (!inputs.ready) return <Loading />;
  return <WithSaved {...props} inputs={inputs} />;
}

// `readMix` throws away a mix saved for a different day, so it is only asked once the real day is known.
function WithSaved(props: MixRunnerProps & { inputs: MixInputs }) {
  const mix = useMixProgress(props.inputs.learner.today);
  if (!mix.loaded) return <Loading />;
  return <Decide {...props} mix={mix} />;
}

type Start =
  | { kind: 'play'; launch: PlayLaunch; id: string }
  | { kind: 'none'; plan: MixPlan; mode: MixMode };

function modeFrom(raw: string | null): MixMode | null {
  return MODES.includes(raw as MixMode) ? (raw as MixMode) : null;
}

/** A saved mix and how it was going. A mix with no usable record (saved by something else) is read from its position. */
function readSaved(mix: MixProgress): { launch: PlayLaunch; finished: boolean } | null {
  const saved = mix.saved;
  if (!saved || saved.plan.items.length === 0) return null;
  const items = saved.plan.items.length;
  const record: SessionRecord =
    parseSessionRecord((saved.plan as { session?: unknown }).session, items) ?? {
      startedAt: 0,
      finishedAt: null,
      outcomes: saved.plan.items.map((_, i) => (i < saved.position ? 'first' : null)),
      xpBefore: 0,
      before: {},
    };
  return { launch: { plan: saved.plan, record, seed: saved.seed, day: saved.day }, finished: firstUnsettled(record.outcomes) >= items };
}

function Decide({ lessons, lessonMetas, glossary, inputs, mix }: MixRunnerProps & { inputs: MixInputs; mix: MixProgress }) {
  const router = useRouter();
  const requested = modeFrom(useSearchParams().get('mode'));
  const { learner, settings, completedLessonIds } = inputs;
  const terminology = settings.terminology;
  const day = learner.today;

  const build = useCallback(
    (mode: MixMode): Start => {
      const seed = mode === 'daily' ? 0 : roundSeed(Date.now());
      const plan = planMix({
        learner: { model: learner.model, attempts: learner.attempts, opts: learner.opts, now: learner.now },
        lessons,
        completedLessonIds,
        terminology,
        mode,
        seed,
      });
      if (plan.status !== 'ready' || plan.items.length === 0) return { kind: 'none', plan, mode };
      const record = newSessionRecord(plan, learner.model.skills, learner.model.totals.xp, Date.now());
      return { kind: 'play', launch: { plan, record, seed, day }, id: `${mode}-${seed}-${Date.now()}` };
    },
    [learner.model, learner.attempts, learner.opts, learner.now, lessons, completedLessonIds, terminology, day],
  );

  // Decided once, when the page opens. Resume what is half done; a finished mix shows how it went unless a
  // round was asked for; otherwise plan the day's.
  const [start, setStart] = useState<Start>(() => {
    const saved = readSaved(mix);
    if (saved && (!saved.finished || requested === null)) return { kind: 'play', launch: saved.launch, id: `saved-${saved.launch.seed}-${saved.launch.record.startedAt}` };
    return build(requested ?? 'daily');
  });

  // A round started from a link: take the mode out of the address, so a reload resumes this mix instead of planning another.
  const fromLink = useState(requested !== null)[0];
  const another = useCallback(
    (mode: MixMode) => {
      setStart(build(mode));
    },
    [build],
  );
  const leave = useCallback(() => router.push('/'), [router]);
  const cleanUrl = useCallback(() => {
    if (fromLink) router.replace('/mix');
  }, [fromLink, router]);

  if (start.kind === 'play') {
    return (
      <Playing
        key={start.id}
        launch={start.launch}
        inputs={inputs}
        mix={mix}
        lessons={lessons}
        lessonMetas={lessonMetas}
        glossary={glossary}
        onAnother={another}
        onExit={leave}
        onStarted={cleanUrl}
      />
    );
  }
  return <NoMix plan={start.plan} inputs={inputs} lessons={lessons} lessonMetas={lessonMetas} />;
}

/** One mix being played. The address is tidied once it is on screen. */
function Playing({ onStarted, ...props }: React.ComponentProps<typeof MixPlayer> & { onStarted: () => void }) {
  useEffect(() => {
    onStarted();
    // Once per mounted mix.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <MixPlayer {...props} />;
}

/** Nothing to play: the same card the home page shows, with a way back. */
function NoMix({ plan, inputs, lessons, lessonMetas }: { plan: MixPlan; inputs: MixInputs; lessons: readonly Lesson[]; lessonMetas: readonly LessonMeta[] }) {
  const { learner, settings, stored, completedLessonIds } = inputs;
  const terminology = settings.terminology;
  const next = useMemo<NextTarget | null>(() => {
    const n = nextLesson(lessonMetas, stored.progress);
    return n ? { title: lessonTitle(n.lesson, terminology), href: lessonHref(n.lesson) } : null;
  }, [lessonMetas, stored.progress, terminology]);
  const warmupAvailable = useMemo(
    () =>
      plan.status === 'all-caught-up' &&
      planMix({
        learner: { model: learner.model, attempts: learner.attempts, opts: learner.opts, now: learner.now },
        lessons,
        completedLessonIds,
        terminology,
        mode: 'quick-warmup',
      }).items.length > 0,
    [plan.status, learner.model, learner.attempts, learner.opts, learner.now, lessons, completedLessonIds, terminology],
  );
  const card = describeToday({ plan, saved: null, warmupAvailable, next });
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-6" data-testid="mix-none">
      <div>
        <Link href="/" className={buttonClasses('ghost', 'md', '-ml-3')}>
          <IconArrowLeft width={20} height={20} />
          Back to home
        </Link>
      </div>
      <h1 className="text-2xl font-extrabold tracking-tight">Daily mix</h1>
      <TodayCard {...card} />
    </div>
  );
}
