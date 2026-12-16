import { describe, expect, it } from 'vitest';
import type { LearnerModel, SkillState } from '../mastery/types';
import { emptyTotals } from '../mastery/checkpoint';
import { countLine, summarise } from './summary';
import { item } from './test-util';
import type { SessionRecord } from './types';

const state = (skill: string, over: Partial<SkillState> = {}): SkillState => ({
  skill, halfLifeDays: 4, accuracy: 0.9, lastAt: 0, sessions: 3, lapses: 0, masteredAt: null, source: 'practice', ...over,
});
const model = (skills: SkillState[], xp: number): LearnerModel => ({
  skills: Object.fromEntries(skills.map((s) => [s.skill, s])),
  totals: { ...emptyTotals(), xp },
  settledThrough: 0,
});
const record = (outcomes: SessionRecord['outcomes'], before: SessionRecord['before'], xpBefore = 100): SessionRecord => ({
  startedAt: 0, finishedAt: 1, outcomes, xpBefore, before,
});

describe('summarise', () => {
  const items = [item('a'), item('b'), item('c'), item('d')];

  it('counts how it went and lists skills whose half-life grew', () => {
    const r = record(['first', 'hinted', 'missed', 'dropped'], {
      a: { halfLifeDays: 2, masteredAt: null },
      b: { halfLifeDays: 4, masteredAt: null },
      c: { halfLifeDays: 4, masteredAt: null },
    });
    const s = summarise(items, r, model([state('a', { halfLifeDays: 4 }), state('b', { halfLifeDays: 4 }), state('c', { halfLifeDays: 2 })], 160));
    expect(s.questions).toBe(3);
    expect(s.firstTime).toBe(1);
    expect(s.afterHint).toBe(1);
    expect(s.missed).toBe(1);
    expect(s.stronger.map((x) => x.skill)).toEqual(['a']);
    expect(s.xp).toBe(60);
  });

  it('flags a skill that became mastered in this mix', () => {
    const r = record(['first', null, null, null], { a: { halfLifeDays: 8, masteredAt: null } });
    const s = summarise(items, r, model([state('a', { halfLifeDays: 16, masteredAt: 5 })], 100));
    expect(s.stronger).toEqual([{ skill: 'a', label: 'a', status: 'mastered', newlyMastered: true }]);
  });

  it('a skill the model had not seen counts once it has a session', () => {
    const s = summarise(items, record(['first', null, null, null], {}), model([state('a', { sessions: 1 })], 110));
    expect(s.stronger.map((x) => x.skill)).toEqual(['a']);
  });

  it('never lists a skipped or dropped question\'s skill as stronger, and points dropped skills at their lesson', () => {
    const r = record(['skipped', 'dropped', 'missed', 'first'], { a: { halfLifeDays: 1, masteredAt: null }, b: { halfLifeDays: 1, masteredAt: null } });
    const s = summarise(items, r, model([state('a'), state('b')], 100));
    expect(s.stronger).toEqual([]);
    expect(s.lookAgain).toEqual([{ skill: 'b', label: 'b', lessonId: 'lesson-b' }]);
  });

  it('XP never shows negative, and a level-up is noticed', () => {
    const s = summarise(items, record(['first', null, null, null], {}, 280), model([state('a')], 310));
    expect(s.xp).toBe(30);
    expect(s.levelUp).toBe(true);
    expect(s.level.level).toBe(3);
    expect(summarise(items, record(['first', null, null, null], {}, 500), model([state('a')], 100)).xp).toBe(0);
  });

  it('uses the plain skill label when there is one', () => {
    const s = summarise([item('pitch.treble.lines')], record(['first'], { 'pitch.treble.lines': { halfLifeDays: 1, masteredAt: null } }), model([state('pitch.treble.lines')], 100));
    expect(s.stronger[0]!.label).not.toBe('pitch.treble.lines');
  });
});

describe('countLine', () => {
  it('says plain things, with no score', () => {
    expect(countLine({ questions: 12, firstTime: 9 })).toBe('12 questions. 9 right first time.');
    expect(countLine({ questions: 1, firstTime: 0 })).toBe('1 question.');
  });
});
