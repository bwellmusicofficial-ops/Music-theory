// The notation renderer slot, kept apart from the component so the code that fills it (src/lesson/setup.tsx) does
// not download the whole question type with it (docs/architecture.md, Performance budget).
import type { ReactNode } from 'react';
import type { Passage } from '@/engine/types';

export type NotationRenderer = (passage: Passage, display?: { hideClef?: boolean; hideTime?: boolean }) => ReactNode;

let notationRenderer: NotationRenderer | null = null;

/**
 * Optional injection point for drawing a `passage` face on an option (the app wires the stave in).
 * Clips themselves are never drawn. Pass null to remove it.
 */
export function setByEarNotationRenderer(fn: NotationRenderer | null): void {
  notationRenderer = fn;
}

/** The renderer the app installed, or null. */
export function getByEarNotationRenderer(): NotationRenderer | null {
  return notationRenderer;
}
