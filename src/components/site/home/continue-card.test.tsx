import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { allLessons } from '@/components/site/test-utils';
import { toLessonMeta, type NextLesson } from '@/progress-view';
import { ContinueCard } from './continue-card';

afterEach(cleanup);

const lesson = toLessonMeta(allLessons()[0]!);
const next = { lesson, state: 'not-started', fraction: 0, resumeStep: null } as unknown as NextLesson;

describe('ContinueCard', () => {
  it('says "Up next" normally and "After your mix" while reviews are piling up, keeping the lesson link either way', () => {
    const { rerender } = render(<ContinueCard next={next} terminology="uk" />);
    expect(screen.getByText('Up next')).toBeInTheDocument();
    rerender(<ContinueCard next={next} terminology="uk" afterMix />);
    expect(screen.getByText('After your mix')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Start lesson/ })).toHaveAttribute('href', `/lessons/${lesson.id}`);
  });
});
