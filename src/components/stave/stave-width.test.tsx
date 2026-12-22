// @vitest-environment jsdom
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { bar, note, passage } from './fixtures';
import { getStaveLayout } from './layout-registry';
import { Stave } from './stave';
import { installStaveStubs, rect } from './test-utils';

/** A stave in a shrink-to-fit box (an answer option) is exactly as wide as its own drawing. */
let rootWidth = 0;
const observers: (() => void)[] = [];

beforeAll(() => {
  installStaveStubs();
  const stubbed = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function (this: Element) {
    return this.classList.contains('mtn-stave') ? rect(0, 0, rootWidth, 100) : stubbed.call(this);
  };
  globalThis.ResizeObserver = class {
    constructor(cb: ResizeObserverCallback) {
      observers.push(() => cb([], this as unknown as ResizeObserver));
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(() => {
  cleanup();
  observers.length = 0;
});

async function resize(width: number) {
  rootWidth = width;
  await act(async () => {
    observers.forEach((fire) => fire());
    await new Promise((r) => setTimeout(r, 50));
  });
}

async function setup() {
  rootWidth = 90; // narrower than the music, so the drawing is fitted to the box
  const view = render(<Stave mode="read" passage={passage([bar(note('C4'), note('E4'), note('G4'), note('C5'))])} ariaLabel="Music" size="sm" />);
  await waitFor(() => expect(view.container.querySelector('.mtn-stave__notation > svg')).toBeTruthy());
  const svg = () => view.container.querySelector('.mtn-stave__notation > svg')!;
  const drawnWidth = () => {
    const m = getStaveLayout(view.container.querySelector<HTMLElement>('.mtn-stave__canvas')!)!;
    return m.width * m.scale;
  };
  return { svg, drawnWidth };
}

describe('stave width', () => {
  it('does not redraw when its box is only hugging the drawing', async () => {
    const { svg, drawnWidth } = await setup();
    await resize(400);
    const first = svg();
    for (let i = 0; i < 3; i++) await resize(Math.floor(drawnWidth()));
    expect(svg()).toBe(first);
  });

  it('still redraws when the box really gets narrower', async () => {
    const { svg, drawnWidth } = await setup();
    await resize(400);
    const first = svg();
    await resize(Math.floor(drawnWidth()) - 30);
    expect(svg()).not.toBe(first);
  });
});
