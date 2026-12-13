// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from 'vitest';
import type { Passage } from '@/engine/types';
import { bar, note, passage } from '../fixtures';
import { installStaveStubs } from '../test-utils';
import { loadVexFlow } from '../vexflow-loader';
import { draw } from './draw';
import { engines } from '../fixtures';

beforeAll(() => installStaveStubs());

async function render(p: Passage) {
  const vf = await loadVexFlow();
  const host = document.createElement('div');
  document.body.appendChild(host);
  const out = draw({
    vf, host, engines, passage: p, uid: 'sl', scale: 1.25, availablePx: 390, edit: false,
    editableBars: p.bars.map(() => false), range: { min: -6, max: 14 },
    show: { clef: true, keySignature: true, timeSignature: true, finalBarline: true },
  });
  return { host, out };
}

/** Top and bottom of the real curve: the extreme of each cubic piece of every slur or tie path. */
function inkRange(host: HTMLElement, sel: string): { top: number; bottom: number } | null {
  let top = Infinity;
  let bottom = -Infinity;
  for (const path of host.querySelectorAll(`${sel} path`)) {
    const nums = (path.getAttribute('d') ?? '').match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
    // M x y C x1 y1 x2 y2 x y C ...
    let cur: [number, number] = [nums[0], nums[1]];
    for (let i = 2; i + 5 < nums.length + 0; i += 6) {
      const [y0, y1, y2, y3] = [cur[1], nums[i + 1], nums[i + 3], nums[i + 5]];
      for (let k = 0; k <= 40; k++) {
        const t = k / 40, u = 1 - t;
        const y = u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3;
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
      cur = [nums[i + 4], nums[i + 5]];
    }
  }
  return Number.isFinite(top) ? { top, bottom } : null;
}

const fourOf = (names: string[], dots = true) => bar(...names.map((x) => note(x, 'crotchet', dots ? { articulations: ['staccato'] } : {})));
const slurOver = (bars: ReturnType<typeof bar>[], last = bars.length - 1): Passage => ({
  ...passage(bars),
  expression: { slurs: [{ from: { bar: 0, event: 0 }, to: { bar: last, event: 3 } }] },
});

/** Every drawn curve must lie between the top and the bottom of the whole drawing (all systems). */
function expectInside(host: HTMLElement, sel: string, height: number) {
  const r = inkRange(host, sel);
  expect(r, sel).not.toBeNull();
  expect(r!.top).toBeGreaterThanOrEqual(0);
  expect(r!.bottom).toBeLessThanOrEqual(height);
}

describe('room for slurs and ties', () => {
  it('a long slur over stems-down notes in the first system is not clipped at the top', async () => {
    for (const set of [['G4', 'B4', 'D5', 'B4'], ['B4', 'C5', 'D5', 'E5'], ['B4', 'B4', 'B4', 'B4']]) {
      for (const nb of [1, 2, 3]) for (const dots of [false, true]) {
        const { host, out } = await render(slurOver(Array.from({ length: nb }, () => fourOf(set, dots))));
        expectInside(host, '.mtn-slur', out.model.height);
      }
    }
  });

  it('a slur below stems-up low notes is not clipped at the bottom', async () => {
    for (const set of [['C4', 'D4', 'E4', 'D4'], ['A3', 'C4', 'E4', 'C4']]) {
      for (const nb of [1, 2, 3]) for (const dots of [false, true]) {
        const { host, out } = await render(slurOver(Array.from({ length: nb }, () => fourOf(set, dots))));
        expectInside(host, '.mtn-slur', out.model.height);
      }
    }
  });

  it('ties over stems-down notes and under stems-up low notes stay inside the drawing', async () => {
    const hi = await render(passage([bar(note('B4', 'minim', { tieToNext: true }), note('B4', 'minim')), bar(note('D5', 'minim', { tieToNext: true }), note('D5', 'minim'))]));
    expectInside(hi.host, '.vf-stavetie', hi.out.model.height);
    const lo = await render(passage([bar(note('C4', 'minim', { tieToNext: true }), note('C4', 'minim')), bar(note('A3', 'minim', { tieToNext: true }), note('A3', 'minim'))]));
    expectInside(lo.host, '.vf-stavetie', lo.out.model.height);
  });

  it('a tie or slur only ever adds room: the same notes drawn without them are never taller', async () => {
    const plain = await render(passage([fourOf(['G4', 'B4', 'D5', 'B4']), fourOf(['G4', 'B4', 'D5', 'B4'])]));
    const slurred = await render(slurOver([fourOf(['G4', 'B4', 'D5', 'B4']), fourOf(['G4', 'B4', 'D5', 'B4'])]));
    expect(slurred.out.model.height).toBeGreaterThan(plain.out.model.height);
  });

  it('a passage without slurs or ties keeps its recorded size', async () => {
    const { out } = await render(passage([fourOf(['G4', 'B4', 'D5', 'B4']), fourOf(['C4', 'E4', 'G4', 'E4'])]));
    expect({ h: out.model.height, w: out.model.width, sys: out.model.systems.map((s) => [s.height, s.bottomLineY]) }).toEqual(NO_CURVE_SIZE);
  });
});

/** Recorded from the code before the slur-room change: drawings without slurs or ties must not move. */
const NO_CURVE_SIZE = { h: 113, w: 312, sys: [[113, 69]] };
