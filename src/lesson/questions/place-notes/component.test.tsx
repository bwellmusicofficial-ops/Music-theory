import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { installStaveStubs } from '@/components/stave/test-utils';
import type { MarkResult } from '@/lesson/contracts';
import { PlaceNotes } from './component';
import { mark } from './mark';
import { answer, chord, P, scale } from './test-helpers';
import type { PlaceNotesAnswer, PlaceNotesPayload } from './types';

vi.mock('@/audio', () => ({
  getAudioEngine: () => ({ noteOn: vi.fn(), noteOff: vi.fn(), isUnlocked: () => true, unlock: async () => {}, load: async () => {} }),
}));

beforeAll(() => installStaveStubs());
afterEach(cleanup);

function renderQuestion(payload: PlaceNotesPayload, over: Partial<{ locked: boolean; result: MarkResult | null; initialAnswer: PlaceNotesAnswer; hideCheck: boolean }> = {}) {
  const onAnswer = vi.fn<(a: PlaceNotesAnswer) => void>();
  const onAnswerChange = vi.fn<(a: PlaceNotesAnswer | null) => void>();
  const props = { payload, terminology: 'uk' as const, locked: false, result: null, onAnswer, onAnswerChange, ...over };
  const view = render(<PlaceNotes {...props} />);
  const again = (next: Partial<typeof props>) => view.rerender(<PlaceNotes {...props} {...next} />);
  return { ...view, onAnswer, onAnswerChange, rerender: again };
}

const surface = () => screen.getByTestId('stave-surface');
const key = (k: string, extra: object = {}) => fireEvent.keyDown(surface(), { key: k, ...extra });
const check = () => screen.getByRole('button', { name: 'Check' });
const count = () => screen.getByTestId('place-notes-count').textContent;
async function ready() {
  await waitFor(() => expect(screen.getAllByTestId('blank-column').length).toBeGreaterThan(0));
}

/** Writes the blanks with the keyboard: a letter, then Up or Down until the live region reports the wanted octave. */
function write(letter: string, sign?: string) {
  key(letter);
  if (sign) key(sign);
}

describe('place-notes component', () => {
  it('draws the stave with its blanks, says none are written, and Check waits for every blank', async () => {
    renderQuestion(scale);
    await ready();
    expect(screen.getAllByTestId('blank-column')).toHaveLength(2);
    expect(count()).toBe('0 of 2 notes written.');
    expect(check()).toBeDisabled();
    expect(screen.getByRole('toolbar', { name: /note tools/i })).toBeInTheDocument();
  });

  it('writing every blank enables Check and commits the written pitches with their signs', async () => {
    const { onAnswer, onAnswerChange } = renderQuestion(scale);
    await ready();
    write('C');
    expect(count()).toBe('1 of 2 notes written.');
    expect(onAnswerChange).not.toHaveBeenCalled();
    key('ArrowRight');
    write('G', '+');
    expect(count()).toBe('2 of 2 notes written.');
    await waitFor(() => expect(check()).toBeEnabled());
    expect(onAnswerChange).toHaveBeenLastCalledWith({ notes: [{ pitch: P('C5'), sign: null }, { pitch: P('G#5'), sign: 1 }] });
    await userEvent.click(check());
    expect(onAnswer).toHaveBeenCalledTimes(1);
    const sent = onAnswer.mock.calls[0]![0];
    expect(mark(scale, sent)).toEqual({ correct: true, score: 1 });
  });

  it('clearing a blank reports null again', async () => {
    const { onAnswerChange } = renderQuestion(scale, { initialAnswer: answer([P('C5')], [P('G#5'), 1]) });
    await ready();
    expect(check()).toBeEnabled();
    expect(onAnswerChange).not.toHaveBeenCalled();
    key('Backspace');
    await waitFor(() => expect(onAnswerChange).toHaveBeenLastCalledWith(null));
    expect(check()).toBeDisabled();
  });

  it('restores an earlier answer, and ignores one of the wrong length', async () => {
    const first = renderQuestion(scale, { initialAnswer: answer([P('C5')], [P('G#5'), 1]) });
    await ready();
    expect(count()).toBe('2 of 2 notes written.');
    first.unmount();
    renderQuestion(scale, { initialAnswer: answer([P('C5')]) });
    await ready();
    expect(count()).toBe('0 of 2 notes written.');
  });

  it('a chord blank takes one head and answers with its pitch', async () => {
    const { onAnswer } = renderQuestion(chord);
    await ready();
    write('G', '+');
    await waitFor(() => expect(check()).toBeEnabled());
    await userEvent.click(check());
    const sent = onAnswer.mock.calls[0]![0];
    expect(sent.notes).toHaveLength(1);
    expect(sent.notes[0]!.pitch.letter).toBe('G');
    expect(sent.notes[0]!.sign).toBe(1);
  });

  it('hideCheck leaves the Check button out', async () => {
    renderQuestion(scale, { hideCheck: true });
    await ready();
    expect(screen.queryByRole('button', { name: 'Check' })).toBeNull();
  });

  it('shows a source stave first when one is given, with no blanks of its own', async () => {
    renderQuestion({ ...scale, source: { passage: scale.passage } });
    await ready();
    expect(screen.getAllByRole('img').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('blank-column')).toHaveLength(2);
  });

  describe('after the result', () => {
    const wrong = answer([P('D5')], [P('G#5'), 1]);

    it('marks each note right or wrong on the stave, hides the note tools and the Check button state, and ignores edits', async () => {
      const result = mark(scale, wrong);
      const { container, onAnswerChange } = renderQuestion(scale, { initialAnswer: wrong, result, locked: true });
      await ready();
      await waitFor(() => expect(container.querySelector('.mtn-ev--wrong')).toBeTruthy());
      expect(container.querySelector('.mtn-ev--correct')).toBeTruthy();
      expect(check()).toBeDisabled();
      expect(count()).toBe('Your notes are marked on the stave.');
      expect(screen.getByTestId('place-notes-work').dataset.checked).toBe('true');
      key('C');
      key('Backspace');
      key('ArrowUp');
      fireEvent.pointerDown(surface(), { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 10, clientY: 10 });
      expect(onAnswerChange).not.toHaveBeenCalled();
      expect(count()).toBe('Your notes are marked on the stave.');
    });

    it('the description reads the marks, so a screen reader hears them', async () => {
      const result = mark(scale, wrong);
      const { container } = renderQuestion(scale, { initialAnswer: wrong, result, locked: true });
      await ready();
      await waitFor(() => expect(container.querySelector('.mtn-stave__sr')?.textContent).toMatch(/marked wrong/));
      expect(container.querySelector('.mtn-stave__sr')!.textContent).toMatch(/marked correct/);
    });

    it('a right answer is marked right everywhere', async () => {
      const right = answer([P('C5')], [P('G#5'), 1]);
      const { container } = renderQuestion(scale, { initialAnswer: right, result: mark(scale, right), locked: true });
      await ready();
      await waitFor(() => expect(container.querySelectorAll('.mtn-ev--correct').length).toBeGreaterThan(0));
      expect(container.querySelector('.mtn-ev--wrong')).toBeNull();
    });
  });
});
