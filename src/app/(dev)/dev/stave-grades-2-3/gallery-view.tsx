'use client';

import { Stave } from '@/components/stave';
import { useSettings } from '@/settings';
import { GALLERY } from './gallery';

export function StaveGrades23Gallery() {
  const { settings, loaded } = useSettings();
  if (!loaded) return <p role="status">Loading</p>;
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-8 px-4 py-6" data-testid="stave-grades-2-3">
      <h1 className="text-xl font-semibold">Stave: Grades 2 and 3</h1>
      {GALLERY.map((item) => (
        <section key={item.id} data-testid={`g23-${item.id}`} aria-labelledby={`g23-${item.id}-title`} className="flex flex-col gap-2">
          <h2 id={`g23-${item.id}-title`} className="text-base font-medium">
            {item.title}
          </h2>
          <div style={item.narrow ? { maxWidth: 330 } : undefined}>
            <Stave mode="read" passage={item.passage} terminology={settings.terminology} ariaLabel={item.title} />
          </div>
        </section>
      ))}
    </div>
  );
}
