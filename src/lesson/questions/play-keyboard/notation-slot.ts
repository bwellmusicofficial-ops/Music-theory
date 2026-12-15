// The notation renderer slot, kept apart from the component so the code that fills it (src/lesson/setup.tsx) does
// not download the whole question type with it (docs/architecture.md, Performance budget).
import type { ReactNode } from 'react';
import type { Passage } from '@/engine/types';

export type NotationRenderer = (passage: Passage) => ReactNode;

let notationRenderer: NotationRenderer | null = null;

/**
 * Optional injection point (the app wires the stave in; this folder does not import it).
 * Pass null to remove it. Without one, a placeholder label stands in for the notation.
 */
export function setPlayKeyboardNotationRenderer(fn: NotationRenderer | null): void {
  notationRenderer = fn;
}

/** The renderer the app installed, or null. */
export function getPlayKeyboardNotationRenderer(): NotationRenderer | null {
  return notationRenderer;
}
