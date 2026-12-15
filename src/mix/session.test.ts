import { describe, expect, it } from 'vitest';
import { createSession, droppedSkills, firstUnsettled, isFinished, progressOf, questionNumber, reduceSession, totalQuestions, wrongStreak, type SessionAction, type SessionState } from './session';
import { item, RIGHT, WRONG } from './test-util';

const play = (s: SessionState, ...actions: SessionAction[]) => actions.reduce(reduceSession, s);
const ans = (r: typeof RIGHT, now = 1000): SessionAction => ({ type: 'ANSWER', result: r, now });
const go = (now = 2000): SessionAction => ({ type: 'CONTINUE', now });

describe('practice rules', () => {
  it('right first time: one event, then the next question', () => {
    const s0 = createSession([item('a'), item('b')], 0);
    const s1 = play(s0, ans(RIGHT, 5000));
    expect(s1.run.phase).toBe('feedback');
    expect(s1.outcomes).toEqual(['first', null]);
    expect(s1.events).toHaveLength(1);
    expect(s1.events[0]).toMatchObject({ lessonId: 'lesson-a', step: 'practice', questionId: 'a-q', skill: 'a', type: 'multiple-choice', correct: true, score: 1, msTaken: 5000 });
    const s2 = play(s1, go());
    expect(s2.position).toBe(1);
    expect(s2.run.phase).toBe('answering');
    expect(s2.run.attempt).toBe(1);
  });

  it('a first wrong answer with a hint gives a second attempt; right then counts as hinted; both are recorded', () => {
    const s = play(createSession([item('a'), item('b')], 0), ans(WRONG), go(), ans(RIGHT, 9000));
    expect(s.events.map((e) => e.correct)).toEqual([false, true]);
    expect(s.events[0]!.questionId).toBe(s.events[1]!.questionId);
    expect(s.outcomes[0]).toBe('hinted');
  });

  it('wrong twice is missed', () => {
    const s = play(createSession([item('a'), item('b')], 0), ans(WRONG), go(), ans(WRONG));
    expect(s.outcomes[0]).toBe('missed');
    expect(s.events).toHaveLength(2);
  });

  it('a question without a hint gets no second attempt', () => {
    const s = play(createSession([item('a', { hint: false }), item('b')], 0), ans(WRONG));
    expect(s.outcomes[0]).toBe('missed');
    expect(s.run.outcome).toBe('wrong');
    expect(play(s, go()).position).toBe(1);
  });

  it('records the seed of a generated question, and none for an authored one', () => {
    const s = play(createSession([item('a', { seed: 77 }), item('b')], 0), ans(RIGHT), go(), ans(RIGHT));
    expect(s.events[0]!.seed).toBe(77);
    expect('seed' in s.events[1]!).toBe(false);
  });

  it('ignores an answer while feedback shows, and Continue before an answer', () => {
    const s0 = createSession([item('a'), item('b')], 0);
    expect(reduceSession(s0, go())).toBe(s0);
    const s1 = reduceSession(s0, ans(RIGHT));
    expect(reduceSession(s1, ans(WRONG))).toBe(s1);
  });

  it('the mix ends after the last question and the end time is set', () => {
    const s = play(createSession([item('a')], 0), ans(RIGHT), go(7000));
    expect(isFinished(s)).toBe(true);
    expect(s.finishedAt).toBe(7000);
    expect(reduceSession(s, ans(RIGHT))).toBe(s);
  });

  it('a skipped question gives no event', () => {
    const s = play(createSession([item('a'), item('b')], 0), { type: 'SKIP', now: 10 });
    expect(s.events).toHaveLength(0);
    expect(s.outcomes[0]).toBe('skipped');
    expect(s.position).toBe(1);
  });
});

describe('two wrong in a row on one skill (4.4)', () => {
  const items = [item('a', { id: 'a1' }), item('b'), item('a', { id: 'a2' }), item('c'), item('a', { id: 'a3' })];

  it('drops that skill\'s remaining questions and keeps the others', () => {
    const s = play(createSession(items, 0), ans(WRONG), go(), ans(WRONG), go(), /* b */ ans(RIGHT), go(), /* a2 */ ans(WRONG), go(), ans(WRONG));
    expect(s.outcomes).toEqual(['missed', 'first', 'missed', null, 'dropped']);
    expect(wrongStreak(items, s.outcomes, 'a')).toBe(2);
    const s2 = play(s, go());
    expect(s2.position).toBe(3);
    const s3 = play(s2, ans(RIGHT), go());
    expect(isFinished(s3)).toBe(true);
    expect(totalQuestions(s3)).toBe(4);
    expect(droppedSkills(items, s3.outcomes)).toEqual([{ skill: 'a', lessonId: 'lesson-a' }]);
  });

  it('a right answer in between resets the run', () => {
    const s = play(createSession(items, 0), ans(WRONG), go(), ans(WRONG), go(), ans(RIGHT), go(), ans(RIGHT), go(), ans(RIGHT), go(), ans(WRONG), go(), ans(WRONG));
    expect(s.outcomes).toEqual(['missed', 'first', 'first', 'first', 'missed']);
  });

  it('a hinted answer (wrong then right) is not a wrong', () => {
    const s = play(createSession(items, 0), ans(WRONG), go(), ans(RIGHT), go(), ans(RIGHT), go(), ans(WRONG), go(), ans(RIGHT));
    expect(s.outcomes.includes('dropped')).toBe(false);
  });
});

describe('resuming and progress', () => {
  it('starts at the first question not yet settled and does not ask settled ones again', () => {
    const items = [item('a'), item('b'), item('c')];
    const s = createSession(items, 0, ['first', 'dropped', null]);
    expect(s.position).toBe(2);
    expect(firstUnsettled(s.outcomes)).toBe(2);
    expect(s.finishedAt).toBeNull();
  });

  it('a saved mix that is all settled is finished, with its saved end time', () => {
    const s = createSession([item('a')], 99, ['first'], 50);
    expect(isFinished(s)).toBe(true);
    expect(s.finishedAt).toBe(50);
  });

  it('ignores saved outcomes of the wrong length', () => {
    expect(createSession([item('a'), item('b')], 0, ['first']).position).toBe(0);
  });

  it('numbers questions among those still in the mix', () => {
    const s = createSession([item('a'), item('b'), item('c')], 0, ['first', 'dropped', null]);
    expect(questionNumber(s)).toBe(2);
    expect(totalQuestions(s)).toBe(2);
    expect(progressOf(s)).toBe(0.5);
  });
});
