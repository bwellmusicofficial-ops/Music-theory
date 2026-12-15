/**
 * Test harness only (imported by the /dev/mix page, which exists only when NEXT_PUBLIC_ENABLE_DEV_ROUTES=1):
 * puts a made-up learner on the device so the mix and the home card can be seen in every state in a browser.
 * Everything is derived from the real lessons passed in, so the questions are real ones. Times are relative to `now`.
 */

import type { AttemptEvent, LessonProgress } from '../lesson/contracts';
import { ATTEMPTS_KEY, PROGRESS_KEY } from '../lesson/progress/local';
import type { Lesson } from '../lesson/schema';
import { SKILLS } from '../lesson/skills';
import { emptyCheckpoint } from '../mastery/checkpoint';
import { DAY_MS } from '../mastery/params';
import { createMasteryStore, localDayClock, MASTERY_KEY, MIX_KEY } from '../mastery/store';
import type { Checkpoint, SkillState } from '../mastery/types';
import { planMixLoading } from './modules';
import { newSessionRecord } from './plan';
import type { PlanWithSession } from './types';
import { SETTINGS_KEY } from '../settings/storage';

export const SCENARIOS = ['due', 'caught-up', 'new-learner', 'nothing-available', 'in-progress', 'done'] as const;
export type Scenario = (typeof SCENARIOS)[number];

export function isScenario(v: string | null): v is Scenario {
  return SCENARIOS.includes(v as Scenario);
}

/** How many of the first reviewed lessons the made-up learner has completed. */
export const COMPLETED_LESSONS = 8;

function skillsOf(lesson: Lesson): string[] {
  const out = new Set<string>();
  for (const q of [...lesson.steps.practice.questions, ...lesson.steps.challenge.questions]) out.add(q.skill);
  return [...out];
}

function skillState(skill: string, over: Partial<SkillState>): SkillState {
  return { skill, halfLifeDays: 2, accuracy: 0.9, lastAt: 0, sessions: 2, lapses: 0, masteredAt: null, source: 'practice', ...over };
}

/** Removes every key the app keeps about a learner (settings stay), then writes the scenario's. */
export function seedScenario(scenario: Scenario, lessons: readonly Lesson[], now: number, storage: Storage = localStorage): void {
  for (const key of Object.keys(storage)) if (key.startsWith('mtn:v1:') && key !== SETTINGS_KEY) storage.removeItem(key);

  const reviewed = lessons.filter((l) => l.status === 'reviewed');
  const completed = scenario === 'new-learner' ? reviewed.slice(0, 2) : scenario === 'nothing-available' ? [] : reviewed.slice(0, COMPLETED_LESSONS);

  const progress: Record<string, LessonProgress> = {};
  for (const l of completed) {
    progress[l.id] = { lessonId: l.id, state: 'complete', step: 'recap', questionIndex: 0, bestScore: 1, updatedAt: new Date(now - 7 * DAY_MS).toISOString() };
  }
  storage.setItem(PROGRESS_KEY, JSON.stringify(progress));

  const cp: Checkpoint = { ...emptyCheckpoint(), settledThrough: now - 10 * DAY_MS };
  cp.totals = { ...cp.totals, xp: 250 };
  const states: SkillState[] = [];
  if (scenario === 'nothing-available') {
    // Skills no reviewed lesson teaches: due, but nothing to ask. A missed question (below) is ready as a fix-up.
    const taught = new Set(reviewed.flatMap(skillsOf));
    const spare: string[] = SKILLS.map((s) => s.id as string).filter((id) => !taught.has(id)).slice(0, 3);
    while (spare.length < 3) spare.push(`dev.spare.${spare.length}`);
    spare.forEach((s, i) => states.push(skillState(s, { lastAt: now - (5 + i) * DAY_MS })));
  } else {
    const skills = [...new Set(completed.flatMap(skillsOf))];
    skills.forEach((s, i) => {
      if (scenario === 'caught-up') states.push(skillState(s, { halfLifeDays: 8, lastAt: now - DAY_MS }));
      else if (scenario === 'new-learner') states.push(skillState(s, { lastAt: now - 5 * DAY_MS }));
      // Due since a few days ago; every third one shaky, so the mix has some "firm up" questions in it.
      else states.push(skillState(s, { lastAt: now - (4 + (i % 3)) * DAY_MS, accuracy: i % 5 === 2 ? 0.5 : 0.9 }));
    });
  }
  if (scenario === 'new-learner') states.length = Math.min(states.length, 2);
  for (const s of states) cp.skills[s.skill] = s;
  storage.setItem(MASTERY_KEY, JSON.stringify(cp));

  // One question missed yesterday, so a fix-up can appear (never the same day).
  const attempts: AttemptEvent[] = [];
  const missedFrom = scenario === 'nothing-available' ? reviewed[0] : completed[0];
  const q = missedFrom?.steps.practice.questions[0];
  if (missedFrom && q && scenario !== 'caught-up' && scenario !== 'new-learner') {
    const yesterdayNoon = new Date(now);
    yesterdayNoon.setDate(yesterdayNoon.getDate() - 1);
    yesterdayNoon.setHours(12, 0, 0, 0);
    attempts.push({
      lessonId: missedFrom.id,
      step: 'practice',
      questionId: q.id,
      skill: q.skill,
      type: q.type,
      correct: false,
      score: 0,
      msTaken: 6000,
      at: yesterdayNoon.toISOString(),
      ...(q.source === 'generated' ? { seed: 4242 } : {}),
    });
  }
  storage.setItem(ATTEMPTS_KEY, JSON.stringify(attempts));
}

/**
 * For 'in-progress' and 'done': plans today's mix from the seeded learner and saves it part-way or all the way
 * through, the way the player would have.
 */
export async function seedMixProgress(scenario: Scenario, lessons: readonly Lesson[], now: number, storage: Storage = localStorage): Promise<void> {
  if (scenario !== 'in-progress' && scenario !== 'done') return;
  const store = createMasteryStore({ storage });
  const open = store.open(now);
  const completed = new Set<string>(Object.keys(JSON.parse(storage.getItem(PROGRESS_KEY) ?? '{}') as Record<string, unknown>));
  const plan = await planMixLoading({ learner: open, lessons, completedLessonIds: completed, terminology: 'uk' });
  if (plan.items.length === 0) return;
  const record = newSessionRecord(plan, open.model.skills, open.model.totals.xp, now - 60_000);
  const upTo = scenario === 'done' ? plan.items.length : Math.min(3, plan.items.length - 1);
  record.outcomes = plan.items.map((_, i) => (i < upTo ? 'first' : null));
  if (scenario === 'done') record.finishedAt = now - 1000;
  store.writeMix({ day: localDayClock.dayIndex(now), seed: 0, position: upTo, plan: { ...plan, session: record } as PlanWithSession });
}

export { MIX_KEY };
