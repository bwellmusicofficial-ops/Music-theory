// The notation renderer slot, kept apart from the component so the code that fills it (src/lesson/setup.tsx) does
// not download the whole question type with it (docs/architecture.md, Performance budget).
import type { ReactNode } from 'react';
import type { StaveMark } from '@/components/stave';
import type { Passage } from '@/engine/types';

/** Live feedback for the notation: marks keyed "bar:event" and the note due now. */
export interface TapRhythmNotationLive {
  marks?: Record<string, StaveMark>;
  cursor?: { bar: number; event: number } | null;
}

/** `live` is omitted when nothing is happening, so a renderer that takes only the passage still works. */
export type NotationRenderer = (passage: Passage, live?: TapRhythmNotationLive) => ReactNode;

let notationRenderer: NotationRenderer | null = null;

/**
 * Optional injection point (the app wires the stave in; this folder does not import it).
 * Pass null to remove it. Without one, the rhythm is described in words.
 */
export function setTapRhythmNotationRenderer(fn: NotationRenderer | null): void {
  notationRenderer = fn;
}

/** The renderer the app installed, or null. */
export function getTapRhythmNotationRenderer(): NotationRenderer | null {
  return notationRenderer;
}
