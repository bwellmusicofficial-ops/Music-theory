'use client';

import { useMemo, useState } from 'react';
import { readPlacedPitches, Stave } from '@/components/stave';
import type { PlacedNote, StaveMark } from '@/components/stave';
import { Button } from '@/components/ui';
import { pitch } from '@/engine/pitch';
import type { QuestionProps } from '@/lesson/contracts';
import { useAnswerReporting } from '@/lesson/questions/use-answer-reporting';
import { blankResults } from './mark';
import { HIGHEST_POSITION, LOWEST_POSITION, type PlaceNotesAnswer, type PlaceNotesPayload } from './types';

type Values = (PlacedNote | null)[];

const SHOW_NO_TIME = { timeSignature: false } as const;
/** Keys that only move between blanks or sound a note: the ones still allowed once the answer is checked. */
const LOOK_ONLY_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Tab', ' ', 'Shift', 'Escape']);

/** A restored answer's notes, one value per blank, or null when the answer does not fit the payload. */
function restore(payload: PlaceNotesPayload, answer: PlaceNotesAnswer | undefined): Values | null {
  const notes = answer?.notes;
  if (!Array.isArray(notes) || notes.length !== payload.blanks.length) return null;
  const out: Values = [];
  for (const n of notes) {
    const p = n?.pitch;
    if (!p || typeof p.letter !== 'string' || !Number.isInteger(p.octave)) return null;
    if (n.sign !== null && n.sign !== -1 && n.sign !== 0 && n.sign !== 1) return null;
    let position: number;
    try {
      position = pitch.stavePosition(p, payload.passage.clef);
    } catch {
      return null;
    }
    if (!Number.isInteger(position) || position < LOWEST_POSITION || position > HIGHEST_POSITION) return null;
    out.push({ position, sign: n.sign });
  }
  return out;
}

/**
 * The stave in its place-notes mode (docs/question-payloads.md 2.14): given notes are fixed, each blank takes one
 * pitch. Check commits once every blank is written. After the result the written notes stay on the stave, marked
 * right or wrong, and cannot be changed.
 */
export function PlaceNotes({
  payload,
  terminology,
  locked,
  result,
  onAnswer,
  initialAnswer,
  onAnswerChange,
  hideCheck = false,
}: QuestionProps<PlaceNotesPayload, PlaceNotesAnswer>) {
  const { passage, blanks, source } = payload;
  const speech = payload.speech ?? 'names';
  const [values, setValues] = useState<Values>(() => restore(payload, initialAnswer) ?? blanks.map(() => null));
  const [active, setActive] = useState(0);
  const readOnly = locked || result !== null;

  const complete = values.every((v) => v !== null);
  const answer = useMemo<PlaceNotesAnswer | null>(() => {
    if (!complete) return null;
    const read = readPlacedPitches(passage, blanks, values);
    if (read.some((p) => p === null)) return null;
    return { notes: read.map((p, i) => ({ pitch: p!, sign: values[i]!.sign })) };
  }, [complete, passage, blanks, values]);

  useAnswerReporting<PlaceNotesAnswer>(answer, onAnswerChange);

  // Marks: one per event; an event with several blanks (a chord) is wrong when any of its blanks is wrong.
  const marks = useMemo<Record<string, StaveMark> | undefined>(() => {
    if (result === null || answer === null) return undefined;
    let right: boolean[];
    try {
      right = blankResults(payload, answer);
    } catch {
      return undefined;
    }
    const out: Record<string, StaveMark> = {};
    blanks.forEach((b, i) => {
      const key = `${b.bar}:${b.event}`;
      out[key] = right[i] && out[key] !== 'wrong' ? 'correct' : 'wrong';
    });
    return out;
  }, [result, answer, payload, blanks]);

  const written = values.filter((v) => v !== null).length;
  const palette = useMemo(() => (payload.accidentals === false ? undefined : { accidentals: true }), [payload.accidentals]);
  const edit = useMemo(() => ({ kind: 'place-notes' as const }), []);
  const placeNotes = useMemo(
    () => ({
      blanks: blanks.map(({ bar, event, head }) => (head === undefined ? { bar, event } : { bar, event, head })),
      values,
      active,
      onChange: (next: Values, nextActive: number) => {
        setActive(nextActive);
        if (!readOnly) setValues(next);
      },
    }),
    [blanks, values, active, readOnly],
  );

  return (
    <div className="flex flex-col gap-4">
      {source ? (
        <Stave
          mode="read"
          passage={source.passage}
          terminology={terminology}
          pitchSpeech={speech}
          show={source.hideTime ? SHOW_NO_TIME : undefined}
          sound={false}
          ariaLabel="The music to copy"
        />
      ) : null}
      {/*
        After the result the stave stays (so the marks show) but its notes can no longer change: edits are stopped
        before they reach it, and its note tools are hidden.
      */}
      <div
        data-testid="place-notes-work"
        data-checked={readOnly ? 'true' : undefined}
        className={readOnly ? '[&_[role=toolbar]]:hidden!' : undefined}
        onKeyDownCapture={(e) => {
          if (readOnly && !LOOK_ONLY_KEYS.has(e.key)) {
            e.stopPropagation();
            e.preventDefault();
          }
        }}
        onPointerDownCapture={(e) => {
          if (readOnly) e.stopPropagation();
        }}
      >
        <Stave
          mode="edit"
          passage={passage}
          edit={edit}
          palette={palette}
          placeNotes={placeNotes}
          marks={marks}
          show={payload.hideTime ? SHOW_NO_TIME : undefined}
          terminology={terminology}
          pitchSpeech={speech}
          ariaLabel={readOnly ? 'Your notes, marked' : 'Write the missing notes on the stave'}
        />
      </div>
      <p className="text-sm text-fg-secondary" data-testid="place-notes-count">
        {readOnly ? 'Your notes are marked on the stave.' : `${written} of ${blanks.length} ${blanks.length === 1 ? 'note' : 'notes'} written.`}
      </p>
      {hideCheck ? null : (
        <div>
          <Button size="lg" className="w-full sm:w-auto" disabled={readOnly || answer === null} onClick={() => answer && onAnswer(answer)}>
            Check
          </Button>
        </div>
      )}
    </div>
  );
}
