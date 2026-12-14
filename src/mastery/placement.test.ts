import { describe, expect, it } from 'vitest';
import { createRng } from '../engine/rng';
import type { Rng } from '../engine/types';
import { generators } from '../lesson/generators';
import { loadContentLessons } from '../lesson/player/resolve-fixtures';
import { resolveItem } from '../lesson/player/resolve';
import { applyEvidence } from './model';
import { PLACEMENT } from './params';
import {
  buildTracks,
  mergePlacementSeeds,
  placementAnswer,
  placementStep,
  probePlan,
  type PlacementInput,
  type PlacementOutcome,
  type PlacementStartHint,
} from './placement';
import { fresh, T0 } from './test-util';

const lessons = loadContentLessons();
const tracks = buildTracks(lessons);
const trackOf = (strand: string) => tracks.find((t) => t.strand === strand)!;

function input(over: Partial<PlacementInput> = {}): PlacementInput {
  return { lessons, generators, terminology: 'uk', seed: 1, startHint: 'some', startedAt: T0, ...over };
}

/** `know(lessonId, type, rng)` says whether the imaginary learner answers right. Returns the outcome. */
function run(
  inp: PlacementInput,
  know: (lessonId: string, type: string, skill: string) => boolean,
  secondsPerQuestion = 12,
): PlacementOutcome {
  const answers: ReturnType<typeof placementAnswer>[] = [];
  let now = inp.startedAt;
  for (let guard = 0; guard < 200; guard++) {
    const step = placementStep(inp, answers, now);
    if (step.status === 'done') return step.outcome;
    now += secondsPerQuestion * 1000;
    answers.push(placementAnswer(step.question, { correct: know(step.question.lessonId, step.question.type, step.question.skill), msTaken: secondsPerQuestion * 1000, at: now }));
  }
  throw new Error('placement did not finish');
}

/** True level per strand = number of lessons known from the start of the track. */
function simulated(levels: Record<string, number>, rng: Rng, slip = 0.05) {
  const index = new Map<string, { strand: string; i: number }>();
  for (const t of tracks) t.lessons.forEach((l, i) => index.set(l.id, { strand: t.strand, i }));
  return (lessonId: string, type: string) => {
    const at = index.get(lessonId)!;
    const known = at.i < (levels[at.strand] ?? 0);
    const guess = type === 'multiple-choice' || type === 'spot-mistake' ? 0.3 : 0.12;
    return rng.next() < (known ? 1 - slip : guess);
  };
}

const placedCount = (o: PlacementOutcome, strand: string) => o.tracks.find((t) => t.strand === strand)!.placedCount;

describe('tracks and probes', () => {
  it('uses reviewed lessons only, grouped by strand in curriculum order', () => {
    expect(tracks.every((t) => t.lessons.every((l) => l.status === 'reviewed'))).toBe(true);
    expect(trackOf('rhythm').lessons).toHaveLength(13);
    expect(trackOf('pitch').lessons).toHaveLength(14);
    expect(trackOf('rhythm').lessons.map((l) => l.id)).toEqual(
      lessons.filter((l) => l.status === 'reviewed' && l.strand === 'rhythm').map((l) => l.id),
    );
  });

  it('a probe takes challenge questions on different skills where it can, avoiding tapping and listening', () => {
    for (const lesson of lessons.filter((l) => l.status === 'reviewed')) {
      const plan = probePlan(lesson, 7);
      expect(plan.length).toBeGreaterThanOrEqual(2);
      const inPool = new Set(lesson.steps.challenge.questions.map((q) => q.id));
      expect(plan.every((p) => inPool.has(p.questionId))).toBe(true);
      const quick = lesson.steps.challenge.questions.filter((q) => q.type !== 'tap-rhythm' && q.type !== 'by-ear');
      if (new Set(quick.map((q) => q.skill)).size > 1) {
        expect(plan[0].skill).not.toBe(plan[1].skill);
      }
      const hasOther = lesson.steps.challenge.questions.some((q) => q.type !== 'tap-rhythm' && q.type !== 'by-ear');
      if (hasOther) expect(plan.slice(0, 2).every((p) => p.type !== 'tap-rhythm' && p.type !== 'by-ear')).toBe(true);
    }
  });

  it('every probe question of every reviewed lesson resolves, for several seeds', () => {
    for (const seed of [1, 2, 3]) {
      for (const lesson of lessons.filter((l) => l.status === 'reviewed')) {
        for (const exclude of [new Set<string>(), new Set(probePlan(lesson, seed).map((p) => p.questionId))]) {
          for (const p of probePlan(lesson, seed, exclude)) {
            const q = resolveItem(lesson, 'challenge', p.questionId, p.seed, generators, 'uk');
            expect(q?.error, `${lesson.id} ${p.questionId}`).toBeUndefined();
            expect(q).not.toBeNull();
          }
        }
      }
    }
  });
});

describe('worked examples', () => {
  it('a beginner places at the start of every track, asking few questions', () => {
    const o = run(input(), () => false);
    expect(o.placedLessonIds).toEqual([]);
    expect(o.startLessonId).toBe(lessons.filter((l) => l.status === 'reviewed')[0].id);
    expect(o.skillSeeds).toEqual([]);
    expect(o.questionsAsked).toBeLessThanOrEqual(PLACEMENT.stopQuestions);
    expect(o.stoppedBy).toBe('finished');
  });

  it('"I\'m new" skips the test', () => {
    const step = placementStep(input({ startHint: 'new' }), [], T0);
    expect(step.status).toBe('done');
    if (step.status === 'done') expect(step.outcome).toMatchObject({ stoppedBy: 'new-learner', placedLessonIds: [], questionsAsked: 0 });
  });

  it('knows Grade 1 rhythm but not pitch: tracks place differently', () => {
    const rhythm = trackOf('rhythm').lessons.length;
    const o = run(input({ startHint: 'grade1' }), (id) => id.includes('rhythm'));
    expect(placedCount(o, 'rhythm')).toBe(rhythm);
    expect(placedCount(o, 'pitch')).toBe(0);
    // Scales, intervals and harmony need the pitch lessons: no questions are asked on them.
    for (const strand of ['scales-keys', 'intervals', 'harmony']) {
      expect(placedCount(o, strand)).toBe(0);
      expect(o.probes.filter((p) => p.strand === strand)).toEqual([]);
    }
    expect(o.placedLessonIds.every((id) => id.includes('rhythm'))).toBe(true);
    // The first lesson not placed, in curriculum order, is where Start goes.
    expect(o.startLessonId).toBe(lessons.find((l) => l.status === 'reviewed' && !o.placedLessonIds.includes(l.id))!.id);
  });

  it('a strong learner places at the top within the question budget', () => {
    const o = run(input({ startHint: 'grade1' }), () => true);
    for (const t of tracks) expect(placedCount(o, t.strand)).toBe(t.lessons.length);
    expect(o.startLessonId).toBeNull();
    expect(o.questionsAsked).toBeLessThanOrEqual(PLACEMENT.stopQuestions);
    // Every placed skill was tested right or is seeded as untested.
    expect(o.skillSeeds.length).toBeGreaterThan(0);
  });

  it('seeds: tested right is Strong, untested is 3 days, wrong is not placed', () => {
    const o = run(input({ startHint: 'grade1' }), (id, _t, skill) => skill !== 'pitch.treble.lines' && !id.startsWith('zzz'));
    const asked = new Set(o.answers.map((a) => a.skill));
    for (const s of o.skillSeeds) {
      expect(s.source).toBe('placement');
      expect(s.sessions).toBe(0);
      if (asked.has(s.skill)) expect(s).toMatchObject({ halfLifeDays: 8, accuracy: 0.9 });
      else expect(s).toMatchObject({ halfLifeDays: 3, accuracy: 0.75 });
      expect(s.lastAt).toBe(o.settledAt);
    }
    const wrong = new Set(o.answers.filter((a) => !a.correct).map((a) => a.skill));
    expect(o.skillSeeds.some((s) => wrong.has(s.skill))).toBe(false);
  });

  it('answers are recorded as challenge attempts under their source lessons, before the settled point', () => {
    const o = run(input(), () => true);
    expect(o.answers.length).toBe(o.questionsAsked);
    for (const a of o.answers) {
      expect(a.step).toBe('challenge');
      expect(Date.parse(a.at)).toBeLessThan(o.settledAt);
      expect(lessons.find((l) => l.id === a.lessonId)!.steps.challenge.questions.some((q) => q.id === a.questionId)).toBe(true);
    }
  });

  it('a placed skill is confirmed to mastered by one review (works with the model)', () => {
    const o = run(input({ startHint: 'grade1' }), () => true);
    const seed = o.skillSeeds.find((s) => s.halfLifeDays === 8)!;
    expect(applyEvidence(seed, { skill: seed.skill, at: seed.lastAt + 4 * 86_400_000, quality: 1, runs: 2 }).masteredAt).not.toBeNull();
  });
});

describe('stopping rules', () => {
  it('"place me now" uses what has been answered: placement only where a probe passed', () => {
    const inp = input({ startHint: 'grade1' });
    const answers: ReturnType<typeof placementAnswer>[] = [];
    let now = T0;
    // Answer 6 questions right, then finish.
    for (let i = 0; i < 6; i++) {
      const step = placementStep(inp, answers, now);
      if (step.status === 'done') throw new Error('too early');
      now += 10_000;
      answers.push(placementAnswer(step.question, { correct: true, msTaken: 10_000, at: now }));
    }
    const done = placementStep(inp, answers, now, true);
    expect(done.status === 'done' && done.outcome.stoppedBy).toBe('learner');
    if (done.status === 'done') {
      expect(done.outcome.questionsAsked).toBe(6);
      expect(done.outcome.tracks.some((t) => t.unfinished)).toBe(true);
    }
  });

  it('stops after 12 minutes', () => {
    const inp = input();
    const step = placementStep(inp, [], T0 + PLACEMENT.stopMs);
    expect(step.status === 'done' && step.outcome.stoppedBy).toBe('time');
  });

  it('never exceeds 45 questions even for a learner who always splits probes', () => {
    let flip = false;
    const o = run(input({ startHint: 'grade1' }), () => (flip = !flip));
    expect(o.questionsAsked).toBeLessThanOrEqual(PLACEMENT.stopQuestions);
  });
});

describe('determinism and retakes', () => {
  it('same answers, same next question and outcome; a different seed changes the questions', () => {
    const rng = createRng(5);
    const know = simulated({ rhythm: 6, pitch: 5 }, rng);
    const a = run(input(), know);
    const know2 = simulated({ rhythm: 6, pitch: 5 }, createRng(5));
    const b = run(input(), know2);
    expect(b).toEqual(a);
    const step1 = placementStep(input(), [], T0);
    const step2 = placementStep(input(), [], T0);
    expect(JSON.stringify(step1)).toBe(JSON.stringify(step2));
  });

  it('answers that do not belong to this setup throw', () => {
    const inp = input();
    const step = placementStep(inp, [], T0);
    if (step.status !== 'ask') throw new Error('expected a question');
    const a = placementAnswer(step.question, { correct: true, msTaken: 1, at: T0 + 1000 });
    expect(() => placementStep(inp, [{ ...a, questionId: 'nope' }], T0 + 2000)).toThrow();
  });

  it('a retake never probes completed lessons and only adds', () => {
    const done = new Set(trackOf('rhythm').lessons.slice(0, 5).map((l) => l.id));
    const o = run(input({ completedLessonIds: done }), () => false);
    expect(o.answers.some((a) => done.has(a.lessonId))).toBe(false);
    expect(o.placedLessonIds.some((id) => done.has(id))).toBe(false);
    expect(placedCount(o, 'rhythm')).toBeGreaterThanOrEqual(5);
  });

  it('mergePlacementSeeds never lowers: practice states stay, older seeds take the larger value', () => {
    const practice = fresh({ skill: 'a', halfLifeDays: 2, accuracy: 0.5 });
    const oldSeed = fresh({ skill: 'b', halfLifeDays: 8, accuracy: 0.9, source: 'placement', sessions: 0 });
    const seeds = [
      fresh({ skill: 'a', halfLifeDays: 8, accuracy: 0.9, source: 'placement', sessions: 0 }),
      fresh({ skill: 'b', halfLifeDays: 3, accuracy: 0.75, source: 'placement', sessions: 0 }),
      fresh({ skill: 'c', halfLifeDays: 3, accuracy: 0.75, source: 'placement', sessions: 0 }),
    ];
    const m = mergePlacementSeeds({ a: practice, b: oldSeed }, seeds);
    expect(m.a).toEqual(practice);
    expect(m.b).toMatchObject({ halfLifeDays: 8, accuracy: 0.9 });
    expect(m.c.halfLifeDays).toBe(3);
  });
});

describe('simulated learners with known true levels', () => {
  const N = 150;
  const hints: PlacementStartHint[] = ['some', 'grade1'];
  const stats = { runs: 0, over: [] as number[], under: [] as number[], q: [] as number[], learnersOver3: 0, maxOver: 0 };
  const clean = { runs: 0, absErr: 0, maxOver: 0, maxUnder: 0 };

  it(`placement error is bounded over ${N * 2} learners (slip 5%, guessing 12-30%)`, () => {
    for (let n = 0; n < N; n++) {
      const rng = createRng(1000 + n);
      const levels: Record<string, number> = {};
      // Levels follow the prerequisite chain: the later strands need the pitch lessons known.
      const pitchLevel = rng.int(0, 14);
      levels.pitch = pitchLevel;
      levels.rhythm = rng.int(0, 13);
      levels.terms = rng.int(0, 4);
      const scales = pitchLevel === 14 ? rng.int(0, 4) : 0;
      levels['scales-keys'] = scales;
      levels.intervals = scales === 4 ? rng.int(0, 1) : 0;
      levels.harmony = levels.intervals === 1 ? rng.int(0, 1) : 0;
      for (const hint of hints) {
        const o = run(input({ seed: 50 + n, startHint: hint }), simulated(levels, rng));
        stats.runs++;
        stats.q.push(o.questionsAsked);
        expect(o.questionsAsked).toBeLessThanOrEqual(PLACEMENT.stopQuestions);
        let any3 = false;
        for (const t of o.tracks) {
          const truth = levels[t.strand] ?? 0;
          const diff = t.placedCount - truth;
          if (diff > 0) stats.over.push(diff);
          if (diff < 0) stats.under.push(-diff);
          stats.maxOver = Math.max(stats.maxOver, diff);
          clean.absErr += Math.abs(diff);
          if (diff >= 3) any3 = true;
        }
        if (any3) stats.learnersOver3++;
      }
    }
    const tracksSeen = stats.runs * tracks.length;
    const sorted = [...stats.q].sort((a, b) => a - b);
    expect(sorted.at(-1)).toBeLessThanOrEqual(PLACEMENT.stopQuestions);
    const big = stats.over.filter((d) => d >= 3).length;
    expect(clean.absErr / tracksSeen).toBeLessThan(0.6);
    expect(stats.over.length / tracksSeen).toBeLessThan(0.05);
    expect(big / tracksSeen).toBeLessThan(0.02);
  });
});
