import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { PROGRESS_KEY } from '@/lesson/progress';
import { skillLabel } from '@/lesson/skills';
import { emptyCheckpoint } from '@/mastery/checkpoint';
import { MASTERY_KEY } from '@/mastery/store';
import type { SkillState } from '@/mastery/types';
import { buildCourse, gradeTitle, toLessonMeta } from '@/progress-view';
import { allLessons, renderPage, resetBrowserState, row, seed } from './test-utils';
import { UnitView } from './unit-view';

const course = buildCourse(allLessons().map(toLessonMeta));
const unit = course.flatMap((g) => g.units).find((u) => u.lessons.length >= 2 && u.lessons[0]!.skills.some((s) => !u.lessons[1]!.skills.includes(s)))!;
const skills = [...new Set(unit.lessons.flatMap((l) => l.skills))];
const first = unit.lessons[0]!;

function seedSkills(mastered: readonly string[]) {
  const now = Date.now();
  const state = (skill: string): SkillState => ({ skill, halfLifeDays: 32, accuracy: 0.95, lastAt: now - 1000, sessions: 4, lapses: 0, masteredAt: now - 1000, source: 'practice' });
  localStorage.setItem(MASTERY_KEY, JSON.stringify({ ...emptyCheckpoint(), settledThrough: now - 500, skills: Object.fromEntries(mastered.map((s) => [s, state(s)])) }));
}
const view = () => renderPage(<UnitView unit={unit} gradeTitle={gradeTitle(unit.grade)!} />);

describe('unit page skills and mastered lessons', () => {
  beforeEach(() => resetBrowserState());

  it('lists each of the unit skills once, with its status word, and links to /progress', async () => {
    view();
    const list = await screen.findByTestId('unit-skills');
    const items = within(list).getAllByRole('listitem');
    expect(items.map((i) => i.getAttribute('data-skill'))).toEqual(skills);
    for (const [i, item] of items.entries()) {
      expect(item).toHaveTextContent(skillLabel(skills[i]!));
      expect(item).toHaveTextContent('Not started');
      expect(within(item).queryByRole('progressbar')).toBeNull();
    }
    expect(screen.getByRole('link', { name: /See all your progress/ })).toHaveAttribute('href', '/progress');
  });

  it('shows strength for started skills and marks a complete lesson as mastered', async () => {
    seed([row(first.id, 'complete')]);
    seedSkills(first.skills);
    view();
    const list = await screen.findByTestId('unit-skills');
    const item = list.querySelector<HTMLElement>(`[data-skill="${first.skills[0]}"]`)!;
    expect(item).toHaveTextContent('Mastered');
    expect(within(item).getByRole('progressbar')).toHaveAttribute('aria-valuetext', 'Mastered');
    const link = screen.getAllByRole('link').find((a) => a.getAttribute('href') === `/lessons/${first.id}` && a.querySelector('[data-state]'))!;
    await waitFor(() => expect(link.querySelector('[data-state]')).toHaveAttribute('data-state', 'mastered'));
    expect(link).toHaveTextContent('Mastered');
    expect(JSON.parse(localStorage.getItem(PROGRESS_KEY)!)[first.id].state).toBe('mastered');
  });
});
