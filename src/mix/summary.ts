/**
 * What the end screen says (docs/mastery-and-retention.md 4.6): a plain count of how it went, which skills got
 * stronger, the XP, and anything to look at again. Pure: it compares the skills recorded when the mix began with
 * the model read after it. There is never a percentage score and never a list of failures (6.5).
 */

import { SKILL_LABELS } from '../lesson/skill-labels';
import { statusOf } from '../mastery/model';
import { levelOf, type LevelView } from '../mastery/motivation';
import type { LearnerModel, MixItem, StatusWord } from '../mastery/types';
import { droppedSkills } from './session';
import type { MixOutcome, SessionRecord } from './types';

export function skillLabel(skill: string): string {
  return SKILL_LABELS[skill] ?? skill;
}

export const STATUS_WORDS: Record<StatusWord, string> = {
  'not-started': 'Not started',
  learning: 'Learning',
  'getting-there': 'Getting there',
  strong: 'Strong',
  mastered: 'Mastered',
};

export interface StrongerSkill {
  skill: string;
  label: string;
  status: StatusWord;
  /** Reached mastered in this mix. */
  newlyMastered: boolean;
}

export interface EndSummary {
  /** Questions answered (not skipped or dropped). */
  questions: number;
  firstTime: number;
  afterHint: number;
  missed: number;
  stronger: StrongerSkill[];
  xp: number;
  level: LevelView;
  levelUp: boolean;
  /** Skills dropped after two wrong in a row, with the lesson that teaches them. */
  lookAgain: { skill: string; label: string; lessonId: string }[];
}

export function summarise(items: readonly MixItem[], record: SessionRecord, model: LearnerModel): EndSummary {
  const count = (o: MixOutcome) => record.outcomes.filter((x) => x === o).length;
  const firstTime = count('first');
  const afterHint = count('hinted');
  const missed = count('missed');

  const stronger: StrongerSkill[] = [];
  const seen = new Set<string>();
  items.forEach((item, i) => {
    const outcome = record.outcomes[i];
    if (seen.has(item.skill) || outcome === null || outcome === 'skipped' || outcome === 'dropped') return;
    seen.add(item.skill);
    const after = model.skills[item.skill];
    const before = record.before[item.skill];
    if (!after) return;
    const newlyMastered = after.masteredAt !== null && (before?.masteredAt ?? null) === null;
    const grew = before === undefined ? after.sessions > 0 : after.halfLifeDays > before.halfLifeDays + 1e-9;
    if (newlyMastered || grew) {
      stronger.push({ skill: item.skill, label: skillLabel(item.skill), status: statusOf(after), newlyMastered });
    }
  });

  const xp = Math.max(0, Math.round(model.totals.xp - record.xpBefore));
  const level = levelOf(model.totals.xp);
  const levelUp = levelOf(record.xpBefore).level < level.level;

  return {
    questions: firstTime + afterHint + missed,
    firstTime,
    afterHint,
    missed,
    stronger,
    xp,
    level,
    levelUp,
    lookAgain: droppedSkills(items, record.outcomes).map((d) => ({ ...d, label: skillLabel(d.skill) })),
  };
}

/** "12 questions. 9 right first time." Plain words, no score. */
export function countLine(s: Pick<EndSummary, 'questions' | 'firstTime'>): string {
  const q = `${s.questions} ${s.questions === 1 ? 'question' : 'questions'}.`;
  return s.firstTime > 0 ? `${q} ${s.firstTime} right first time.` : q;
}
