'use client';

import { LessonContextProvider } from '@/lesson/player';
import type { GlossaryEntry } from '@/lesson/schema';
import '@/lesson/setup';
import { useSettings } from '@/settings';
import { Playing } from '../question-types-2-questions/questions-harness';
import { ITEMS } from './fixtures';

export function Harness({ glossary, only }: { glossary: GlossaryEntry[]; only?: string }) {
  const { settings, loaded } = useSettings();
  if (!loaded) return <p role="status">Loading</p>;
  return (
    <LessonContextProvider settings={settings} glossary={glossary}>
      <div className="mx-auto flex w-full max-w-xl flex-col gap-16 px-4 py-6" data-testid="qt2q-harness">
        {ITEMS.filter((item) => only === undefined || item.id === only).map((item) => (
          <Playing key={item.id} item={item} glossary={glossary} settings={settings} />
        ))}
      </div>
    </LessonContextProvider>
  );
}
