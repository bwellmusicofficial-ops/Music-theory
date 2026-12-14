/**
 * Placement test engine (docs/mastery-and-retention.md section 7). Pure and deterministic: no clock, no
 * randomness except seeds derived from the setup, no storage. The learner's answers are the whole state;
 * `placementStep` replays them from the start every time, so there is nothing to save but the setup and
 * the answers, and the same answers always give the same next question and the same outcome.
 *
 * THE SEARCH, in words
 * --------------------
 * 1. Tracks. Reviewed lessons are grouped by strand, keeping curriculum order: one track per strand (rhythm,
 *    pitch, scales-keys, ...). Each track is a line of lessons from easiest to hardest.
 * 2. Each track keeps two numbers: `lo`, how many lessons from the start are KNOWN (everything before index
 *    `lo`), and `hi`, the first lesson known to be NOT known (everything from `hi` up). The frontier, the place
 *    where the learner's knowledge ends, is somewhere in lo..hi. At first lo = 0 and hi = the track length.
 * 3. A PROBE tests one lesson with 2 questions from its challenge pool. Both right: pass. Both wrong: fail.
 *    One each: a third question decides.
 * 4. Pass at lesson m: lessons 0..m are known, so lo = m + 1. Fail at m: lesson m and everything after is
 *    treated as not known, so hi = m. The next probe is the middle of lo..hi, so the range halves each time.
 *    The track is finished when lo = hi. The first probe of a track is not the middle but the learner's own
 *    starting guess (first screen: "some" is a third of the way along, "Grade 1" is the last Grade 1 lesson).
 * 5. Probes are interleaved: each round gives every unfinished track one probe, so a time or question limit
 *    cuts every track short a little, instead of leaving the last strands untouched.
 * 6. Prerequisites between tracks. A lesson whose prerequisite lies in another track is only probed once that
 *    prerequisite is known. If it is known to be not known (at or above `hi` of its track) the lesson fails
 *    without a question ("no interval probes for someone who placed below the major scale"). If the other
 *    track has not settled that yet, this track waits for its turn.
 * 7. Stopping. The test stops when every track is finished, when 45 questions have been asked (a new probe is
 *    not started unless its 2 questions fit), when 12 minutes have passed, or when the learner says "place me
 *    now". Stopping never moves a frontier up: each track is placed at its `lo`, the highest lesson actually
 *    passed and, after a hard stop (45 questions, 12 minutes), confirmed; unconfirmed passes are taken back.
 *    So a hard stop can only under-place. "Place me now" keeps what the learner passed.
 * 8. Confirming. A lucky pass can push a whole track too high. So when a track has narrowed to one place, its
 *    highest pass is probed again with different questions. If that fails the pass is taken back and the
 *    search continues below it.
 * 9. A lesson the learner has already completed (a retake) counts as passed without a question, so a retake
 *    can only add.
 */

import { createRng } from '../engine/rng';
import type { Terminology } from '../engine/types';
import type { AttemptEvent, GeneratorRegistry } from '../lesson/contracts';
import { deriveSeed, resolveItem } from '../lesson/player/resolve';
import type { ResolvedQuestion } from '../lesson/player/resolve';
import type { Lesson, QuestionTypeId } from '../lesson/schema';
import { MIX_DEFAULT_SECONDS, MIX_SECONDS_BY_TYPE, PLACEMENT, PLACEMENT_QUICK_TYPES, PLACEMENT_TAP_LISTEN_TYPES } from './params';
import type { SkillState } from './types';

// --- public types -------------------------------------------------------------------------------

/** The first screen's answer (7.1). 'new' skips the test. */
export type PlacementStartHint = 'new' | 'some' | 'grade1';

export interface PlacementInput {
  /** Every lesson in curriculum order. Drafts are ignored here (only reviewed lessons are used). */
  lessons: readonly Lesson[];
  generators: GeneratorRegistry;
  terminology: Terminology;
  /** Mixes the question draw and generator seeds. Store it with the answers; a retake uses a new one. */
  seed: number;
  startHint: PlacementStartHint;
  /** Epoch ms when the test started (for the 12 minute stop). */
  startedAt: number;
  /** Lessons already complete or mastered (a retake). They are never probed and never changed. */
  completedLessonIds?: ReadonlySet<string>;
}

/** One question to show: the item reference, the seed it was drawn with, and the resolved question. */
export interface PlacementQuestion {
  lessonId: string;
  pool: 'challenge';
  questionId: string;
  skill: string;
  type: QuestionTypeId;
  generated: boolean;
  seed: number;
  /** Estimated seconds, same table as the Daily Mix. */
  seconds: number;
  question: ResolvedQuestion;
}

export interface PlacementProgress {
  /** Questions answered so far. */
  asked: number;
  /** The hard stop (45). */
  maxQuestions: number;
  /** Probes finished so far. */
  probesDone: number;
}

export type StoppedBy = 'finished' | 'questions' | 'time' | 'learner' | 'new-learner';

/** One finished probe, for the result screen and for tests. */
export interface ProbeResult {
  strand: string;
  lessonId: string;
  /** Position of the lesson in its track. */
  index: number;
  pass: boolean;
  correct: number;
  asked: number;
  /** A second look at the highest pass of a track, with different questions. */
  confirming: boolean;
}

export interface TrackOutcome {
  strand: string;
  lessonIds: string[];
  /** Lessons placed (known) in this track, counting ones already complete. */
  placedCount: number;
  /** First lesson of the track that is not placed, or null when the whole track is. */
  nextLessonId: string | null;
  /** True when the search for this track ended before it narrowed to one place (a stop). */
  unfinished: boolean;
}

export interface PlacementOutcome {
  stoppedBy: StoppedBy;
  /** Lessons to save as `complete` with `bestScore: null`, in curriculum order. Excludes lessons already complete. */
  placedLessonIds: string[];
  /** First lesson in curriculum order that is neither complete nor placed: where "Start" goes. Null when none. */
  startLessonId: string | null;
  tracks: TrackOutcome[];
  /** Skill states to merge into the model (see `mergePlacementSeeds`): source 'placement', sessions 0. */
  skillSeeds: SkillState[];
  /** Every answer given, as attempts under their source lessons, step 'challenge'. */
  answers: AttemptEvent[];
  probes: ProbeResult[];
  questionsAsked: number;
  /** The placement time and the summary's settled point: later than every answer. */
  settledAt: number;
}

export type PlacementStep =
  | { status: 'ask'; question: PlacementQuestion; progress: PlacementProgress }
  | { status: 'done'; outcome: PlacementOutcome };

/** One answered question as the app reports it. */
export interface PlacementReply {
  correct: boolean;
  msTaken: number;
  /** Epoch ms of the answer. */
  at: number;
}

// --- tracks -------------------------------------------------------------------------------------

export interface Track {
  strand: string;
  lessons: Lesson[];
}

/** Reviewed lessons grouped by strand, in curriculum order; tracks ordered by first appearance. */
export function buildTracks(lessons: readonly Lesson[]): Track[] {
  const byStrand = new Map<string, Track>();
  for (const lesson of lessons) {
    if (lesson.status !== 'reviewed') continue;
    let track = byStrand.get(lesson.strand);
    if (!track) byStrand.set(lesson.strand, (track = { strand: lesson.strand, lessons: [] }));
    track.lessons.push(lesson);
  }
  return [...byStrand.values()];
}

// --- probes -------------------------------------------------------------------------------------

/** A question chosen for a probe (not yet resolved). */
interface PlanItem {
  questionId: string;
  skill: string;
  type: QuestionTypeId;
  generated: boolean;
  seed: number;
}

function typeTier(type: string): number {
  if (PLACEMENT_TAP_LISTEN_TYPES.includes(type)) return 2;
  return PLACEMENT_QUICK_TYPES.includes(type) ? 0 : 1;
}

/**
 * The questions a probe of `lesson` will use, in the order they are asked: the first two, then the one
 * that decides a split. Challenge pool only. Preference (7.2): tapping and listening last, then generated
 * before authored, then quick types; ties are broken by a seeded shuffle so a retake sees different
 * questions. Two questions come from different skills where the lesson has more than one skill.
 */
export function probePlan(lesson: Lesson, seed: number, exclude: ReadonlySet<string> = new Set()): PlanItem[] {
  let pool = lesson.steps.challenge.questions.filter((q) => !exclude.has(q.id));
  if (pool.length < PLACEMENT.questionsPerProbe) pool = lesson.steps.challenge.questions; // too few left: reuse
  const shuffled = createRng(deriveSeed(lesson.id, `placement-draw:${exclude.size}`, seed)).shuffle(pool);
  const rank = (q: (typeof pool)[number]): number[] => [q.source === 'generated' ? 0 : 1, typeTier(q.type)];
  const ordered = shuffled
    .map((q, i) => ({ q, i }))
    .sort((a, b) => {
      const ra = rank(a.q);
      const rb = rank(b.q);
      for (let k = 0; k < ra.length; k++) if (ra[k] !== rb[k]) return ra[k] - rb[k];
      return a.i - b.i;
    })
    .map((x) => x.q);

  // Tapping and listening only after everything else. Within each group: one question per skill first.
  const groups = [ordered.filter((q) => typeTier(q.type) < 2), ordered.filter((q) => typeTier(q.type) === 2)];
  const chosen = groups.flatMap((group) => {
    const seen = new Set<string>();
    const firstOfSkill = group.filter((q) => (seen.has(q.skill) ? false : (seen.add(q.skill), true)));
    return [...firstOfSkill, ...group.filter((q) => !firstOfSkill.includes(q))];
  });
  return chosen.slice(0, PLACEMENT.questionsPerSplitProbe).map((q) => ({
    questionId: q.id,
    skill: q.skill,
    type: q.type,
    generated: q.source === 'generated',
    seed: q.source === 'generated' ? deriveSeed(lesson.id, `placement:${q.id}`, seed) : 0,
  }));
}

// --- the search ---------------------------------------------------------------------------------

interface TrackState {
  track: Track;
  /** Lessons 0..lo-1 are known. */
  lo: number;
  /** Lessons hi.. are not known. lo === hi means the search is done. */
  hi: number;
  /** True once the track has had any move; the first move goes to the learner's starting guess. */
  moved: boolean;
  /** Passes in the order they were made. `sure`: passed without a question (already complete). */
  passes: { index: number; sure: boolean; confirmed: boolean }[];
  /** Where `lo` starts (leading lessons already complete). */
  baseLo: number;
  /** Set when the outcome is built: how many lessons are placed (lo, less unconfirmed passes after a hard stop). */
  placedLo?: number;
}

/** Where a track's first probe goes (7.2). */
function startIndex(track: Track, hint: PlacementStartHint): number {
  const n = track.lessons.length;
  if (hint === 'grade1') {
    let last = -1;
    track.lessons.forEach((l, i) => {
      if (l.grade === 'start' || l.grade === '1') last = i;
    });
    return last >= 0 ? last : Math.floor(n / 2);
  }
  return Math.floor(n * PLACEMENT.someStartFraction);
}

/** The lesson to probe next: the starting guess the first time (kept inside lo..hi-1), then the middle. */
function targetIndex(t: TrackState, hint: PlacementStartHint): number {
  if (!t.moved) return Math.min(t.hi - 1, Math.max(t.lo, startIndex(t.track, hint)));
  return t.lo + Math.floor((t.hi - t.lo) / 2);
}

type Gate = 'open' | 'blocked' | 'waiting';

/**
 * Prerequisites in other tracks (7.2), of the lesson and of every unplaced lesson before it. Prerequisites in the same track are covered by the order of the
 * track; a prerequisite that is not a reviewed lesson cannot be tested and is ignored.
 */
function gateOf(index: number, own: TrackState, all: readonly TrackState[], done: ReadonlySet<string>): Gate {
  let gate: Gate = 'open';
  // Passing lesson `index` implies knowing the lessons before it, so their outside prerequisites count too.
  const needs = own.track.lessons.slice(own.lo, index + 1).flatMap((l) => l.prerequisites);
  for (const pre of needs) {
    if (done.has(pre)) continue;
    const other = all.find((t) => t !== own && t.track.lessons.some((l) => l.id === pre));
    if (!other) continue;
    const at = other.track.lessons.findIndex((l) => l.id === pre);
    if (at < other.lo) continue; // known
    if (at >= other.hi) return 'blocked'; // known not to be known
    gate = 'waiting';
  }
  return gate;
}

/** A question stopped the test? Checked only when a question is about to be asked. */
function stopReason(
  input: PlacementInput,
  asked: number,
  now: number,
  finishNow: boolean,
  newProbe: boolean,
): StoppedBy | null {
  if (finishNow) return 'learner';
  if (now - input.startedAt >= PLACEMENT.stopMs) return 'time';
  const need = newProbe ? PLACEMENT.questionsPerProbe : 1;
  if (asked + need > PLACEMENT.stopQuestions) return 'questions';
  return null;
}

function resolvePlanItem(input: PlacementInput, lesson: Lesson, item: PlanItem): PlacementQuestion {
  const question = resolveItem(lesson, 'challenge', item.questionId, item.seed, input.generators, input.terminology);
  if (!question || question.error) {
    throw new Error(`Placement could not build ${lesson.id} / ${item.questionId}: ${question?.error ?? 'missing'}`);
  }
  return {
    lessonId: lesson.id,
    pool: 'challenge',
    questionId: item.questionId,
    skill: item.skill,
    type: item.type,
    generated: item.generated,
    seed: item.seed,
    seconds: MIX_SECONDS_BY_TYPE[item.type] ?? MIX_DEFAULT_SECONDS,
    question,
  };
}

/** Builds the attempt for an answer, the form the app records and replays. */
export function placementAnswer(q: PlacementQuestion, reply: PlacementReply): AttemptEvent {
  return {
    lessonId: q.lessonId,
    step: 'challenge',
    questionId: q.questionId,
    skill: q.skill,
    type: q.type,
    correct: reply.correct,
    score: reply.correct ? 1 : 0,
    msTaken: reply.msTaken,
    ...(q.generated ? { seed: q.seed } : {}),
    at: new Date(reply.at).toISOString(),
  };
}

/**
 * Replays `answers` through the search and returns the next question, or the outcome when the test is over.
 * `now` is only read when a question is about to be asked (the 12 minute stop); `finishNow` is "place me now".
 * Throws if the answers do not match what this setup would have asked (a different seed or content).
 */
export function placementStep(
  input: PlacementInput,
  answers: readonly AttemptEvent[],
  now: number,
  finishNow = false,
): PlacementStep {
  const completed = input.completedLessonIds ?? new Set<string>();
  const tracks = buildTracks(input.lessons);
  const states: TrackState[] = tracks.map((track) => {
    let lo = 0;
    while (lo < track.lessons.length && completed.has(track.lessons[lo].id)) lo++;
    return { track, lo, hi: track.lessons.length, moved: false, passes: [], baseLo: lo };
  });
  const probes: ProbeResult[] = [];
  let cursor = 0; // answers consumed
  const finish = (stoppedBy: StoppedBy): PlacementStep => ({
    status: 'done',
    outcome: buildOutcome(input, states, answers.slice(0, cursor), probes, stoppedBy, now),
  });
  const progress = (): PlacementProgress => ({
    asked: cursor,
    maxQuestions: PLACEMENT.stopQuestions,
    probesDone: probes.length,
  });

  if (input.startHint === 'new') return finish('new-learner');

  for (;;) {
    let acted = false;
    for (const t of states) {
      while (!trackDone(t)) {
        // Which lesson, and is it the confirming probe of a track that has converged?
        const confirming = t.lo >= t.hi;
        const top = t.passes[t.passes.length - 1];
        const m = confirming ? top.index : targetIndex(t, input.startHint);
        const lesson = t.track.lessons[m];

        // Free moves: a lesson already complete passes, a lesson behind an unknown prerequisite fails.
        if (!confirming && completed.has(lesson.id)) {
          t.lo = m + 1;
          t.moved = true;
          t.passes.push({ index: m, sure: true, confirmed: true });
          acted = true;
          continue;
        }
        if (!confirming) {
          const gate = gateOf(m, t, states, completed);
          if (gate === 'blocked') {
            t.hi = m;
            t.moved = true;
            acted = true;
            continue;
          }
          if (gate === 'waiting') break;
        }

        // A real probe of `lesson`: 2 questions, a third if they split. A confirming probe uses other questions.
        const plan = confirming
          ? probePlan(lesson, input.seed, new Set(probePlan(lesson, input.seed).map((p) => p.questionId)))
          : probePlan(lesson, input.seed);
        const results: boolean[] = [];
        for (let k = 0; k < plan.length; k++) {
          if (k === 2 && results[0] === results[1]) break; // decided: no third question
          if (cursor >= answers.length) {
            const stop = stopReason(input, cursor, now, finishNow, k === 0);
            // Answers of an unfinished probe stay in the outcome's answers but decide nothing.
            if (stop) return finish(stop);
            return { status: 'ask', question: resolvePlanItem(input, lesson, plan[k]), progress: progress() };
          }
          const a = answers[cursor];
          if (a.lessonId !== lesson.id || a.questionId !== plan[k].questionId) {
            throw new Error(`Placement answer ${cursor} does not match the question this setup would ask.`);
          }
          results.push(a.correct);
          cursor += 1;
        }
        const correct = results.filter(Boolean).length;
        const pass = correct * 2 > results.length; // 2 of 2, or 2 of 3
        if (confirming) {
          if (pass) top.confirmed = true;
          else {
            // The earlier pass was luck. Take it back and search again between the pass before it and it.
            t.passes.pop();
            t.lo = t.passes.length > 0 ? t.passes[t.passes.length - 1].index + 1 : t.baseLo;
            t.hi = m;
          }
        } else if (pass) {
          t.lo = m + 1;
          t.passes.push({ index: m, sure: false, confirmed: false });
        } else {
          t.hi = m;
        }
        t.moved = true;
        acted = true;
        probes.push({ strand: t.track.strand, lessonId: lesson.id, index: m, pass, correct, asked: results.length, confirming });
        break; // one probe per track per round
      }
    }
    if (states.every(trackDone)) return finish('finished');
    if (!acted) {
      // Every unfinished track is waiting on another that cannot move: leave them where they are.
      return finish('finished');
    }
  }
}

/** Converged, and the highest pass has been confirmed (or needs no confirming). */
function trackDone(t: TrackState): boolean {
  if (t.lo < t.hi) return false;
  const top = t.passes[t.passes.length - 1];
  return !top || top.sure || top.confirmed;
}

// --- the outcome --------------------------------------------------------------------------------

function buildOutcome(
  input: PlacementInput,
  states: readonly TrackState[],
  answers: readonly AttemptEvent[],
  probes: readonly ProbeResult[],
  stoppedBy: StoppedBy,
  now: number,
): PlacementOutcome {
  const completed = input.completedLessonIds ?? new Set<string>();
  const placed = new Set<string>();
  for (const t of states) {
    // A hard stop (questions, time) must not leave a lucky pass standing: passes not yet confirmed are
    // taken back. "Place me now" is the learner's choice, so what they passed stands.
    const hard = stoppedBy === 'questions' || stoppedBy === 'time';
    let lo = t.lo;
    if (hard) {
      const passes = t.passes.slice();
      while (passes.length > 0 && !passes[passes.length - 1].sure && !passes[passes.length - 1].confirmed) passes.pop();
      lo = passes.length > 0 ? passes[passes.length - 1].index + 1 : t.baseLo;
      lo = Math.min(lo, t.lo);
    }
    t.placedLo = lo;
    for (const l of t.track.lessons.slice(0, lo)) placed.add(l.id);
  }

  const curriculum = input.lessons.filter((l) => l.status === 'reviewed');
  const placedLessonIds = curriculum.filter((l) => placed.has(l.id) && !completed.has(l.id)).map((l) => l.id);
  const startLesson = curriculum.find((l) => !placed.has(l.id) && !completed.has(l.id));

  // Skills (7.3): wrong anywhere in the test: not placed. Right and never wrong: tested seed. Else untested seed.
  const right = new Set<string>();
  const wrong = new Set<string>();
  for (const a of answers) (a.correct ? right : wrong).add(a.skill);
  const settledAt = Math.max(now, input.startedAt, ...answers.map((a) => Date.parse(a.at) + 1));
  const skillSeeds: SkillState[] = [];
  const seen = new Set<string>();
  for (const lesson of curriculum) {
    if (!placedLessonIds.includes(lesson.id)) continue;
    for (const skill of lesson.skills) {
      if (seen.has(skill)) continue;
      seen.add(skill);
      if (wrong.has(skill)) continue;
      const tuning = right.has(skill) ? PLACEMENT.testedSkill : PLACEMENT.untestedSkill;
      skillSeeds.push({
        skill,
        halfLifeDays: tuning.halfLifeDays,
        accuracy: tuning.accuracy,
        lastAt: settledAt,
        sessions: 0,
        lapses: 0,
        masteredAt: null,
        source: 'placement',
      });
    }
  }
  skillSeeds.sort((a, b) => (a.skill < b.skill ? -1 : a.skill > b.skill ? 1 : 0));

  return {
    stoppedBy,
    placedLessonIds,
    startLessonId: startLesson?.id ?? null,
    tracks: states.map((t) => ({
      strand: t.track.strand,
      lessonIds: t.track.lessons.map((l) => l.id),
      placedCount: t.placedLo ?? t.lo,
      nextLessonId: t.track.lessons[t.placedLo ?? t.lo]?.id ?? null,
      unfinished: !trackDone(t),
    })),
    skillSeeds,
    answers: [...answers],
    probes: [...probes],
    questionsAsked: answers.length,
    settledAt,
  };
}

/**
 * A retake can only add (7.3): never lowers a skill. A learner's own practice state is kept as it is; an
 * older placement seed is replaced field by field by the larger value. Returns a new record.
 */
export function mergePlacementSeeds(
  existing: Readonly<Record<string, SkillState>>,
  seeds: readonly SkillState[],
): Record<string, SkillState> {
  const out: Record<string, SkillState> = { ...existing };
  for (const seed of seeds) {
    const have = out[seed.skill];
    if (!have) out[seed.skill] = seed;
    else if (have.source === 'placement' && have.sessions === 0) {
      out[seed.skill] = {
        ...have,
        halfLifeDays: Math.max(have.halfLifeDays, seed.halfLifeDays),
        accuracy: Math.max(have.accuracy, seed.accuracy),
        lastAt: Math.max(have.lastAt, seed.lastAt),
      };
    }
  }
  return out;
}
