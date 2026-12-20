// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { installStaveStubs } from '@/components/stave/test-utils';
import { createRng } from '@/engine/rng';
import { DEFAULT_SETTINGS, type LearnerSettings } from '@/lesson/contracts';
import { createGame, SpotTheError, variantOf, type GameResult, type SpotConfig } from './index';
import { captionOf } from './text';

const audio = vi.hoisted(() => ({ unlock: vi.fn(async () => {}), load: vi.fn(async () => {}), playUi: vi.fn(), noteOn: vi.fn(), noteOff: vi.fn(), setMuted: vi.fn(), isUnlocked: vi.fn(() => true) }));
vi.mock('@/audio', () => ({ getAudioEngine: () => audio }));

const SEED = 4;
beforeAll(() => installStaveStubs());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const UNTIMED: LearnerSettings = { ...DEFAULT_SETTINGS, untimed: true, soundOn: false };
const TIMED: LearnerSettings = { ...DEFAULT_SETTINGS, soundOn: false };

function setup(opts: { settings?: LearnerSettings; config?: Partial<SpotConfig>; bests?: Record<string, number> } = {}) {
  const onFinish = vi.fn<(r: GameResult, variant: string) => void>();
  const onExit = vi.fn();
  render(<SpotTheError settings={opts.settings ?? UNTIMED} config={opts.config} bests={opts.bests} seed={SEED} onFinish={onFinish} onExit={onExit} />);
  return { onFinish, onExit };
}
const start = () => fireEvent.click(screen.getByRole('button', { name: 'Start' }));

describe('start screen', () => {
  it('lists the three decks, Grade 1 chosen, with the best of the chosen deck', () => {
    setup({ bests: { 'grade-1:untimed': 120, 'grade-3:untimed': 40 } });
    expect(screen.getByRole('heading', { name: 'Spot the Error' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Grade 1/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /Grade 2/ })).toBeEnabled();
    expect(screen.getByTestId('se-best')).toHaveTextContent('Best score: 120');
    fireEvent.click(screen.getByRole('radio', { name: /Grade 3/ }));
    expect(screen.getByTestId('se-best')).toHaveTextContent('Best score: 40');
    expect(screen.getByText(/no clock, 10 passages/)).toBeInTheDocument();
  });
  it('says the time on the bar when timed', () => {
    setup({ settings: TIMED });
    expect(screen.getByText(/30 seconds at first, down to 16/)).toBeInTheDocument();
  });
  it('Exit leaves; the variant is the deck and the timing', () => {
    const { onExit } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Exit' }));
    expect(onExit).toHaveBeenCalled();
    expect(variantOf('grade-2', true)).toBe('grade-2:untimed');
  });
});

describe('playing', () => {
  it('announces the first passage and its caption, and shows no mistake until asked', () => {
    setup();
    start();
    const g = createGame({ untimed: true }, createRng(SEED));
    expect(screen.getByTestId('se-announce')).toHaveTextContent(`Passage 1 of 10. ${captionOf(g.item, 'uk')}`);
    expect(screen.getByTestId('se-caption')).toHaveTextContent(captionOf(g.item, 'uk'));
    expect(screen.getByTestId('se-progress')).toHaveTextContent('1/10');
    expect(screen.queryByTestId('se-result')).toBeNull();
  });

  it('Show me explains the mistake, counts it missed, and Next moves on; the round ends in results with the best kept', () => {
    const { onFinish } = setup({ config: { passages: 2 } });
    start();
    fireEvent.click(screen.getByRole('button', { name: 'Show me' }));
    expect(screen.getByTestId('se-result')).toHaveTextContent(/The mistake was in/);
    expect(screen.getByTestId('se-explain').textContent!.length).toBeGreaterThan(20);
    expect(screen.getByTestId('se-announce')).toHaveTextContent('The mistake was in');
    fireEvent.click(screen.getByTestId('se-next'));
    expect(screen.getByTestId('se-progress')).toHaveTextContent('2/2');
    fireEvent.click(screen.getByRole('button', { name: 'Show me' }));
    fireEvent.click(screen.getByRole('button', { name: 'See results' }));
    expect(screen.getByTestId('se-final-score')).toHaveTextContent('0');
    expect(screen.getByTestId('se-slips')).toBeInTheDocument();
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish.mock.calls[0]![1]).toBe('grade-1:untimed');
  });

  it('a timed passage runs out on the clock and says so', () => {
    vi.useFakeTimers();
    setup({ settings: TIMED, config: { passageMs: 2000 } });
    start();
    expect(screen.getByTestId('se-time')).toBeInTheDocument();
    act(() => {
      for (let i = 0; i < 40; i += 1) vi.advanceTimersByTime(100);
    });
    expect(screen.getByTestId('se-result')).toHaveTextContent(/Time is up/);
  });

  it('pausing hides the music; Resume counts down', () => {
    vi.useFakeTimers();
    setup({ settings: TIMED });
    start();
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByRole('group', { name: 'Paused' })).toBeInTheDocument();
    expect(screen.queryByTestId('se-exhibit')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    expect(screen.getByTestId('se-countdown')).toBeInTheDocument();
    for (let i = 0; i < 3; i += 1) {
      act(() => {
        vi.advanceTimersByTime(1000);
      });
    }
    expect(screen.getByTestId('se-exhibit')).toBeInTheDocument();
  });
});
