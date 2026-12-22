/**
 * Plays one imaginary learner day by day through the app's own code: `settleOnOpen`, `modelNow`,
 * `buildDailyMix`, the mix session reducer, lesson question resolution and the 2000-answer device cap.
 * Only the learner is invented. Deterministic: all randomness comes from the seed, and time is computed
 * from the day number.
 */

import { createRng } from '../../engine/rng';
import type { AttemptEvent } from '../../lesson/contracts';
import { generators } from '../../lesson/generators';
import { deriveSeed, drawChallengeQuestions, resolveItem, type ItemPool, type ResolvedQuestion } from '../../lesson/player/resolve';
import type { Lesson, Question } from '../../lesson/schema';
import { MAX_ATTEMPTS } from '../../lesson/progress/local';
import { createSession, isFinished, reduceSession } from '../../mix/session';
import { emptyCheckpoint } from '../checkpoint';
import { recallAt, runsOf, strengthAt } from '../model';
import { practiceDays } from '../motivation';
import { DAY_MS, SLOW_MS_BY_TYPE } from '../params';
import { buildDailyMix } from '../review';
import { modelNow, settleOnOpen, trimAttempts } from '../store';
import type { Checkpoint, DayClock, LearnerModel, MixPlan } from '../types';
import { drawDifficulty, guessRate, learn, practise, trueRecall, type Curve, type Trace } from './forgetting';
import type { Profile } from './profiles';

/** A Monday, 00:00 UTC. */
export const SIM_START = Date.UTC(2027, 0, 4);
export const SIM_CLOCK: DayClock = {
  dayIndex: (ms) => Math.floor(ms / DAY_MS),
  weekIndex: (ms) => Math.floor((Math.floor(ms / DAY_MS) + 3) / 7),
};
const OPTS = { untimed: false } as const;

export interface SkillOutcome {
  introducedDay: number;
  masteredDay: number | null;
  /** Model sessions (the lesson counts as one) up to the day it was first seen mastered. */
  sessionsToMaster: number | null;
  /** True recall 30 days after the mastery day with no practice in between, from the memory as it then was. */
  recall30: number | null;
}

export interface MixRecord {
  day: number;
  status: MixPlan['status'];
  questions: number;
  plannedSeconds: number;
  budgetSeconds: number;
  answered: number;
  dropped: number;
  quit: boolean;
  backlog: boolean;
  fixups: number;
  due: number;
  dueFirstRight: number;
  dueAsked: number;
  lessonsDone: number;
  /** Questions answered that day in the mix and lesson together (a second try is the same run). */
  runs: number;
}

/** One skill on one morning: what the model thinks against what is true. */
export interface Sample {
  day: number;
  strength: number;
  predicted: number;
  truth: number;
  mastered: boolean;
}

export interface SimResult {
  seed: number;
  days: number;
  activeDays: number;
  mixes: MixRecord[];
  samples: Sample[];
  /** For each first try of a due review: the model's predicted recall and whether it was right. */
  calibration: { predicted: number; right: boolean }[];
  skills: Record<string, SkillOutcome>;
  lessonsCompleted: number;
  lessonsAvailable: number;
  attempts: number;
  practiceDays: number;
  /** Active days on which a mix was played to the end but the day had too few runs to count. */
  finishedMixNotCounted: number;
  finishedMixDays: number;
  goalWeeksMet: number;
  weeks: number;
  bestStreak: number;
  xp: number;
}

export interface SimOptions {
  days: number;
  curve: Curve;
  lessons: readonly Lesson[];
  seed: number;
}

export function simulate(who: Profile, o: SimOptions): SimResult {
  const rng = createRng(o.seed);
  const traces = new Map<string, Trace>();
  const difficulty = new Map<string, number>();
  const completed = new Set<string>();
  const skills: Record<string, SkillOutcome> = {};
  let cp: Checkpoint = emptyCheckpoint();
  let attempts: AttemptEvent[] = [];
  let counter = 0;
  let total = 0;
  const mixes: MixRecord[] = [];
  const samples: Sample[] = [];
  const calibration: SimResult['calibration'] = [];
  let activeDays = 0;
  let finishedMixNotCounted = 0;
  let finishedMixDays = 0;
  const practised = new Set<number>();

  const difficultyOf = (skill: string): number => {
    let d = difficulty.get(skill);
    if (d === undefined) difficulty.set(skill, (d = drawDifficulty(rng)));
    return d;
  };

  const record = (a: AttemptEvent): void => {
    attempts.push(a);
    total += 1;
  };

  /** Right or wrong on a first try, and whether the learner truly recalled it. */
  const firstTry = (q: ResolvedQuestion, now: number, teaching: boolean): { right: boolean; recalled: boolean } => {
    const trace = traces.get(q.skill);
    const p = teaching || !trace ? who.ability.inLesson : trueRecall(trace, now, o.curve);
    const recalled = rng.next() < p;
    const right = recalled ? rng.next() >= who.ability.slip : rng.next() < Math.min(0.9, guessRate(q.type) + who.ability.guessBonus);
    return { right, recalled };
  };

  const secondTry = (recalled: boolean): boolean => rng.next() < (recalled ? 0.92 : who.ability.inLesson * 0.6);

  const msFor = (q: ResolvedQuestion): number => {
    const slow = SLOW_MS_BY_TYPE[q.type];
    if (slow !== undefined && rng.next() < who.ability.slowShare) return slow + rng.int(500, 5000);
    return rng.int(2000, 7000);
  };

  const touch = (skill: string, recalled: boolean, now: number, day: number): void => {
    const t = traces.get(skill);
    if (t) practise(t, who.ability, recalled, now, day, o.curve);
    else traces.set(skill, learn(who.ability, difficultyOf(skill), now, day));
    skills[skill] ??= { introducedDay: day, masteredDay: null, sessionsToMaster: null, recall30: null };
  };

  const noteMastery = (model: LearnerModel): void => {
    for (const s of Object.values(model.skills)) {
      const out = skills[s.skill];
      const trace = traces.get(s.skill);
      if (!out || !trace || out.masteredDay !== null || s.masteredAt === null) continue;
      out.masteredDay = Math.floor((s.masteredAt - SIM_START) / DAY_MS);
      out.sessionsToMaster = s.sessions;
      out.recall30 = trueRecall(trace, s.masteredAt + 30 * DAY_MS, o.curve);
    }
  };

  /** Practice (hint and second try) then the challenge; returns when the last answer was given. */
  const lesson = (l: Lesson, start: number, day: number): number => {
    let now = start;
    const teaching = new Set(l.skills.filter((s) => !traces.has(s)));
    const ask = (pool: ItemPool, q: Question): boolean => {
      const item = resolveItem(l, pool, q.id, deriveSeed(`${l.id}:${o.seed}`, q.id, counter++), generators, 'uk');
      if (!item || item.error) return false;
      const msTaken = msFor(item);
      now += msTaken + 6000;
      const isNew = teaching.has(item.skill);
      const first = firstTry(item, now, isNew);
      const event = (correct: boolean, at: number): AttemptEvent => ({
        lessonId: l.id,
        step: pool,
        questionId: q.id,
        skill: item.skill,
        type: item.type,
        correct,
        score: correct ? 1 : 0,
        msTaken,
        at: new Date(at).toISOString(),
        ...(item.seed !== undefined ? { seed: item.seed } : {}),
      });
      record(event(first.right, now));
      let right = first.right;
      if (!right && pool === 'practice' && item.hint) {
        now += 8000;
        right = secondTry(first.recalled);
        record(event(right, now));
      }
      if (!isNew) touch(item.skill, first.recalled, now, day);
      else skills[item.skill] ??= { introducedDay: day, masteredDay: null, sessionsToMaster: null, recall30: null };
      return first.right;
    };
    for (const q of l.steps.practice.questions) ask('practice', q);
    const round = drawChallengeQuestions(l.steps.challenge.questions, l.steps.challenge.count, l.id, counter);
    let right = 0;
    for (const q of round) if (ask('challenge', q)) right += 1;
    for (const skill of teaching) traces.set(skill, learn(who.ability, difficultyOf(skill), now, day));
    if (right / round.length + 1e-9 >= l.steps.challenge.passMark) completed.add(l.id);
    return now;
  };

  for (let day = 0; day < o.days; day++) {
    if (!who.active(day, rng)) continue;
    activeDays += 1;
    let now = SIM_START + day * DAY_MS + 16 * 3_600_000 + rng.int(0, 3 * 3_600_000);

    const heldAtStart = attempts.length;

    // Open the app.
    cp = settleOnOpen(cp, attempts, [], now, OPTS, SIM_CLOCK);
    const model = modelNow(cp, attempts, [], now, OPTS, SIM_CLOCK);
    noteMastery(model);
    for (const s of Object.values(model.skills)) {
      const trace = traces.get(s.skill);
      if (!trace) continue;
      samples.push({
        day,
        strength: strengthAt(s, now),
        predicted: recallAt(s, now),
        truth: trueRecall(trace, now, o.curve),
        mastered: s.masteredAt !== null,
      });
    }

    // The Daily Mix.
    const plan = buildDailyMix({
      now,
      seed: 0,
      clock: SIM_CLOCK,
      opts: OPTS,
      model,
      attempts,
      lessons: o.lessons,
      completedLessonIds: completed,
      generators,
      terminology: 'uk',
    });
    let session = createSession(plan.items, now);
    let asked = 0;
    let quit = false;
    let due = 0;
    let dueRight = 0;
    let firstRecall = false;
    let finished = false;
    while (!isFinished(session)) {
      const item = session.items[session.position]!;
      const { attempt } = session.run;
      const msTaken = msFor(item.question);
      now += msTaken;
      let right: boolean;
      if (attempt === 1) {
        const first = firstTry(item.question, now, false);
        right = first.right;
        firstRecall = first.recalled;
        if (item.kind === 'due') {
          due += 1;
          if (right) dueRight += 1;
          const s = model.skills[item.skill];
          if (s) calibration.push({ predicted: recallAt(s, now), right });
        }
      } else right = secondTry(firstRecall);
      session = reduceSession(session, { type: 'ANSWER', result: { correct: right, score: right ? 1 : 0 }, now });
      record(session.events[session.events.length - 1]!);
      const retrying = session.run.outcome === 'retry';
      if (!retrying) {
        asked += 1;
        touch(item.skill, firstRecall, now, day);
      }
      now += 6000;
      session = reduceSession(session, { type: 'CONTINUE', now });
      if (!retrying && !isFinished(session) && rng.next() < who.quitChance) {
        quit = true;
        break;
      }
    }
    if (plan.items.length > 0 && !quit) finished = true;

    // A new lesson, if the learner feels like it.
    let lessonsDone = 0;
    const next = o.lessons.find((l) => !completed.has(l.id));
    const wants = rng.next() < who.lessonChance;
    // Day one, and the days before there is a mix, are lesson days for everyone.
    if (next && (wants || plan.status === 'new-learner') && !(who.waitsForBacklog && plan.backlog)) {
      now = lesson(next, now + 60_000, day);
      lessonsDone = 1;
    }

    const todayRuns = runsOf(attempts.slice(heldAtStart));
    const counted = practiceDays(todayRuns, SIM_CLOCK).size > 0;
    if (counted) practised.add(SIM_CLOCK.dayIndex(now));
    if (finished) {
      finishedMixDays += 1;
      if (!counted) finishedMixNotCounted += 1;
    }

    mixes.push({
      day,
      status: plan.status,
      questions: plan.items.length,
      plannedSeconds: plan.plannedSeconds,
      budgetSeconds: plan.budgetSeconds,
      answered: asked,
      dropped: session.outcomes.filter((x) => x === 'dropped').length,
      quit,
      backlog: plan.backlog,
      fixups: plan.items.filter((i) => i.kind === 'fixup').length,
      due,
      dueFirstRight: dueRight,
      dueAsked: due,
      lessonsDone,
      runs: todayRuns.length,
    });

    if (attempts.length > MAX_ATTEMPTS) {
      const trimmed = trimAttempts({ attempts, cap: MAX_ATTEMPTS, checkpoint: cp, mocks: [], opts: OPTS, clock: SIM_CLOCK });
      attempts = trimmed.kept;
      cp = trimmed.checkpoint;
    }
  }

  const end = SIM_START + o.days * DAY_MS;
  const model = modelNow(cp, attempts, [], end, OPTS, SIM_CLOCK);
  noteMastery(model);
  const weeks = Math.floor(o.days / 7);
  return {
    seed: o.seed,
    days: o.days,
    activeDays,
    mixes,
    samples,
    calibration,
    skills,
    lessonsCompleted: completed.size,
    lessonsAvailable: o.lessons.length,
    attempts: total,
    practiceDays: practised.size,
    finishedMixNotCounted,
    finishedMixDays,
    goalWeeksMet: model.totals.goalWeeksMet,
    weeks,
    bestStreak: model.totals.bestStreakDays,
    xp: model.totals.xp,
  };
}
