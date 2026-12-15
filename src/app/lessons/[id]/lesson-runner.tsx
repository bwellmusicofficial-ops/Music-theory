'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui';
import { LessonPlayer } from '@/lesson/player';
import { loadLessonModules, type LessonModules } from '@/lesson/player/load-modules';
import { createLocalProgressSink } from '@/lesson/progress';
import { passageExhibitRenderer } from '@/lesson/questions/notation/render';
import type { GlossaryEntry, Lesson } from '@/lesson/schema';
import '@/lesson/setup';
import { withAccountSync } from '@/sync';
import { useSettings } from '@/settings';

const exhibitRenderers = { passage: passageExhibitRenderer };

/**
 * The generators and question types this lesson uses load on demand (docs/architecture.md, Performance budget),
 * alongside the stored settings; the player starts once both are in.
 */
export function LessonRunner({ lesson, glossary }: { lesson: Lesson; glossary: GlossaryEntry[] }) {
  const router = useRouter();
  const { settings, loaded } = useSettings();
  const [progress] = useState(() => withAccountSync(createLocalProgressSink()));
  const [modules, setModules] = useState<{ lessonId: string; modules: LessonModules } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadLessonModules(lesson).then(
      (m) => {
        if (!cancelled) setModules({ lessonId: lesson.id, modules: m });
      },
      (e) => {
        if (typeof console !== 'undefined') console.warn('LessonRunner: loading the questions failed', e);
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [lesson, attempt]);

  if (failed) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center" role="alert">
        <p>The lesson could not load. Check your connection and try again.</p>
        <Button
          onClick={() => {
            setFailed(false);
            setAttempt((a) => a + 1);
          }}
        >
          Try again
        </Button>
      </div>
    );
  }
  if (!loaded || !modules || modules.lessonId !== lesson.id) {
    return (
      <div className="flex flex-1 items-center justify-center text-fg-secondary" role="status">
        Loading lesson
      </div>
    );
  }
  return (
    <LessonPlayer
      lesson={lesson}
      glossary={glossary}
      settings={settings}
      questionTypes={modules.modules.questionTypes}
      generators={modules.modules.generators}
      progress={progress}
      exhibitRenderers={exhibitRenderers}
      onExit={() => router.push('/')}
      onComplete={() => router.push('/')}
    />
  );
}
