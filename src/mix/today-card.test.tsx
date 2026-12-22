import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TodayCard } from './today-card';
import type { TodayCardProps } from './today-view';

const NEXT = { title: 'Rests and silence', href: '/lessons/g1-rests' };
const cases: [string, TodayCardProps][] = [
  ['ready', { state: 'ready', minutes: 5, chips: [{ kind: 'due', count: 4, label: '4 reviews' }, { kind: 'fixup', count: 2, label: '2 fix-ups' }], startHref: '/mix' }],
  ['in-progress', { state: 'in-progress', done: 5, total: 12, startHref: '/mix' }],
  ['all-caught-up', { state: 'all-caught-up', next: NEXT, warmupHref: '/mix?mode=quick-warmup' }],
  ['nothing-available', { state: 'nothing-available', next: NEXT }],
  ['new-learner', { state: 'new-learner', next: null }],
  ['done', { state: 'done', anotherHref: '/mix?mode=another-round' }],
];

describe('TodayCard', () => {
  it.each(cases)('%s: one labelled section with a heading', (state, props) => {
    render(<TodayCard {...props} />);
    const card = screen.getByTestId('today-card');
    expect(card).toHaveAttribute('data-state', state);
    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument();
    expect(card).toHaveAccessibleName();
  });

  it('ready: the chips are words, and the start button goes to /mix', () => {
    render(<TodayCard {...cases[0]![1]} />);
    expect(screen.getByText('About 5 minutes')).toBeInTheDocument();
    expect(screen.getByText('4 reviews')).toBeInTheDocument();
    expect(screen.getByText('2 fix-ups')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start mix' })).toHaveAttribute('href', '/mix');
  });

  it('in progress: says how far in words and offers Continue', () => {
    render(<TodayCard {...cases[1]![1]} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '5 of 12 questions done');
    expect(screen.getByText('5 of 12 questions done')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Continue mix' })).toHaveAttribute('href', '/mix');
  });

  it('caught up: nothing is overdue, the next lesson leads and a warm-up is offered', () => {
    render(<TodayCard {...cases[2]![1]} />);
    expect(screen.getByText('All caught up')).toBeInTheDocument();
    expect(screen.getByText('Nothing to review today.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Next lesson: Rests and silence/ })).toHaveAttribute('href', NEXT.href);
    expect(screen.getByRole('link', { name: 'Quick warm-up (2 minutes)' })).toHaveAttribute('href', '/mix?mode=quick-warmup');
  });

  it('caught up on a page that already offers the next lesson: only the warm-up', () => {
    render(<TodayCard {...cases[2]![1]} hideNext />);
    expect(screen.queryByRole('link', { name: /Next lesson/ })).toBeNull();
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Quick warm-up (2 minutes)' })).toBeInTheDocument();
  });

  it('caught up with no warm-up and no next lesson has no buttons', () => {
    render(<TodayCard state="all-caught-up" next={null} warmupHref={null} />);
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('done: a calm line and a small Another round', () => {
    render(<TodayCard {...cases[5]![1]} />);
    expect(screen.getByText('Done for today')).toBeInTheDocument();
    expect(screen.getByText('A new mix tomorrow.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Another round' })).toHaveAttribute('href', '/mix?mode=another-round');
  });

  it('never shows a count of overdue items or a score', () => {
    for (const [, props] of cases) {
      const { container, unmount } = render(<TodayCard {...props} />);
      expect(container.textContent).not.toMatch(/overdue|behind|%|score/i);
      unmount();
    }
  });
});
