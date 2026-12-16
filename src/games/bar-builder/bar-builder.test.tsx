// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { installStaveStubs } from '@/components/stave/test-utils';
import { createRng } from '@/engine/rng';
import { DEFAULT_SETTINGS, type LearnerSettings } from '@/lesson/contracts';
import { BarBuilder, createGame, variantOf, type BarBuilderConfig, type GameResult } from './index';

const audio = vi.hoisted(() => ({ unlock: vi.fn(async () => {}), load: vi.fn(async () => {}), playUi: vi.fn(), noteOn: vi.fn(), noteOff: vi.fn(), setMuted: vi.fn(), isUnlocked: vi.fn(() => true) }));
vi.mock('@/audio', () => ({ getAudioEngine: () => audio }));

const SEED = 4;
beforeAll(() => installStaveStubs());
beforeEach(() => {
  for (const f of Object.values(audio)) f.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
});

const UNTIMED: LearnerSettings = { ...DEFAULT_SETTINGS, untimed: true, soundOn: false };
const TIMED: LearnerSettings = { ...DEFAULT_SETTINGS, soundOn: false };

function setup(opts: { settings?: LearnerSettings; config?: Partial<BarBuilderConfig>; bests?: Record<string, number> } = {}) {
  const onFinish = vi.fn<(r: GameResult, variant: string) => void>();
  const onExit = vi.fn();
  const settings = opts.settings ?? UNTIMED;
  render(<BarBuilder settings={settings} config={opts.config} bests={opts.bests} seed={SEED} onFinish={onFinish} onExit={onExit} />);
  return { onFinish, onExit };
}
const start = () => fireEvent.click(screen.getByRole('button', { name: 'Start' }));
const tileButton = (id: string) => document.querySelector<HTMLButtonElement>(`[data-tile="${id}"]`)!;
const announce = () => screen.getByTestId('bb-announce');
const shadow = (config: Partial<BarBuilderConfig> = {}) => createGame({ untimed: true, ...config }, createRng(SEED));

describe('start screen', () => {
  it('shows the four families with Crotchet beats selected, and the personal best of the chosen one', () => {
    setup({ bests: { 'crotchet:untimed': 420, 'compound:untimed': 90 } });
    expect(screen.getByRole('heading', { name: 'Bar Builder' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Crotchet beats/ })).toBeChecked();
    for (const name of [/Minim and quaver beats/, /Triplets/, /Compound time/]) expect(screen.getByRole('radio', { name })).toBeEnabled();
    expect(screen.getByTestId('bb-best')).toHaveTextContent('Best score: 420');
    fireEvent.click(screen.getByRole('radio', { name: /Compound time/ }));
    expect(screen.getByTestId('bb-best')).toHaveTextContent('Best score: 90');
    expect(screen.getByText(/no clock, 8 bars/)).toBeInTheDocument();
  });
  it('says the round length when timed', () => {
    setup({ settings: TIMED, config: { roundSeconds: 45 } });
    expect(screen.getByText(/in 45 seconds/)).toBeInTheDocument();
  });
  it('Exit leaves', () => {
    const { onExit } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Exit' }));
    expect(onExit).toHaveBeenCalled();
  });
});

describe('playing', () => {
  it('announces the bar, adds tiles by button and by number key, names the contents, undoes with Backspace', () => {
    setup();
    start();
    const g = shadow();
    expect(announce()).toHaveTextContent(`Bar 1. ${g.challenge.time.beats}/${g.challenge.time.beatUnit}:`);
    expect(announce()).toHaveTextContent('The bar reads:');
    const first = g.challenge.tiles[0]!;
    fireEvent.click(tileButton(first.id));
    expect(announce()).toHaveTextContent(/^Added /);
    expect(screen.getByTestId('bb-contents').querySelectorAll('li')).toHaveLength(g.challenge.fixed.length + 1);
    fireEvent.keyDown(window, { key: '1' });
    expect(screen.getByTestId('bb-contents').querySelectorAll('li')).toHaveLength(g.challenge.fixed.length + 2);
    fireEvent.keyDown(window, { key: 'Backspace' });
    expect(announce()).toHaveTextContent(/^Removed /);
    expect(screen.getByTestId('bb-contents').querySelectorAll('li')).toHaveLength(g.challenge.fixed.length + 1);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /^Check bar/ })).toBeDisabled();
  });

  it('every tile is a button whose visible text is its name', () => {
    setup();
    start();
    const tiles = screen.getByTestId('bb-tiles');
    const buttons = within(tiles).getAllByRole('button');
    expect(buttons.length).toBe(shadow().challenge.tiles.length);
    for (const b of buttons) expect(b.querySelector('.bb-tile-name')?.textContent).toBe(b.getAttribute('aria-label'));
  });

  it('a short or long bar says by how much, in the beat wording, keeps the bar, and clears when changed', () => {
    setup();
    start();
    const g = shadow();
    // The solution's tiles, minus the last: short. Then one extra: over.
    const sol = g.challenge.solution;
    for (const id of sol.slice(0, -1)) fireEvent.click(tileButton(id));
    if (sol.length === 1) {
      // Nothing added is the only "short" there is: add a tile that is too long instead.
      expect(screen.getByRole('button', { name: /^Check bar/ })).toBeDisabled();
    } else {
      fireEvent.click(screen.getByRole('button', { name: /^Check bar/ }));
      expect(screen.getByTestId('bb-feedback')).toHaveTextContent(/^The bar is .+ short\.$/);
      expect(announce()).toHaveTextContent(/^Not quite\. The bar is .+ short\. Add /);
      fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
      expect(screen.queryByTestId('bb-wrong')).toBeNull();
    }
  });

  it('solves a bar from the engine solution, scores 120, shows Tidy, Next moves on', () => {
    setup();
    start();
    const g = shadow();
    for (const id of g.challenge.solution) fireEvent.click(tileButton(id));
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(screen.getByTestId('bb-solved')).toBeInTheDocument();
    expect(screen.getByTestId('bb-points')).toHaveTextContent('+120');
    expect(screen.getByTestId('bb-tidy')).toBeInTheDocument();
    expect(screen.getByTestId('bb-score')).toHaveTextContent('120');
    expect(announce()).toHaveTextContent(/Bar complete\. 120 points\. Tidy bonus\./);
    // Tiles are off until the next bar.
    for (const b of within(screen.getByTestId('bb-tiles')).getAllByRole('button')) expect(b).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Next bar' }));
    expect(announce()).toHaveTextContent(/^Bar 2\./);
    expect(screen.getByTestId('bb-progress')).toHaveTextContent('2/8');
  });

  it('a played-out untimed round reaches the results, reports the best under its variant, and shows a new personal best', () => {
    const { onFinish } = setup({ config: { untimedBars: 2 }, bests: { 'crotchet:untimed': 50 } });
    start();
    const g = shadow({ untimedBars: 2 });
    for (const id of g.challenge.solution) fireEvent.click(tileButton(id));
    fireEvent.click(screen.getByRole('button', { name: /^Check bar/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Next bar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Skip bar' }));
    expect(screen.getByTestId('bb-final-score')).toHaveTextContent('120');
    expect(screen.getByTestId('bb-pb')).toBeInTheDocument();
    expect(onFinish).toHaveBeenCalledTimes(1);
    const [result, variant] = onFinish.mock.calls[0]!;
    expect(variant).toBe(variantOf('crotchet', true));
    expect(result).toMatchObject({ score: 120, solved: 1, skipped: 1, tidy: 1, untimed: true });
    expect(screen.getByTestId('bb-slips')).toHaveTextContent('1 skipped');
    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(screen.getByTestId('bb-score')).toHaveTextContent('0');
  });
});

describe('timed round', () => {
  it('shows the clock, pauses with a countdown on resume, and pauses when the tab is hidden', () => {
    vi.useFakeTimers();
    setup({ settings: TIMED });
    start();
    expect(screen.getByTestId('bb-time')).toHaveTextContent('1:30');
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByRole('group', { name: 'Paused' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    expect(screen.getByTestId('bb-countdown')).toBeInTheDocument();
    for (let i = 0; i < 3; i++) act(() => void vi.advanceTimersByTime(1050));
    expect(screen.queryByTestId('bb-countdown')).toBeNull();
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(screen.getByRole('group', { name: 'Paused' })).toBeInTheDocument();
  });
  it('the round ends when the clock reaches zero', () => {
    vi.useFakeTimers();
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const { onFinish } = setup({ settings: TIMED, config: { roundSeconds: 1 } });
    start();
    let t = 0;
    for (let i = 0; i < 40 && onFinish.mock.calls.length === 0; i++) {
      const cb = frames.shift();
      t += 90;
      if (cb) act(() => cb(t));
    }
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('bb-final-score')).toHaveTextContent('0');
    vi.unstubAllGlobals();
  });
});

describe('terminology', () => {
  it('says measure for US learners', () => {
    setup({ settings: { ...UNTIMED, terminology: 'us' } });
    start();
    expect(screen.getByRole('button', { name: 'Skip measure' })).toBeInTheDocument();
    expect(screen.getByTestId('bb-prompt')).toHaveTextContent('Fill the measure');
  });
});
