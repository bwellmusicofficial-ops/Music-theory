'use client';

import { useState } from 'react';
import { Stave, readPlacedPitches, type PlacedNote } from '@/components/stave';
import { pitch } from '@/engine/pitch';
import { useSettings } from '@/settings';
import { PLACE_NOTES_EXAMPLES, startValues, type PlaceNotesExample } from './place-notes-fixtures';

function Example({ ex, terminology }: { ex: PlaceNotesExample; terminology: 'uk' | 'us' }) {
  const [values, setValues] = useState<(PlacedNote | null)[]>(() => startValues(ex));
  const [active, setActive] = useState(0);
  const read = readPlacedPitches(ex.passage, ex.blanks, values);
  const text = read.map((p) => (p ? pitch.formatPitch(p) : '-')).join(' ');
  return (
    <section data-testid={`pn-${ex.id}`} aria-labelledby={`pn-${ex.id}-title`} className="flex flex-col gap-2">
      <h2 id={`pn-${ex.id}-title`} className="text-base font-medium">
        {ex.title}
      </h2>
      {ex.source ? <Stave mode="read" passage={ex.source} terminology={terminology} ariaLabel="The melody to copy" pitchSpeech={ex.speech} /> : null}
      <Stave
        mode="edit"
        passage={ex.passage}
        ariaLabel={ex.title}
        terminology={terminology}
        pitchSpeech={ex.speech}
        palette={ex.accidentals === false ? undefined : { accidentals: true }}
        edit={{ kind: 'place-notes' }}
        marks={ex.marks}
        placeNotes={{
          blanks: ex.blanks,
          values,
          active,
          onChange: (v, a) => {
            setValues(v);
            setActive(a);
          },
        }}
      />
      <p className="text-sm" data-testid={`pn-${ex.id}-read`}>
        Written: {text}
      </p>
    </section>
  );
}

export function PlaceNotesHarness() {
  const { settings, loaded } = useSettings();
  if (!loaded) return <p role="status">Loading</p>;
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-8 px-4 py-6" data-testid="place-notes-harness">
      <h1 className="text-xl font-semibold">Place notes</h1>
      {PLACE_NOTES_EXAMPLES.map((ex) => (
        <Example key={ex.id} ex={ex} terminology={settings.terminology} />
      ))}
    </div>
  );
}
