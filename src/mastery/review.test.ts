import { describe, expect, it } from 'vitest';
import { createRng } from '../engine/rng';
import { generators } from '../lesson/generators';
import { loadContentLessons } from '../lesson/player/resolve-fixtures';
import { findQuestion } from '../lesson/player/resolve';
import type { Lesson } from '../lesson/schema';
import { applyEvidence, strengthAt } from './model';
import { buildDailyMix, buildItemIndex } from './review';
import { MIX_BUDGET_SECONDS, MIX_FIXUPS_MAX, MIX_QUESTIONS_PER_SKILL, MIX_WARMUP_BUDGET_SECONDS } from './params';
import type { AttemptEvent, LearnerModel, MixInput, MixItem, SkillState } from './types';
import { emptyTotals } from './checkpoint';
import { attempt, DAY, fresh, MIN, OPTS, T0, utcClock } from './test-util';

const all = loadContentLessons();
const reviewed = all.filter((l) => l.status === 'reviewed');
/** Midday, ten days after T0. */
const NOW = T0 + 10 * DAY + 12 * 60 * MIN;

/** One reviewed lesson per distinct first-practice skill. */
function distinctLessons(count: number): { lesson: Lesson; skill: string }[] {
  const seen = new Set<string>();
  const out: { lesson: Lesson; skill: string }[] = [];
  for (const lesson of reviewed) {
    const skill = lesson.steps.practice.questions[0]!.skill;
    if (seen.has(skill)) continue;
    seen.add(skill);
    out.push({ lesson, skill });
    if (out.length === count) break;
  }
  return out;
}

function model(states: SkillState[]): LearnerModel {
  return { skills: Object.fromEntries(states.map((s) => [s.skill, s])), totals: emptyTotals(), settledThrough: 0 };
}

function input(over: Partial<MixInput> & { states: SkillState[] }): MixInput {
  const { states, ...rest } = over;
  return {
    now: NOW,
    seed: 1,
    clock: utcClock,
    opts: OPTS,
    model: model(states),
    attempts: [],
    lessons: all,
    completedLessonIds: new Set(reviewed.map((l) => l.id)),
    generators,
    terminology: 'uk',
    ...rest,
  };
}

/** Due: last practised 5 days ago with a 2-day half-life. */
const dueState = (skill: string, over: Partial<SkillState> = {}): SkillState =>
  fresh({ skill, halfLifeDays: 2, accuracy: 0.9, lastAt: NOW - 5 * DAY, ...over });
/** Not due and practised today. */
const todayState = (skill: string): SkillState => fresh({ skill, halfLifeDays: 8, accuracy: 0.9, lastAt: NOW - 2 * 60 * MIN });
/** Not due, practised long ago. */
const restingState = (skill: string, ago = 1): SkillState => fresh({ skill, halfLifeDays: 16, accuracy: 0.9, lastAt: NOW - ago * DAY });

function wrongOn(lesson: Lesson, atMs: number, seed = 777): AttemptEvent {
  const q = lesson.steps.practice.questions[0]!;
  return attempt({
    lessonId: lesson.id,
    questionId: q.id,
    skill: q.skill,
    type: q.type,
    correct: false,
    score: 0,
    atMs,
    ...(q.source === 'generated' ? { seed } : {}),
  });
}

const itemKey = (i: MixItem): string =>
  i.generated ? `${i.lessonId}/${i.questionId}/${i.question.seed}` : `${i.lessonId}/${i.questionId}`;

describe('buildDailyMix: worked examples', () => {
  it('three due skills and two recent mistakes: two fix-ups first-run, then one question per due skill', () => {
    const five = distinctLessons(5);
    const [d1, d2, d3, m1, m2] = five;
    const attempts = [wrongOn(m1!.lesson, NOW - DAY), wrongOn(m2!.lesson, NOW - DAY + 60 * MIN)];
    const plan = buildDailyMix(
      input({
        attempts,
        states: [
          dueState(d1!.skill, { lastAt: NOW - 6 * DAY }),
          dueState(d2!.skill, { lastAt: NOW - 5 * DAY }),
          dueState(d3!.skill, { lastAt: NOW - 4 * DAY }),
          todayState(m1!.skill),
          todayState(m2!.skill),
        ],
      }),
    );
    expect(plan.status).toBe('ready');
    expect(plan.items).toHaveLength(5);
    const kinds = plan.items.map((i) => i.kind).sort();
    expect(kinds).toEqual(['due', 'due', 'due', 'fixup', 'fixup']);
    expect(new Set(plan.items.filter((i) => i.kind === 'due').map((i) => i.skill))).toEqual(new Set([d1!.skill, d2!.skill, d3!.skill]));
    // The fix-ups are the exact questions that were missed, replayed from their seed.
    for (const [i, m] of [m1!, m2!].entries()) {
      const f = plan.items.find((x) => x.kind === 'fixup' && x.skill === m.skill)!;
      expect(f.questionId).toBe(m.lesson.steps.practice.questions[0]!.id);
      expect(f.fixup).toEqual({ missedAt: Date.parse(attempts[i]!.at), fresh: false });
      if (f.generated) expect(f.question.seed).toBe(777);
    }
    expect(plan.backlog).toBe(false);
    expect(plan.fixupsOpen).toBe(2);
    expect(plan.plannedSeconds).toBeLessThanOrEqual(MIX_BUDGET_SECONDS);
    // 100 s is under half the budget, but the mix is not topped up: nothing else is eligible (all practised today).
    for (let k = 1; k < plan.items.length; k++) expect(plan.items[k]!.skill).not.toBe(plan.items[k - 1]!.skill);
  });

  it('puts the most overdue due skills first when the budget is tight', () => {
    const skills = [...new Set(reviewed.flatMap((l) => l.skills))].slice(0, 30);
    expect(skills.length).toBe(30);
    // skills[i] was practised (3 + i) days ago, so the higher i is, the more overdue.
    const states = skills.map((s, i) => dueState(s, { lastAt: NOW - (3 + i) * DAY, halfLifeDays: 1 }));
    const plan = buildDailyMix(input({ states }));
    const planned = new Set(plan.items.map((i) => i.skill));
    expect(planned.has(skills[29]!)).toBe(true);
    expect(planned.has(skills[0]!)).toBe(false);
    expect(plan.backlog).toBe(true);
  });

  it('an empty learner, or one with under 3 started skills, gets the new-learner result', () => {
    expect(buildDailyMix(input({ states: [] }))).toMatchObject({ status: 'new-learner', items: [], plannedSeconds: 0, backlog: false });
    const [a, b] = distinctLessons(2);
    const two = buildDailyMix(input({ states: [dueState(a!.skill), dueState(b!.skill)] }));
    expect(two.status).toBe('new-learner');
    expect(two.items).toEqual([]);
  });

  it('with nothing due it says all caught up; the quick warm-up is a separate small mix of warm-up skills', () => {
    const states = distinctLessons(6).map((x, i) => restingState(x.skill, 1 + i));
    const plan = buildDailyMix(input({ states }));
    expect(plan).toMatchObject({ status: 'all-caught-up', items: [], backlog: false });
    const warm = buildDailyMix(input({ states, mode: 'quick-warmup' }));
    expect(warm.status).toBe('ready');
    expect(warm.plannedSeconds).toBeLessThanOrEqual(MIX_WARMUP_BUDGET_SECONDS);
    expect(warm.items.every((i) => i.kind === 'warmup')).toBe(true);
    // Soonest-to-be-due first: the skill practised longest ago is the earliest warm-up candidate.
    expect(warm.items.map((i) => i.skill)).toContain(states[5]!.skill);
    const round = buildDailyMix(input({ states, mode: 'another-round' }));
    expect(round.items.every((i) => i.kind === 'warmup')).toBe(true);
    expect(round.plannedSeconds).toBeLessThanOrEqual(MIX_BUDGET_SECONDS);
  });

  it('a long backlog is capped at the budget, flagged, and never has a repeated item', () => {
    const states = [...new Set(reviewed.flatMap((l) => l.skills))].map((s, i) => dueState(s, { lastAt: NOW - (3 + (i % 20)) * DAY }));
    expect(states.length).toBeGreaterThan(20);
    const plan = buildDailyMix(input({ states }));
    expect(plan.status).toBe('ready');
    expect(plan.backlog).toBe(true);
    expect(plan.plannedSeconds).toBeLessThanOrEqual(MIX_BUDGET_SECONDS);
    expect(plan.plannedSeconds).toBeGreaterThan(MIX_BUDGET_SECONDS - 30);
    expect(plan.items.length).toBeGreaterThanOrEqual(10);
    expect(plan.items.length).toBeLessThanOrEqual(15);
    expect(new Set(plan.items.map(itemKey)).size).toBe(plan.items.length);
  });

  it('asks two questions on a weak skill and on a skill whose success could master it', () => {
    const [a, b, c] = distinctLessons(3);
    const weak = dueState(a!.skill, { accuracy: 0.4, halfLifeDays: 1 });
    const confirming = dueState(b!.skill, { halfLifeDays: 10, lastAt: NOW - 6 * DAY, accuracy: 0.85 });
    expect(applyEvidence(confirming, { skill: b!.skill, at: NOW, quality: 1, runs: 2 }).masteredAt).not.toBeNull();
    const plain = dueState(c!.skill, { halfLifeDays: 2 });
    const plan = buildDailyMix(input({ states: [weak, confirming, plain] }));
    const count = (s: string) => plan.items.filter((i) => i.skill === s).length;
    expect(count(a!.skill)).toBe(MIX_QUESTIONS_PER_SKILL.double);
    expect(count(b!.skill)).toBe(MIX_QUESTIONS_PER_SKILL.double);
    expect(count(c!.skill)).toBe(MIX_QUESTIONS_PER_SKILL.normal);
  });

  it('adds weak skills that are not due, but not those practised today', () => {
    const [a, b, c, d] = distinctLessons(4);
    const plan = buildDailyMix(
      input({
        states: [
          restingState(a!.skill),
          { ...restingState(b!.skill), accuracy: 0.3 }, // weak, not practised today
          { ...todayState(c!.skill), accuracy: 0.3 }, // weak, but practised today
          restingState(d!.skill),
        ],
      }),
    );
    expect(plan.items.filter((i) => i.kind === 'weak').map((i) => i.skill)).toEqual([b!.skill, b!.skill]);
    expect(plan.items.some((i) => i.skill === c!.skill)).toBe(false);
  });

  it('tops up with warm-up skills only when the rest fills under half the budget', () => {
    const five = distinctLessons(8);
    const states = [dueState(five[0]!.skill), ...five.slice(1).map((x, i) => restingState(x.skill, 1 + i))];
    const plan = buildDailyMix(input({ states }));
    expect(plan.items.filter((i) => i.kind === 'due')).toHaveLength(1);
    expect(plan.items.filter((i) => i.kind === 'warmup').length).toBeGreaterThan(3);
    expect(plan.plannedSeconds).toBeLessThanOrEqual(MIX_BUDGET_SECONDS);
  });

  // The simulation's case (docs/mastery-sim-report.md): a single warm-up question took a skill past the mastery
  // half-life without the two-question sitting, and it then waited more than a week for another chance.
  it('gives a warm-up two questions when one success could master the skill', () => {
    const [a, b, c] = distinctLessons(3);
    const near = fresh({ skill: b!.skill, halfLifeDays: 14, accuracy: 0.9, lastAt: NOW - 2 * DAY });
    const single = applyEvidence(near, { skill: near.skill, at: NOW, quality: 1, runs: 1 });
    expect(single.halfLifeDays).toBeGreaterThanOrEqual(16);
    expect(single.masteredAt).toBeNull();
    const early = fresh({ skill: c!.skill, halfLifeDays: 4, accuracy: 0.9, lastAt: NOW - DAY });
    for (const mode of ['daily', 'another-round', 'quick-warmup'] as const) {
      // The third skill is due for the daily mix and practised today otherwise.
      const states = [mode === 'daily' ? dueState(a!.skill) : todayState(a!.skill), near, early];
      const plan = buildDailyMix(input({ states, mode }));
      const count = (s: string) => plan.items.filter((i) => i.skill === s && i.kind === 'warmup').length;
      expect(count(near.skill)).toBe(MIX_QUESTIONS_PER_SKILL.double);
      expect(count(early.skill)).toBe(MIX_QUESTIONS_PER_SKILL.normal);
    }
    expect(applyEvidence(near, { skill: near.skill, at: NOW, quality: 1, runs: 2 }).masteredAt).not.toBeNull();
  });

  it('leaves a confirming skill out of the warm-up rather than asking it once, when two do not fit', () => {
    const states = distinctLessons(14).map((x, i) => restingState(x.skill, 1 + i));
    const plan = buildDailyMix(input({ states, mode: 'quick-warmup' }));
    expect(plan.plannedSeconds).toBeLessThanOrEqual(MIX_WARMUP_BUDGET_SECONDS);
    expect(plan.plannedSeconds).toBe(plan.items.reduce((n, i) => n + i.seconds, 0));
    const counts = new Map<string, number>();
    for (const i of plan.items) counts.set(i.skill, (counts.get(i.skill) ?? 0) + 1);
    expect(counts.size).toBeGreaterThan(1);
    expect([...counts.values()].every((n) => n === MIX_QUESTIONS_PER_SKILL.double)).toBe(true);
  });

  it('does not pick a confirming warm-up skill that has only one question to ask', () => {
    const [a] = distinctLessons(1);
    const q = a!.lesson.steps.practice.questions[0]!;
    const one: Lesson = {
      ...a!.lesson,
      steps: {
        ...a!.lesson.steps,
        practice: { ...a!.lesson.steps.practice, questions: [{ ...q, source: 'authored' } as typeof q] },
        challenge: { ...a!.lesson.steps.challenge, questions: [] },
      },
    };
    const lessons = [one];
    const run = (state: SkillState) => buildDailyMix(input({ states: [state, fresh({ skill: 'x.one' }), fresh({ skill: 'x.two' })], lessons, mode: 'quick-warmup' }));
    // The same question as a warm-up that cannot master the skill is fine.
    expect(run(fresh({ skill: a!.skill, halfLifeDays: 4, lastAt: NOW - DAY })).items.length).toBeLessThanOrEqual(1);
    expect(run(restingState(a!.skill)).items).toEqual([]);
  });

  it('interleaves: opens and closes on a strong skill, never the same skill twice in a row', () => {
    const six = distinctLessons(6);
    const states = six.map((x, i) => dueState(x.skill, { lastAt: NOW - (3 + i) * DAY, accuracy: 0.7 + i * 0.05, halfLifeDays: 1 }));
    const plan = buildDailyMix(input({ states }));
    const strength = (skill: string) => strengthAt(states.find((s) => s.skill === skill)!, NOW);
    for (let k = 1; k < plan.items.length; k++) expect(plan.items[k]!.skill).not.toBe(plan.items[k - 1]!.skill);
    const best = Math.max(...plan.items.map((i) => strength(i.skill)));
    expect(strength(plan.items[0]!.skill)).toBe(best);
    const last = plan.items[plan.items.length - 1]!;
    const rest = plan.items.filter((i) => i.skill !== plan.items[0]!.skill);
    expect(strength(last.skill)).toBe(Math.max(...rest.map((i) => strength(i.skill))));
  });
});

describe('buildDailyMix: fix-ups', () => {
  const trio = () => distinctLessons(4);

  function base(extraAttempts: AttemptEvent[], completed?: Set<string>) {
    const [a, b, c, m] = trio();
    return {
      m: m!,
      inp: input({
        attempts: extraAttempts,
        completedLessonIds: completed ?? new Set(reviewed.map((l) => l.id)),
        states: [todayState(a!.skill), todayState(b!.skill), todayState(c!.skill), todayState(m!.skill)],
      }),
    };
  }

  it('a mistake from today is not offered; from yesterday it is', () => {
    const { m, inp } = base([]);
    const same = buildDailyMix({ ...inp, attempts: [wrongOn(m.lesson, NOW - 60 * MIN)] });
    expect(same.items.some((i) => i.kind === 'fixup')).toBe(false);
    const next = buildDailyMix({ ...inp, attempts: [wrongOn(m.lesson, NOW - DAY)] });
    expect(next.items.filter((i) => i.kind === 'fixup')).toHaveLength(1);
  });

  it('a fix-up missed again comes back as a fresh question on the skill (new seed or another question)', () => {
    const { m, inp } = base([]);
    const plan = buildDailyMix({ ...inp, attempts: [wrongOn(m.lesson, NOW - 2 * DAY), wrongOn(m.lesson, NOW - DAY)] });
    const f = plan.items.find((i) => i.kind === 'fixup')!;
    expect(f.fixup!.fresh).toBe(true);
    expect(f.skill).toBe(m.skill);
    if (f.generated && f.questionId === m.lesson.steps.practice.questions[0]!.id) expect(f.question.seed).not.toBe(777);
  });

  it('uses a fresh question when the missed question no longer exists, and skips mistakes from unmet lessons', () => {
    const { m, inp } = base([]);
    const ghost = { ...wrongOn(m.lesson, NOW - DAY), questionId: 'removed-question' };
    const gone = buildDailyMix({ ...inp, attempts: [ghost] });
    expect(gone.items.find((i) => i.kind === 'fixup')!.fixup!.fresh).toBe(true);
    const unmet = new Set(reviewed.map((l) => l.id));
    unmet.delete(m.lesson.id);
    const none = buildDailyMix({ ...inp, completedLessonIds: unmet, attempts: [wrongOn(m.lesson, NOW - DAY)] });
    expect(none.items.some((i) => i.kind === 'fixup')).toBe(false);
  });

  it('at most 2 fix-ups, oldest first', () => {
    const five = distinctLessons(7);
    const states = five.map((x) => todayState(x.skill));
    const attempts = [4, 5, 6].map((i, k) => wrongOn(five[i]!.lesson, NOW - (3 - k) * DAY));
    const plan = buildDailyMix(input({ states, attempts }));
    const fix = plan.items.filter((i) => i.kind === 'fixup');
    expect(fix).toHaveLength(MIX_FIXUPS_MAX);
    expect(fix.map((f) => f.skill).sort()).toEqual([five[4]!.skill, five[5]!.skill].sort());
    expect(plan.fixupsOpen).toBe(3);
  });
});

describe('buildDailyMix: which lessons feed it', () => {
  it('ignores draft lessons and lessons not completed', () => {
    const [a, b, c] = distinctLessons(3);
    const states = [a, b, c].map((x) => dueState(x!.skill));
    const completed = new Set([a!.lesson.id, b!.lesson.id]);
    const plan = buildDailyMix(input({ states, completedLessonIds: completed }));
    expect(plan.items.every((i) => completed.has(i.lessonId))).toBe(true);
    expect(plan.items.some((i) => i.skill === c!.skill && i.lessonId === c!.lesson.id)).toBe(false);
    const drafts = all.map((l) => ({ ...l, status: 'draft' as const }));
    const none = buildDailyMix(input({ states, lessons: drafts, completedLessonIds: new Set(drafts.map((l) => l.id)) }));
    expect(none.items).toEqual([]);
    // Skills with no usable question are not candidates, so there is nothing to review.
    expect(none.status).toBe('all-caught-up');
  });
});

describe('buildDailyMix: authored rotation and generated seeds', () => {
  it('replays the same plan for the same input, and a different seed gives different generated draws', () => {
    const states = distinctLessons(8).map((x) => dueState(x.skill));
    const a = buildDailyMix(input({ states }));
    expect(buildDailyMix(input({ states }))).toEqual(a);
    expect(JSON.parse(JSON.stringify(a))).toEqual(a);
    const b = buildDailyMix(input({ states, seed: 2 }));
    const seeds = (p: typeof a) => p.items.map((i) => i.question.seed);
    expect(seeds(b)).not.toEqual(seeds(a));
  });

  it('prefers an authored question not asked in the last 3 days, repeating the oldest when all were', () => {
    // A skill with only authored questions: find one.
    const index = buildItemIndex(reviewed);
    const skill = Object.keys(index).find((s) => index[s]!.length >= 2 && index[s]!.every((i) => !i.generated))!;
    expect(skill).toBeDefined();
    const items = index[skill]!;
    const mk = (it: (typeof items)[number], at: number) =>
      attempt({ lessonId: it.lessonId, questionId: it.questionId, skill, type: it.type, atMs: at, correct: true });
    const others = distinctLessons(4).filter((x) => x.skill !== skill).slice(0, 3);
    const states = [dueState(skill), ...others.map((o) => todayState(o.skill))];
    const run = (attempts: AttemptEvent[]) => buildDailyMix(input({ states, attempts })).items.find((i) => i.skill === skill)!;
    // All but the last were asked within 3 days at most... ask all but one recently.
    const allButLast = items.slice(0, -1).map((it) => mk(it, NOW - DAY));
    const pick = run(allButLast);
    expect(pick.questionId).toBe(items[items.length - 1]!.questionId);
    // Everything asked recently: the oldest is repeated.
    const oldest = items.map((it, k) => mk(it, NOW - DAY - k * 1000));
    const repeat = run(oldest);
    const lastItem = items[items.length - 1]!;
    expect(`${repeat.lessonId}/${repeat.questionId}`).toBe(`${lastItem.lessonId}/${lastItem.questionId}`);
  });
});

describe('buildDailyMix: seeded property tests', () => {
  const lessonById = new Map(all.map((l) => [l.id, l]));
  const skills = [...new Set(all.flatMap((l) => l.skills))].sort();

  it('never includes unreviewed or not-yet-completed lessons, never duplicates an item, stays in size', () => {
    const stats: Record<string, number> = { fixups: 0 };
    for (let seed = 1; seed <= 40; seed++) {
      const rng = createRng(seed);
      // Randomly draft some lessons, complete a random subset.
      const lessons = all.map((l) => (rng.next() < 0.2 ? { ...l, status: 'draft' as const } : l));
      const completed = new Set(lessons.filter(() => rng.next() < 0.6).map((l) => l.id));
      const picked = rng.shuffle(skills).slice(0, rng.int(0, 30));
      const now = NOW + rng.int(0, 30) * DAY;
      const states: SkillState[] = picked.map((s) => {
        let st: SkillState | undefined;
        let t = now - rng.int(0, 40) * DAY;
        for (let k = rng.int(1, 4); k > 0; k--) {
          st = applyEvidence(st, { skill: s, at: t, quality: rng.pick([0, 0.4, 0.7, 1]), runs: rng.int(1, 3) });
          t += rng.int(1, 8) * DAY;
        }
        return { ...st!, lastAt: Math.min(st!.lastAt, now - rng.int(0, 20) * 60 * MIN) };
      });
      const attempts: AttemptEvent[] = [];
      for (let k = rng.int(0, 25); k > 0; k--) {
        const l = rng.pick(all);
        const q = rng.pick([...l.steps.practice.questions, ...l.steps.challenge.questions]);
        attempts.push(
          attempt({
            lessonId: l.id,
            questionId: q.id,
            skill: q.skill,
            type: q.type,
            correct: rng.next() < 0.5,
            seed: q.source === 'generated' ? rng.int(1, 50) : undefined,
            atMs: now - rng.int(0, 10 * 24 * 60) * MIN,
          }),
        );
      }
      const mode = rng.pick(['daily', 'daily', 'another-round', 'quick-warmup'] as const);
      const inp: MixInput = {
        now,
        seed: rng.int(0, 1000),
        mode,
        clock: utcClock,
        opts: OPTS,
        model: model(states),
        attempts,
        lessons,
        completedLessonIds: completed,
        generators,
        terminology: rng.pick(['uk', 'us'] as const),
      };
      const plan = buildDailyMix(inp);
      stats[plan.status] = (stats[plan.status] ?? 0) + 1;
      if (plan.items.some((i) => i.kind === 'fixup')) stats.fixups += 1;
      const label = `seed ${seed} (${mode})`;

      expect(buildDailyMix(inp), label).toEqual(plan);
      const budget = mode === 'quick-warmup' ? MIX_WARMUP_BUDGET_SECONDS : MIX_BUDGET_SECONDS;
      expect(plan.plannedSeconds, label).toBeLessThanOrEqual(budget);
      expect(plan.items.reduce((n, i) => n + i.seconds, 0), label).toBe(plan.plannedSeconds);
      if (states.length < 3) expect(plan.items, label).toEqual([]);
      expect(new Set(plan.items.map(itemKey)).size, label).toBe(plan.items.length);
      expect(plan.items.filter((i) => i.kind === 'fixup').length, label).toBeLessThanOrEqual(MIX_FIXUPS_MAX);

      const perSkill = new Map<string, number>();
      for (const i of plan.items) {
        const lesson = lessonById.get(i.lessonId)!;
        expect(lesson, label).toBeDefined();
        expect(lessons.find((l) => l.id === i.lessonId)!.status, label).toBe('reviewed');
        expect(completed.has(i.lessonId), label).toBe(true);
        expect(i.question.error, label).toBeUndefined();
        expect(findQuestion(lesson, i.pool, i.questionId), label).toBeDefined();
        expect(i.step).toBe('practice');
        perSkill.set(i.skill, (perSkill.get(i.skill) ?? 0) + 1);
      }
      for (const n of perSkill.values()) expect(n, label).toBeLessThanOrEqual(MIX_QUESTIONS_PER_SKILL.max);

      // No skill twice in a row whenever the multiset allows it.
      const n = plan.items.length;
      if (n > 1 && Math.max(...perSkill.values()) <= Math.ceil(n / 2)) {
        for (let k = 1; k < n; k++) expect(plan.items[k]!.skill, label).not.toBe(plan.items[k - 1]!.skill);
      }
    }
    // The run must exercise real plans, not just empty ones.
    expect(stats.ready).toBeGreaterThanOrEqual(10);
  }, 120_000);
});
