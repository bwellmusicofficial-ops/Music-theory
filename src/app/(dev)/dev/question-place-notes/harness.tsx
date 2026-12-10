'use client';

import { LessonContextProvider } from '@/lesson/player';
import type { GlossaryEntry } from '@/lesson/schema';
import '@/lesson/setup';
import { useSettings } from '@/settings';
import { Playing, type Item } from '../question-types-2-questions/questions-harness';
import { ITEMS } from './fixtures';

/** Each place-notes question played by the lesson player's own question stage (the same stage the lessons use). */
export function PlaceNotesQuestionsHarness({ glossary }: { glossary: GlossaryEntry[] }) {
  const { settings, loaded } = useSettings();
  if (!loaded) return <p role="status">Loading</p>;
  return (
    <LessonContextProvider settings={settings} glossary={glossary}>
      <div className="mx-auto flex w-full max-w-xl flex-col gap-16 px-4 py-6" data-testid="qt2q-harness">
        {ITEMS.map((item) => (
          <Playing key={item.id} item={item as Item} glossary={glossary} settings={settings} />
        ))}
      </div>
    </LessonContextProvider>
  );
}
