/**
 * What the motivation cards show, as plain data (docs/mastery-and-retention.md 6 and 9). Pure: the learner model,
 * lesson progress and the lessons go in; the week's day marks, the streak, the level, the strand meters, the skill
 * rows and the badges come out. Nothing here reads storage or the clock; the callers pass `now` and the day clock.
 * No zod, so the home page does not download it.
 */

import { skillLabel } from '@/lesson/skills';
import type { Strand } from '@/lesson/schema';
import type { AttemptEvent } from '@/lesson/contracts';
import { isDue, runsOf, statusOf, strengthAt } from '@/mastery/model';
import {
  BADGE,
  badgesEarned,
  cleanGoalDays,
  dayStreak,
  levelOf,
  practiceDays,
  streakBaseOf,
  weekGoal,
  weeksInARow,
  type LevelView,
} from '@/mastery/motivation';
import { GOAL_WEEKS_BADGE_COUNTS, MASTERED_SKILL_BADGE_COUNTS, STEADY_BADGE_DAYS } from '@/mastery/params';
import { localDayClock } from '@/mastery/store';
import { parseMockAttempt } from '@/mock/store';
import type { Checkpoint, DayClock, LearnerModel, SkillState, StatusWord } from '@/mastery/types';
import {
  buildCourse,
  gradeTitle,
  isDone,
  lessonHref,
  pathLessons,
  unitTitle,
  type LessonMeta,
  type ProgressMap,
} from '@/progress-view';

// --- the week --------------------------------------------------------------------------

/** What shape a day mark is drawn with. Every kind also has words (see `DAY_WORDS`). */
export type DayKind = 'practised' | 'rest' | 'today' | 'open';

export interface DayMark {
  day: number;
  /** "Mon". */
  short: string;
  /** "Monday". */
  name: string;
  kind: DayKind;
  isToday: boolean;
}

export const DAY_WORDS: Record<DayKind, string> = {
  practised: 'practised',
  rest: 'rest day',
  today: 'today, not yet',
  open: 'not practised',
};

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

export interface WeekView {
  goalDays: number;
  done: number;
  met: boolean;
  remaining: number;
  marks: DayMark[];
  /** Consecutive goal weeks, up to and including last week (this week not yet met does not break it). */
  weeksInARow: number;
  goalWeeksMet: number;
  streak: { current: number; best: number; practisedToday: boolean };
  level: LevelView;
  xp: number;
}

export interface LearnerInput {
  checkpoint: Checkpoint;
  model: LearnerModel;
  attempts: readonly AttemptEvent[];
  now: number;
  today: number;
}

/** Practice days and everything built on them. Practice days are counted from the answers held on the device (this week's are always among them). */
export function buildWeekView(learner: LearnerInput, clock: DayClock = localDayClock): WeekView {
  const days = practiceDays(runsOf(learner.attempts), clock);
  const totals = learner.model.totals;
  const goal = weekGoal(days, clock.weekIndex(learner.now), cleanGoalDays(totals.weeklyGoalDays), clock);
  const streak = dayStreak(days, learner.today, clock, streakBaseOf(learner.checkpoint.totals));
  const marks = goal.days.map((d, i): DayMark => {
    const isToday = d.day === learner.today;
    const kind: DayKind = d.practised ? 'practised' : streak.restDays.has(d.day) ? 'rest' : isToday ? 'today' : 'open';
    return { day: d.day, short: WEEKDAYS[i]!.slice(0, 3), name: WEEKDAYS[i]!, kind, isToday };
  });
  return {
    goalDays: goal.goalDays,
    done: goal.done,
    met: goal.met,
    remaining: goal.remaining,
    marks,
    weeksInARow: weeksInARow(totals, clock.weekIndex(learner.now)),
    goalWeeksMet: totals.goalWeeksMet,
    streak: { current: streak.current, best: Math.max(streak.best, totals.bestStreakDays), practisedToday: streak.practisedToday },
    level: levelOf(totals.xp),
    xp: totals.xp,
  };
}

// --- skills and strands ----------------------------------------------------------------

export interface SkillRow {
  skill: string;
  label: string;
  strand: Strand;
  status: StatusWord;
  /** 0..1, accuracy times predicted recall. Drawn as a bar with the status word, never as a bare percentage. */
  strength: number;
  /** Ready for review now (started skills only). */
  due: boolean;
  /** The first lesson that teaches it. */
  lesson: LessonMeta;
  href: string;
}

export const STATUS_WORDS: Record<StatusWord, string> = {
  'not-started': 'Not started',
  learning: 'Learning',
  'getting-there': 'Getting there',
  strong: 'Strong',
  mastered: 'Mastered',
};

/** Every skill the lessons teach (once, under the first lesson that teaches it), in teaching order. */
export function skillRows(lessons: readonly LessonMeta[], skills: Readonly<Record<string, SkillState>>, now: number): SkillRow[] {
  const seen = new Set<string>();
  const rows: SkillRow[] = [];
  for (const lesson of pathLessons(lessons)) {
    for (const skill of lesson.skills) {
      if (seen.has(skill)) continue;
      seen.add(skill);
      const state = skills[skill];
      rows.push({
        skill,
        label: skillLabel(skill),
        strand: lesson.strand,
        status: statusOf(state),
        strength: state ? strengthAt(state, now) : 0,
        due: state ? isDue(state, now) : false,
        lesson,
        href: lessonHref(lesson),
      });
    }
  }
  return rows;
}

export interface StrandStatus {
  strand: Strand;
  total: number;
  counts: Record<StatusWord, number>;
  due: number;
}

const emptyCounts = (): Record<StatusWord, number> => ({ 'not-started': 0, learning: 0, 'getting-there': 0, strong: 0, mastered: 0 });

/** One entry per strand that has skills, in the order the strands first appear. */
export function strandStatuses(rows: readonly SkillRow[]): StrandStatus[] {
  const map = new Map<Strand, StrandStatus>();
  for (const r of rows) {
    let s = map.get(r.strand);
    if (!s) map.set(r.strand, (s = { strand: r.strand, total: 0, counts: emptyCounts(), due: 0 }));
    s.total += 1;
    s.counts[r.status] += 1;
    if (r.due) s.due += 1;
  }
  return [...map.values()];
}

/** "3 mastered, 2 strong, 1 learning, 4 to start. 2 ready for review." Zero counts are left out. */
export function strandSentence(s: StrandStatus): string {
  const c = s.counts;
  const parts = [
    c.mastered ? `${c.mastered} mastered` : '',
    c.strong ? `${c.strong} strong` : '',
    c['getting-there'] ? `${c['getting-there']} getting there` : '',
    c.learning ? `${c.learning} learning` : '',
    c['not-started'] ? `${c['not-started']} to start` : '',
  ].filter(Boolean);
  const review = s.due > 0 ? ` ${s.due} ready for review.` : '';
  return `${parts.join(', ')}.${review}`;
}

// --- badges ----------------------------------------------------------------------------

export interface BadgeInfo {
  id: string;
  title: string;
  /** How it is earned, in words ("Finish your first lesson"). */
  how: string;
}

const STATIC_BADGES: BadgeInfo[] = [
  { id: BADGE.firstSteps, title: 'First steps', how: 'Finish your first lesson.' },
  { id: BADGE.firstMix, title: 'First mix', how: 'Finish a Daily Mix.' },
  { id: BADGE.placed, title: 'Placed', how: 'Finish the placement test.' },
  { id: BADGE.firstMastered, title: 'First mastered skill', how: 'Master one skill.' },
  ...MASTERED_SKILL_BADGE_COUNTS.map((n) => ({ id: `mastered-${n}`, title: `${n} skills mastered`, how: `Master ${n} skills.` })),
  { id: BADGE.goalMet, title: 'Goal met', how: 'Meet your weekly goal once.' },
  ...GOAL_WEEKS_BADGE_COUNTS.map((n) => ({ id: `weeks-${n}`, title: `${n} goal weeks`, how: `Meet your weekly goal in ${n} weeks. They need not be in a row.` })),
  ...STEADY_BADGE_DAYS.map((n) => ({ id: `steady-${n}`, title: `Steady ${n}`, how: `Practise ${n} days in a row.` })),
  { id: BADGE.welcomeBack, title: 'Welcome back', how: 'Come back and practise after a couple of weeks away.' },
  { id: BADGE.mockPass, title: 'Mock pass', how: 'Pass a mock test.' },
];


/** Name and "how to earn" for any badge id, including unit and grade badges. Unknown ids still get a plain title. */
export function badgeInfo(id: string): BadgeInfo {
  const known = STATIC_BADGES.find((b) => b.id === id);
  if (known) return known;
  if (id.startsWith('unit:')) {
    const [grade, unit] = id.slice(5).split('/');
    const title = grade && unit ? unitTitle(grade as never, unit) : id.slice(5);
    return { id, title: `${title} complete`, how: 'Finish every lesson in the unit.' };
  }
  if (id.startsWith('grade:')) {
    const grade = id.slice(6);
    const title = gradeTitle(grade as never) ?? grade;
    return { id, title: `${title} complete`, how: 'Finish every lesson in the grade.' };
  }
  return { id, title: id, how: '' };
}

/** The badges that can be earned in one go and are listed under "Ways to earn badges", plus the two that depend on content. */
export function waysToEarn(earned: ReadonlySet<string>): BadgeInfo[] {
  const open = STATIC_BADGES.filter((b) => !earned.has(b.id));
  const hasUnit = [...earned].some((e) => e.startsWith('unit:'));
  const hasGrade = [...earned].some((e) => e.startsWith('grade:'));
  if (!hasUnit) open.push({ id: 'unit:*', title: 'Unit complete', how: 'Finish every lesson in a unit. Each unit has its own badge.' });
  if (!hasGrade) open.push({ id: 'grade:*', title: 'Grade complete', how: 'Finish every lesson in a grade. Each grade has its own badge.' });
  return open;
}

export interface BadgeView {
  /** Held before this visit. */
  held: string[];
  /** Every badge earned now: held, plus any the learner's progress has earned since. Never fewer than `held`. */
  earned: string[];
  /** Earned now and not yet held: shown once as new, and saved so they are held from here on. */
  fresh: string[];
}

/** Whether the stored mock results (the text under `MOCK_RESULTS_KEY`) hold a pass or better. */
export function hasMockPass(raw: string | null): boolean {
  if (!raw) return false;
  try {
    const rows: unknown = JSON.parse(raw);
    return Array.isArray(rows) && rows.some((row) => (parseMockAttempt(row)?.band ?? 'not-yet') !== 'not-yet');
  } catch {
    return false;
  }
}

/** Which badges the learner has. The figures behind every rule only go up; held badges are always kept. */
export function buildBadgeView(
  learner: Pick<LearnerInput, 'model'>,
  lessons: readonly LessonMeta[],
  progress: ProgressMap,
  week: Pick<WeekView, 'streak'>,
  mockPassed: boolean,
): BadgeView {
  const held = [...learner.model.totals.badges];
  const path = pathLessons(lessons);
  const course = buildCourse(path);
  const done = (l: LessonMeta) => isDone(progress.get(l.id)?.state ?? 'not-started');
  const completeUnits: string[] = [];
  const completeGrades: string[] = [];
  for (const g of course) {
    let all = g.units.length > 0;
    for (const u of g.units) {
      const complete = u.lessons.length > 0 && u.lessons.every(done);
      if (complete) completeUnits.push(`${g.grade}/${u.id}`);
      else all = false;
    }
    if (all) completeGrades.push(g.grade);
  }
  const totals = learner.model.totals;
  const earned = badgesEarned({
    held,
    lessonsComplete: path.filter(done).length,
    // Nothing to count here: a finished mix is recorded as its badge when it ends (src/mix/finished.ts), so it is in `held`.
    mixesFinished: 0,
    placementDone: totals.placementAt !== null,
    completeUnits,
    completeGrades,
    skillsMastered: Object.values(learner.model.skills).filter((s) => s.masteredAt !== null).length,
    goalWeeksMet: totals.goalWeeksMet,
    bestStreakDays: Math.max(totals.bestStreakDays, week.streak.best),
    mockPassed,
  });
  const heldSet = new Set(held);
  return { held, earned, fresh: earned.filter((b) => !heldSet.has(b)) };
}

