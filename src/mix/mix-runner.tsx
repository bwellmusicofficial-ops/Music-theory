'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buttonClasses } from '@/components/site/button-link';
import { IconArrowLeft } from '@/components/site/icons';
import { Button } from '@/components/ui';
import type { QuestionTypeRegistry } from '@/lesson/contracts';
import type { GlossaryEntry, Lesson } from '@/lesson/schema';
import { useMixProgress, type MixProgress } from '../mastery/hooks';
import type { MixMode, MixPlan } from '../mastery/types';
import { lessonHref, lessonTitle, nextLesson, type LessonMeta } from '../progress-view';
import { MixPlayer, type PlayLaunch } from './mix-player';
import { loadPlanQuestionTypes, planMixLoading } from './modules';
import { newSessionRecord, roundSeed } from './plan';
import { useMixLessons, useMixPlan } from './use-mix-plan';
import { firstUnsettled } from './session';
import { TodayCard } from './today-card';
import { describeToday, type NextTarget } from './today-view';
import { parseSessionRecord, type SessionRecord } from './types';
import { useMixInputs, type MixInputs } from './use-mix-inputs';

export interface MixRunnerProps {
  /** Every lesson's card data (`loadMixPageData().metas`). The questions themselves are fetched for the lessons completed. */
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
 * The `/mix` page. It waits until the model, settings, lesson progress and the questions of the completed lessons
 * are read, then the half-done mix for today, then decides once: resume it, show how a finished one went, or plan
 * a new one. Generators and question types load on demand, only those the mix needs.
 */
export function MixRunner(props: MixRunnerProps) {
  const inputs = useMixInputs();
  const [retry, setRetry] = useState(0);
  const { lessons, failed } = useMixLessons(props.lessonMetas, inputs.completedLessonIds, inputs.ready, retry);
  // `readMix` discards a mix saved for another day, so it is only asked once the real day is known.
  const mix = useMixProgress(inputs.ready ? inputs.learner.today : null);
  if (failed) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center" role="alert">
        <p>The mix could not load. Check your connection and try again.</p>
        <Button onClick={() => setRetry((n) => n + 1)}>Try again</Button>
      </div>
    );
  }
  if (!inputs.ready || !mix.loaded || !lessons) return <Loading />;
  return <Decide {...props} lessons={lessons} inputs={inputs} mix={mix} />;
}

type Start =
  | { kind: 'play'; launch: PlayLaunch; questionTypes: QuestionTypeRegistry; id: string }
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

function Decide({ lessons, lessonMetas, glossary, inputs, mix }: MixRunnerProps & { lessons: Lesson[]; inputs: MixInputs; mix: MixProgress }) {
  const router = useRouter();
  const requested = modeFrom(useSearchParams().get('mode'));
  const { learner, settings, completedLessonIds } = inputs;
  const terminology = settings.terminology;
  const day = learner.today;

  const build = useCallback(
    async (mode: MixMode): Promise<Start> => {
      const seed = mode === 'daily' ? 0 : roundSeed(Date.now());
      const plan = await planMixLoading({
        learner: { model: learner.model, attempts: learner.attempts, opts: learner.opts, now: learner.now },
        lessons,
        completedLessonIds,
        terminology,
        mode,
        seed,
      });
      if (plan.status !== 'ready' || plan.items.length === 0) return { kind: 'none', plan, mode };
      const record = newSessionRecord(plan, learner.model.skills, learner.model.totals.xp, Date.now());
      const questionTypes = await loadPlanQuestionTypes(plan);
      return { kind: 'play', launch: { plan, record, seed, day }, questionTypes, id: `${mode}-${seed}-${Date.now()}` };
    },
    [learner.model, learner.attempts, learner.opts, learner.now, lessons, completedLessonIds, terminology, day],
  );

  // Decided once, when the page opens. Resume what is half done; a finished mix shows how it went unless a
  // round was asked for; otherwise plan the day's.
  const [start, setStart] = useState<Start | null>(null);
  const [failed, setFailed] = useState(false);
  const began = useRef(false);
  const fromLink = useRef(requested !== null);
  useEffect(() => {
    if (began.current) return;
    began.current = true;
    const saved = readSaved(mix);
    const decide = async (): Promise<Start> => {
      if (saved && (!saved.finished || requested === null)) {
        const questionTypes = await loadPlanQuestionTypes(saved.launch.plan);
        return { kind: 'play', launch: saved.launch, questionTypes, id: `saved-${saved.launch.seed}-${saved.launch.record.startedAt}` };
      }
      return build(requested ?? 'daily');
    };
    decide().then(setStart, (e) => {
      console.warn('MixRunner: starting the mix failed', e);
      setFailed(true);
    });
  }, [mix, requested, build]);

  const another = useCallback(
    (mode: MixMode) => {
      build(mode).then(setStart, (e) => {
        console.warn('MixRunner: starting a round failed', e);
        setFailed(true);
      });
    },
    [build],
  );
  const leave = useCallback(() => router.push('/'), [router]);
  // A round started from a link: take the mode out of the address, so a reload resumes this mix instead of planning another.
  const cleanUrl = useCallback(() => {
    if (fromLink.current) router.replace('/mix');
  }, [router]);

  if (failed) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center" role="alert">
        <p>The mix could not start. Check your connection and try again.</p>
        <Button onClick={() => window.location.reload()}>Try again</Button>
      </div>
    );
  }
  if (!start) return <Loading />;
  if (start.kind === 'play') {
    return (
      <Playing
        key={start.id}
        launch={start.launch}
        questionTypes={start.questionTypes}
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
  const warmup = useMixPlan({ learner, lessons, completedLessonIds, terminology, mode: 'quick-warmup', enabled: plan.status === 'all-caught-up' });
  const warmupAvailable = (warmup?.items.length ?? 0) > 0;
  if (plan.status === 'all-caught-up' && warmup === null) return <Loading />;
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
