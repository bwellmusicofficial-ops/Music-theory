/**
 * Review: the item index and the Daily Mix (docs/mastery-and-retention.md sections 3 and 4).
 * `buildDailyMix` is pure and deterministic: time and seed are passed in.
 *
 * The index says which questions can review which skill. It holds references only (lesson id, pool,
 * question id), never payloads: to play one, call `resolveItem` from the lesson player with a seed.
 * Pure and deterministic.
 */

import { deriveSeed, findQuestion, resolveItem } from '../lesson/player/resolve';
import type { ItemPool } from '../lesson/player/resolve';
import type { Lesson, QuestionTypeId } from '../lesson/schema';
import { applyEvidence, dueAt, isDue, strengthAt } from './model';
import { fixupReady, mistakeBank } from './mistakes';
import {
  AUTHORED_REPEAT_GAP_DAYS,
  DAY_MS,
  MIX_BUDGET_SECONDS,
  MIX_DEFAULT_SECONDS,
  MIX_FIXUPS_MAX,
  MIX_MIN_STARTED_SKILLS,
  MIX_QUESTIONS_PER_SKILL,
  MIX_SECONDS_BY_TYPE,
  MIX_WARMUP_BELOW_BUDGET_SHARE,
  MIX_WARMUP_BUDGET_SECONDS,
  WEAK_BELOW_ACCURACY,
} from './params';
import type { MixInput, MixItem, MixItemKind, MixPlan, Mistake, SkillState } from './types';

/** One question that can review a skill. */
export interface IndexedItem {
  lessonId: string;
  /** The lesson's review status; the mix keeps only 'reviewed' lessons the learner has completed or been placed into. */
  lessonStatus: Lesson['status'];
  pool: ItemPool;
  questionId: string;
  skill: string;
  type: QuestionTypeId;
  /** True for a generator question (new seed every use), false for an authored one (fixed). */
  generated: boolean;
}

/** Skill id to every question that tests it, in lesson order, practice pool before challenge pool. */
export type ItemIndex = Readonly<Record<string, readonly IndexedItem[]>>;

/**
 * Maps each skill to every question (practice and challenge pools) of the given lessons whose `skill`
 * is that skill. Every lesson passed is indexed; `lessonStatus` lets the caller keep reviewed ones only
 * (the doc says reviewed lessons, and filtering at the call site keeps this function testable on drafts).
 */
export function buildItemIndex(lessons: readonly Lesson[]): ItemIndex {
  const index: Record<string, IndexedItem[]> = {};
  for (const lesson of lessons) {
    const pools: [ItemPool, Lesson['steps']['practice']['questions']][] = [
      ['practice', lesson.steps.practice.questions],
      ['challenge', lesson.steps.challenge.questions],
    ];
    for (const [pool, questions] of pools) {
      for (const q of questions) {
        (index[q.skill] ??= []).push({
          lessonId: lesson.id,
          lessonStatus: lesson.status,
          pool,
          questionId: q.id,
          skill: q.skill,
          type: q.type,
          generated: q.source === 'generated',
        });
      }
    }
  }
  return index;
}


// --- the Daily Mix (4) ----------------------------------------------------------------------------

function cmp(a: string | number, b: string | number): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Strand of a skill: the first part of its dotted id ("pitch.treble.lines" is in "pitch"). */
function strandOf(skill: string): string {
  const dot = skill.indexOf('.');
  return dot < 0 ? skill : skill.slice(0, dot);
}

interface Entry {
  item: MixItem;
  strand: string;
  strength: number;
  /** Order of selection: the priority order of 4.3. */
  rank: number;
}

/** What `buildDailyMix` knows about the questions it may use. */
interface Pantry {
  lessonsById: ReadonlyMap<string, Lesson>;
  lessonOrder: ReadonlyMap<string, number>;
  eligible: ItemIndex;
  lastAskedQuestion: Map<string, number>;
  lastAskedLessonSkill: Map<string, number>;
}

function questionKey(lessonId: string, questionId: string): string {
  return `${lessonId}\u0000${questionId}`;
}

/**
 * Plans one mix (4.3). The plan is a pure function of its input.
 *
 * Priority order: fix-ups (oldest first, at most 2, one per skill), due skills (earliest due first, ties by
 * lower strength), weak skills (accuracy under 0.6, not practised today), then, only when those fill less than
 * half the budget, warm-up skills (soonest to be due). One question per skill; two for a weak skill and two when
 * one success could make the skill mastered (due and warm-up skills alike; a warm-up skill that cannot
 * have both is left out); at most 3 in one mix. Only reviewed lessons the learner has completed
 * or been placed into supply questions. `another-round` and `quick-warmup` use warm-up skills only.
 */
export function buildDailyMix(input: MixInput): MixPlan {
  const mode = input.mode ?? 'daily';
  const budget = mode === 'quick-warmup' ? MIX_WARMUP_BUDGET_SECONDS : MIX_BUDGET_SECONDS;
  const { now, clock, model } = input;
  const today = clock.dayIndex(now);
  const plan = (status: MixPlan['status'], items: MixItem[], backlog = false, fixupsOpen = 0): MixPlan => ({
    status,
    mode,
    items,
    budgetSeconds: budget,
    plannedSeconds: items.reduce((n, i) => n + i.seconds, 0),
    backlog,
    fixupsOpen,
  });

  const states = Object.values(model.skills).sort((a, b) => cmp(a.skill, b.skill));
  if (states.length < MIX_MIN_STARTED_SKILLS) return plan('new-learner', []);

  // Only reviewed lessons that the learner has met.
  const usable = input.lessons.filter((l) => l.status === 'reviewed' && input.completedLessonIds.has(l.id));
  const pantry: Pantry = {
    lessonsById: new Map(usable.map((l) => [l.id, l])),
    lessonOrder: new Map(input.lessons.map((l, i) => [l.id, i])),
    eligible: buildItemIndex(usable),
    lastAskedQuestion: new Map(),
    lastAskedLessonSkill: new Map(),
  };
  for (const a of input.attempts) {
    const t = Date.parse(a.at);
    if (!Number.isFinite(t) || t > now) continue;
    const q = questionKey(a.lessonId, a.questionId);
    if ((pantry.lastAskedQuestion.get(q) ?? -Infinity) < t) pantry.lastAskedQuestion.set(q, t);
    const ls = questionKey(a.lessonId, a.skill);
    if ((pantry.lastAskedLessonSkill.get(ls) ?? -Infinity) < t) pantry.lastAskedLessonSkill.set(ls, t);
  }

  const used = new Set<string>(); // item keys already in the mix
  const perSkill = new Map<string, number>();
  const slotOfSkill = new Map<string, number>();
  const entries: Entry[] = [];
  let seconds = 0;

  const itemKey = (lessonId: string, questionId: string, generated: boolean, seed: number | undefined): string =>
    generated ? `${lessonId}\u0000${questionId}\u0000${seed ?? ''}` : questionKey(lessonId, questionId);

  /** Tries to resolve one specific question; null when it cannot be played. */
  const resolve = (
    lessonId: string,
    pool: ItemPool,
    questionId: string,
    seed: number,
  ): { question: NonNullable<ReturnType<typeof resolveItem>>; generated: boolean } | null => {
    const lesson = pantry.lessonsById.get(lessonId);
    if (!lesson) return null;
    const q = findQuestion(lesson, pool, questionId);
    if (!q) return null;
    const question = resolveItem(lesson, pool, questionId, seed, input.generators, input.terminology);
    if (!question || question.error) return null;
    return { question, generated: q.source === 'generated' };
  };

  /** A fresh question on `skill` (3): generated first, lesson rotation, then challenge pool; authored rotate by age. */
  const pickFresh = (skill: string, kind: MixItemKind, fixup?: MixItem['fixup']): MixItem | null => {
    const slot = slotOfSkill.get(skill) ?? 0;
    const all = (pantry.eligible[skill] ?? []).filter((it) => !used.has(itemKey(it.lessonId, it.questionId, false, undefined)));
    const generated = all.filter((it) => it.generated);
    let pool: IndexedItem[];
    if (generated.length > 0) pool = generated;
    else {
      const gap = AUTHORED_REPEAT_GAP_DAYS * DAY_MS;
      const rested = all.filter((it) => now - (pantry.lastAskedQuestion.get(questionKey(it.lessonId, it.questionId)) ?? -Infinity) >= gap);
      pool = rested.length > 0 ? rested : all;
    }
    const lessonAsked = (it: IndexedItem): number =>
      pantry.lastAskedLessonSkill.get(questionKey(it.lessonId, skill)) ?? -Infinity;
    const questionAsked = (it: IndexedItem): number =>
      pantry.lastAskedQuestion.get(questionKey(it.lessonId, it.questionId)) ?? -Infinity;
    const advanced = (it: IndexedItem): number => pantry.lessonOrder.get(it.lessonId) ?? 0;
    const position = new Map(pool.map((it, i) => [it, i]));
    const ordered = pool.slice().sort((a, b) =>
      a.generated
        ? cmp(lessonAsked(a), lessonAsked(b)) ||
          cmp(advanced(b), advanced(a)) ||
          cmp(a.pool === 'challenge' ? 0 : 1, b.pool === 'challenge' ? 0 : 1) ||
          cmp(questionAsked(a), questionAsked(b)) ||
          cmp(position.get(a)!, position.get(b)!)
        : cmp(questionAsked(a), questionAsked(b)) ||
          cmp(a.pool === 'challenge' ? 0 : 1, b.pool === 'challenge' ? 0 : 1) ||
          cmp(advanced(b), advanced(a)) ||
          cmp(position.get(a)!, position.get(b)!),
    );
    for (const it of ordered) {
      const seed = it.generated ? deriveSeed(`mix:${today}:${input.seed}`, skill, slot) : 0;
      const r = resolve(it.lessonId, it.pool, it.questionId, seed);
      if (!r) continue;
      const made: MixItem = {
        kind,
        skill,
        lessonId: it.lessonId,
        pool: it.pool,
        questionId: it.questionId,
        generated: r.generated,
        step: 'practice',
        seconds: MIX_SECONDS_BY_TYPE[r.question.type] ?? MIX_DEFAULT_SECONDS,
        question: r.question,
      };
      if (fixup) made.fixup = fixup;
      return made;
    }
    return null;
  };

  const add = (item: MixItem, state: SkillState | undefined, rank: number): boolean => {
    if (seconds + item.seconds > budget) return false;
    if ((perSkill.get(item.skill) ?? 0) >= MIX_QUESTIONS_PER_SKILL.max) return false;
    const key = itemKey(item.lessonId, item.questionId, item.generated, item.question.seed);
    if (used.has(key)) return false;
    used.add(key);
    // An authored question is also reserved against fresh picks.
    if (!item.generated) used.add(itemKey(item.lessonId, item.questionId, false, undefined));
    seconds += item.seconds;
    perSkill.set(item.skill, (perSkill.get(item.skill) ?? 0) + 1);
    slotOfSkill.set(item.skill, (slotOfSkill.get(item.skill) ?? 0) + 1);
    entries.push({ item, strand: strandOf(item.skill), strength: state ? strengthAt(state, now) : 0, rank });
    return true;
  };

  /** Adds up to `count` fresh questions for a skill. Returns how many were added. */
  const addSkill = (skill: string, kind: MixItemKind, count: number, state: SkillState): number => {
    let added = 0;
    for (let i = 0; i < count; i++) {
      const item = pickFresh(skill, kind);
      if (!item || !add(item, state, entries.length)) break;
      added += 1;
    }
    return added;
  };

  const hasItems = (skill: string): boolean => (pantry.eligible[skill]?.length ?? 0) > 0;
  const practisedToday = (s: SkillState): boolean => clock.dayIndex(s.lastAt) === today;
  const confirming = (s: SkillState): boolean =>
    s.masteredAt === null &&
    applyEvidence(s, { skill: s.skill, at: now, quality: 1, runs: MIX_QUESTIONS_PER_SKILL.double }).masteredAt !== null;
  const byStrength = (a: SkillState, b: SkillState): number =>
    cmp(strengthAt(a, now), strengthAt(b, now)) || cmp(a.skill, b.skill);

  const warmups = states
    .filter((s) => hasItems(s.skill) && !isDue(s, now) && !practisedToday(s))
    .sort((a, b) => cmp(dueAt(a), dueAt(b)) || byStrength(a, b));

  /**
   * Adds one warm-up skill. When one success could make it mastered, a single question would grow its half-life
   * without the confirming sitting that "mastered" needs, so it gets two questions (counting any already in the
   * mix) or, if two do not fit, none.
   */
  const addWarmup = (s: SkillState): void => {
    const have = perSkill.get(s.skill) ?? 0;
    const need = confirming(s) ? Math.max(1, MIX_QUESTIONS_PER_SKILL.double - have) : 1;
    const before = { seconds, entries: entries.length, slot: slotOfSkill.get(s.skill) ?? 0, used: new Set(used) };
    if (addSkill(s.skill, 'warmup', need, s) === need) return;
    // Take back the part that did fit.
    seconds = before.seconds;
    entries.length = before.entries;
    perSkill.set(s.skill, have);
    slotOfSkill.set(s.skill, before.slot);
    used.clear();
    for (const key of before.used) used.add(key);
  };

  if (mode !== 'daily') {
    for (const s of warmups) if (seconds < budget) addWarmup(s);
    const items = arrange(entries);
    return plan(items.length > 0 ? 'ready' : 'all-caught-up', items);
  }

  // 1. Fix-ups: oldest first, at most 2, one per skill; only on questions from lessons the learner has met.
  const ready = mistakeBank(input.attempts, clock, now, input.opts).filter((m) => fixupReady(m, clock, now));
  const fixups: Mistake[] = [];
  const fixupSkills = new Set<string>();
  for (const m of ready) {
    if (!pantry.lessonsById.has(m.lessonId) || fixupSkills.has(m.skill)) continue;
    fixupSkills.add(m.skill);
    fixups.push(m);
  }
  let fixupsAdded = 0;
  for (const m of fixups) {
    if (fixupsAdded >= MIX_FIXUPS_MAX) break;
    const lesson = pantry.lessonsById.get(m.lessonId)!;
    const poolOrder: ItemPool[] = m.step === 'challenge' ? ['challenge', 'practice'] : ['practice', 'challenge'];
    const pool = poolOrder.find((p) => findQuestion(lesson, p, m.questionId));
    let item: MixItem | null = null;
    if (pool && !m.missedAgain) {
      const q = findQuestion(lesson, pool, m.questionId)!;
      const generated = q.source === 'generated';
      const seed = m.seed ?? deriveSeed(`mix:${today}:${input.seed}`, m.skill, 0);
      const r = resolve(m.lessonId, pool, m.questionId, generated ? seed : 0);
      if (r) {
        item = {
          kind: 'fixup',
          skill: m.skill,
          lessonId: m.lessonId,
          pool,
          questionId: m.questionId,
          generated,
          step: 'practice',
          seconds: MIX_SECONDS_BY_TYPE[r.question.type] ?? MIX_DEFAULT_SECONDS,
          fixup: { missedAt: m.at, fresh: false },
          question: r.question,
        };
      }
    }
    item ??= pickFresh(m.skill, 'fixup', { missedAt: m.at, fresh: true });
    if (item && add(item, model.skills[m.skill], entries.length)) fixupsAdded += 1;
  }

  // 2. Due skills: earliest due first, ties by lower strength. Two questions when weak or confirming.
  const due = states
    .filter((s) => isDue(s, now) && hasItems(s.skill))
    .sort((a, b) => cmp(dueAt(a), dueAt(b)) || byStrength(a, b));
  const scheduledDue = new Set<string>();
  for (const s of due) {
    const count = s.accuracy < WEAK_BELOW_ACCURACY || confirming(s) ? MIX_QUESTIONS_PER_SKILL.double : MIX_QUESTIONS_PER_SKILL.normal;
    // The skill may already have a fix-up in the mix; the per-skill maximum still applies inside `add`.
    if (addSkill(s.skill, 'due', count, s) > 0) scheduledDue.add(s.skill);
  }
  const backlog = due.some((s) => !scheduledDue.has(s.skill));

  // 3. Weak skills not practised today.
  const dueSet = new Set(due.map((s) => s.skill));
  const weak = states
    .filter((s) => s.accuracy < WEAK_BELOW_ACCURACY && !dueSet.has(s.skill) && !practisedToday(s) && hasItems(s.skill))
    .sort(byStrength);
  for (const s of weak) addSkill(s.skill, 'weak', MIX_QUESTIONS_PER_SKILL.double, s);

  // 4. Warm-up, only to top up a mix that has something in it. A learner with nothing due gets "all caught up";
  // the quick warm-up is a separate, small mix (4.5): nothing is made due just to fill the day.
  if (entries.length > 0 && seconds < budget * MIX_WARMUP_BELOW_BUDGET_SHARE) {
    for (const s of warmups) if (seconds < budget) addWarmup(s);
  }

  const items = arrange(entries);
  const status: MixPlan['status'] =
    items.length > 0 ? 'ready' : due.length > 0 || ready.length > 0 || weak.length > 0 ? 'nothing-available' : 'all-caught-up';
  return plan(status, items, backlog, fixups.length);
}

/**
 * Orders a mix (4.1): no two questions in a row on one skill, strands alternated where possible, opens with the
 * strongest skill and ends on a strong one. A bounded search keeps the hard rule (no repeat in a row) whenever it
 * can be kept; the soft rules choose among the arrangements it allows.
 */
function arrange(entries: readonly Entry[]): MixItem[] {
  const n = entries.length;
  if (n <= 1) return entries.map((e) => e.item);
  const strongest = (list: readonly Entry[]): Entry =>
    list.reduce((best, e) => (e.strength > best.strength || (e.strength === best.strength && e.rank < best.rank) ? e : best));

  const solve = (first: Entry, fixedLast: Entry | null): Entry[] | null => {
    let steps = 0;
    const remaining = new Set(entries.filter((e) => e !== first && e !== fixedLast));
    const seq: Entry[] = [first];
    const dfs = (): boolean => {
      if (++steps > 20000) return false;
      const prev = seq[seq.length - 1]!;
      if (remaining.size === 0) return fixedLast === null || fixedLast.item.skill !== prev.item.skill;
      const counts = new Map<string, number>();
      for (const e of remaining) counts.set(e.item.skill, (counts.get(e.item.skill) ?? 0) + 1);
      const choices = [...remaining]
        .filter((e) => e.item.skill !== prev.item.skill)
        .sort(
          (a, b) =>
            cmp(a.strand === prev.strand ? 1 : 0, b.strand === prev.strand ? 1 : 0) ||
            cmp(counts.get(b.item.skill)!, counts.get(a.item.skill)!) ||
            cmp(a.rank, b.rank),
        );
      for (const c of choices) {
        remaining.delete(c);
        seq.push(c);
        if (dfs()) return true;
        seq.pop();
        remaining.add(c);
        if (steps > 20000) return false;
      }
      return false;
    };
    if (!dfs()) return null;
    return fixedLast ? [...seq, fixedLast] : seq;
  };

  // Preferred: open and close on strong skills. Next: open strong. Last resort for the hard rule: any opening.
  const first = strongest(entries);
  const others = entries.filter((e) => e !== first && e.item.skill !== first.item.skill);
  const last = others.length > 0 ? strongest(others) : null;
  let result = (last ? solve(first, last) : null) ?? solve(first, null);
  if (!result) {
    const byStrength = entries.slice().sort((a, b) => b.strength - a.strength || a.rank - b.rank);
    for (const start of byStrength) {
      result = solve(start, null);
      if (result) break;
    }
  }
  result ??= [first, ...entries.filter((e) => e !== first).sort((a, b) => a.rank - b.rank)];
  return result.map((e) => e.item);
}
