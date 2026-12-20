/**
 * What is saved while a placement test is under way: the setup and the answers, nothing else. The engine replays the
 * answers (`placementStep`), so the next question, the progress and the outcome all follow from these two. Reads and
 * writes never throw, a corrupt or blocked store reads as "nothing saved", and the shape is checked by hand (no zod:
 * the home page and /learn read this file's neighbours, docs/architecture.md, Performance budget).
 */

import type { Terminology } from '../engine/types';
import type { AttemptEvent } from '../lesson/contracts';
import { CHECKPOINT_KEY, PLACEMENT_CARD_KEY, PLACEMENT_KEY } from './keys';

/** The two tests that run. ("I'm new" never starts one.) */
export type TestHint = 'some' | 'grade1';

export interface PlacementSetup {
  hint: TestHint;
  /** Mixes the question draw. A retake uses a new one. */
  seed: number;
  /** Epoch ms the test started. */
  startedAt: number;
  /** Terminology the questions were drawn with: a change in Settings half way must not change the test. */
  terminology: Terminology;
  /** Lessons complete when the test started (never probed, never changed). Kept so a replay is the same. */
  completed: string[];
}

export interface SavedPlacement {
  version: 1;
  setup: PlacementSetup;
  answers: AttemptEvent[];
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';

function validAnswer(v: unknown): v is AttemptEvent {
  return (
    isObj(v) &&
    isStr(v.lessonId) &&
    isStr(v.questionId) &&
    isStr(v.skill) &&
    typeof v.correct === 'boolean' &&
    isStr(v.at) &&
    Number.isFinite(Date.parse(v.at)) &&
    typeof v.msTaken === 'number'
  );
}

export function parseSaved(raw: string | null): SavedPlacement | null {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (!isObj(v) || v.version !== 1 || !isObj(v.setup) || !Array.isArray(v.answers)) return null;
    const s = v.setup;
    if (
      (s.hint !== 'some' && s.hint !== 'grade1') ||
      typeof s.seed !== 'number' ||
      !Number.isFinite(s.seed) ||
      typeof s.startedAt !== 'number' ||
      !Number.isFinite(s.startedAt) ||
      (s.terminology !== 'uk' && s.terminology !== 'us') ||
      !Array.isArray(s.completed) ||
      !s.completed.every(isStr) ||
      v.answers.length > 200 ||
      !v.answers.every(validAnswer)
    ) {
      return null;
    }
    return {
      version: 1,
      setup: { hint: s.hint, seed: s.seed, startedAt: s.startedAt, terminology: s.terminology, completed: [...(s.completed as string[])] },
      answers: v.answers as AttemptEvent[],
    };
  } catch {
    return null;
  }
}

function storageOrUndefined(s?: Storage): Storage | undefined {
  if (s) return s;
  try {
    return typeof globalThis.localStorage === 'undefined' ? undefined : globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function readSaved(s?: Storage): SavedPlacement | null {
  try {
    return parseSaved(storageOrUndefined(s)?.getItem(PLACEMENT_KEY) ?? null);
  } catch {
    return null;
  }
}

export function writeSaved(saved: SavedPlacement, s?: Storage): void {
  try {
    storageOrUndefined(s)?.setItem(PLACEMENT_KEY, JSON.stringify(saved));
  } catch {
    /* a full or blocked store: the test still runs, it just cannot be resumed */
  }
}

export function clearSaved(s?: Storage): void {
  try {
    storageOrUndefined(s)?.removeItem(PLACEMENT_KEY);
  } catch {
    /* ignore */
  }
}

// --- the offer cards --------------------------------------------------------------------

export function isOfferDismissed(s?: Storage): boolean {
  try {
    return storageOrUndefined(s)?.getItem(PLACEMENT_CARD_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissOffer(s?: Storage): void {
  try {
    storageOrUndefined(s)?.setItem(PLACEMENT_CARD_KEY, '1');
  } catch {
    /* ignore */
  }
}

/** True when the stored checkpoint says a placement test was taken. A light read: the checkpoint is not validated here. */
export function placementTaken(s?: Storage): boolean {
  try {
    const raw = storageOrUndefined(s)?.getItem(CHECKPOINT_KEY);
    if (!raw) return false;
    const cp: unknown = JSON.parse(raw);
    return isObj(cp) && isObj(cp.totals) && typeof cp.totals.placementAt === 'number';
  } catch {
    return false;
  }
}

/** A test is in progress on this device (answers or not). */
export function hasSaved(s?: Storage): boolean {
  return readSaved(s) !== null;
}
