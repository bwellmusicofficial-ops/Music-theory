import { describe, expect, it } from 'vitest';
import { generators } from '../lesson/generators';
import { loadContentLessons } from '../lesson/player/resolve-fixtures';
import { emptyCheckpoint } from '../mastery/checkpoint';
import { buildTracks, placementAnswer, placementStep, type PlacementInput, type PlacementOutcome } from '../mastery/placement';
import { fresh, OPTS, T0, utcClock } from '../mastery/test-util';
import { activeMs, engineStart, MAX_GAP_MS } from './clock';
import { placedCheckpoint, placedProgress } from './commit';
import { describeResult } from './result-view';
import { parseSaved, type SavedPlacement } from './storage';

const lessons = loadContentLessons();
const known = new Set(buildTracks(lessons).flatMap((t) => t.lessons.slice(0, 3).map((l) => l.id)));

function runAll(): PlacementOutcome {
  const input: PlacementInput = { lessons, generators, terminology: 'uk', seed: 7, startHint: 'some', startedAt: T0 };
  const answers: ReturnType<typeof placementAnswer>[] = [];
  let now = T0;
  for (let i = 0; i < 100; i++) {
    const step = placementStep(input, answers, now);
    if (step.status === 'done') return step.outcome;
    now += 10_000;
    answers.push(placementAnswer(step.question, { correct: known.has(step.question.lessonId), msTaken: 10_000, at: now }));
  }
  throw new Error('no end');
}

describe('active time', () => {
  it('caps each wait', () => {
    const answers = [{ at: new Date(T0 + 10_000).toISOString() }, { at: new Date(T0 + 10_000 + 8 * 3600_000).toISOString() }];
    expect(activeMs(T0, answers, T0 + 20 * 3600_000)).toBe(10_000 + MAX_GAP_MS + MAX_GAP_MS);
    expect(engineStart(T0, [], T0 + 5000)).toBe(T0);
  });
});

describe('saved test', () => {
  const saved: SavedPlacement = { version: 1, setup: { hint: 'some', seed: 3, startedAt: T0, terminology: 'uk', completed: ['a'] }, answers: [] };
  it('round trips and refuses bad shapes', () => {
    expect(parseSaved(JSON.stringify(saved))).toEqual(saved);
    expect(parseSaved(JSON.stringify({ ...saved, setup: { ...saved.setup, hint: 'new' } }))).toBeNull();
    expect(parseSaved('{oops')).toBeNull();
    expect(parseSaved(null)).toBeNull();
  });
});

describe('what a finished test writes', () => {
  const outcome = runAll();
  it('places lessons as complete with no score, keeping an earlier score', () => {
    expect(outcome.placedLessonIds.length).toBeGreaterThan(0);
    const rows = placedProgress(outcome.placedLessonIds, [], T0);
    expect(rows.every((r) => r.state === 'complete' && r.bestScore === null)).toBe(true);
    const id = outcome.placedLessonIds[0];
    const kept = placedProgress([id], [{ lessonId: id, state: 'in-progress', step: 'practice', questionIndex: 1, bestScore: 0.8, updatedAt: '' }], T0);
    expect(kept[0].bestScore).toBe(0.8);
    expect(placedProgress([id], [{ lessonId: id, state: 'mastered', step: 'recap', questionIndex: 0, bestScore: 1, updatedAt: '' }], T0)).toEqual([]);
  });
  it('merges seeds, sets placementAt and the settled point, never lowers practice', () => {
    const skill = outcome.skillSeeds[0].skill;
    const cp = { ...emptyCheckpoint(), skills: { [skill]: fresh({ skill, halfLifeDays: 30, accuracy: 1 }) } };
    const next = placedCheckpoint({ outcome, checkpoint: cp, attempts: outcome.answers, mocks: [], opts: OPTS, clock: utcClock });
    expect(next.skills[skill].halfLifeDays).toBe(30);
    expect(next.skills[skill].source).toBe('practice');
    expect(Object.keys(next.skills).length).toBeGreaterThanOrEqual(outcome.skillSeeds.length);
    expect(next.totals.placementAt).toBe(outcome.settledAt);
    expect(next.settledThrough).toBe(outcome.settledAt);
    expect(next.totals.xp).toBe(0);
    const again = placedCheckpoint({ outcome, checkpoint: next, attempts: outcome.answers, mocks: [], opts: OPTS, clock: utcClock });
    expect(again.skills).toEqual(next.skills);
  });
});

describe('result wording', () => {
  it('names where each strand starts', () => {
    const outcome = runAll();
    const v = describeResult(outcome, lessons, 'uk');
    expect(v.headline).toMatch(/^You're ready to start at /);
    expect(v.rows.length).toBe(outcome.tracks.length);
    expect(v.marked).toContain(`${outcome.placedLessonIds.length} lesson`);
    expect(v.why).toBeNull();
    const none = describeResult({ ...outcome, placedLessonIds: [], stoppedBy: 'learner' }, lessons, 'uk');
    expect(none.marked).toMatch(/start from the beginning/);
    expect(none.why).toMatch(/stopped early/);
  });
});

import { MASTERY_KEY } from '../mastery/store';
import { PROGRESS_STORAGE_KEYS } from '../sync/local-cache';
import { CHECKPOINT_KEY, PLACEMENT_CARD_KEY, PLACEMENT_KEY } from './keys';

describe('keys', () => {
  it('match the checkpoint key and are wiped with the other progress', () => {
    expect(CHECKPOINT_KEY).toBe(MASTERY_KEY);
    expect(PROGRESS_STORAGE_KEYS).toContain(PLACEMENT_KEY);
    expect(PROGRESS_STORAGE_KEYS).toContain(PLACEMENT_CARD_KEY);
  });
});
