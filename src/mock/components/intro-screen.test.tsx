import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { mockConfigSchema } from '../schema';
import { IntroScreen } from './intro-screen';

afterEach(cleanup);

const config = (status?: 'draft' | 'reviewed') =>
  mockConfigSchema.parse({
    schemaVersion: 1,
    id: 'grade-2',
    grade: '2',
    title: 'Grade 2 mock test',
    summary: 'A paper.',
    minutes: 45,
    ...(status ? { status } : {}),
    sections: [
      {
        id: 'rhythm',
        title: 'Rhythm',
        strand: 'rhythm',
        items: [{ kind: 'generated', id: 'a', generator: { id: 'choose-note-value' }, skill: 'rhythm.note-values.quaver' }],
      },
    ],
  });

describe('IntroScreen', () => {
  it('shows a Draft badge for a draft paper', () => {
    render(<IntroScreen config={config('draft')} untimed={false} best={null} questionCount={1} onStart={() => {}} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Grade 2 mock testDraft');
  });

  it('shows no badge when the status is absent or reviewed', () => {
    render(<IntroScreen config={config()} untimed={false} best={null} questionCount={1} onStart={() => {}} />);
    expect(screen.queryByText('Draft')).toBeNull();
    cleanup();
    render(<IntroScreen config={config('reviewed')} untimed={false} best={null} questionCount={1} onStart={() => {}} />);
    expect(screen.queryByText('Draft')).toBeNull();
  });
});
