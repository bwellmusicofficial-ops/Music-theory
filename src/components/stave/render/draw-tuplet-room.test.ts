// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from 'vitest';
import type { Passage, ScoreEvent } from '@/engine/types';
import { TUPLET_INK } from '../constants';
import { bar, engines, note, passage } from '../fixtures';
import { installStaveStubs } from '../test-utils';
import { loadVexFlow } from '../vexflow-loader';
import { draw } from './draw';

beforeAll(() => installStaveStubs());

const T3 = { actual: 3, normal: 2 } as const;
const tq = (pitch: string): ScoreEvent => ({ kind: 'note', pitches: [engines.pitch.parsePitch(pitch)], duration: { value: 'quaver', dots: 0, tuplet: T3 } });
const tr: ScoreEvent = { kind: 'rest', duration: { value: 'quaver', dots: 0, tuplet: T3 } };

async function system(p: Passage) {
  const vf = await loadVexFlow();
  const host = document.createElement('div');
  document.body.appendChild(host);
  const out = draw({
    vf, host, engines, passage: p, uid: 'tr', scale: 1.25, availablePx: 390, edit: false,
    editableBars: p.bars.map(() => false), range: { min: -6, max: 14 },
    show: { clef: true, keySignature: true, timeSignature: true, finalBarline: true },
  });
  return { host, out };
}

/** Height (from the top of the drawing) of every visible bracket line; the number needs about TUPLET_INK above it. */
function bracketTops(host: HTMLElement): number[] {
  return [...host.querySelectorAll('.vf-tuplet rect:not([opacity])')].map((r) => Number(r.getAttribute('y')));
}

describe('room for tuplet brackets above the first system', () => {
  const time = { beats: 2, unit: 4 } as const;
  const down = passage([bar(tr, tq('B4'), tq('B4'), tq('B4'), tq('B4'), tr)], time);
  const plain = passage([bar(note('B4', 'quaver'), note('B4', 'quaver'), note('B4', 'quaver'), note('B4', 'quaver')), bar()], time);

  it('a stems-down bracketed group (rests and B4) is drawn wholly inside the drawing', async () => {
    const { host, out } = await system(down);
    const tops = bracketTops(host);
    expect(tops.length).toBeGreaterThan(0);
    expect(Math.min(...tops)).toBeGreaterThanOrEqual(TUPLET_INK);
    expect(out.model.systems[0].height).toBeGreaterThan(0);
  });

  it('a stems-up bracket over high notes is drawn wholly inside the drawing', async () => {
    const { host } = await system(passage([bar(tq('A5'), tq('G5'), tq('A5'), note('C4', 'crotchet'))], time));
    expect(Math.min(...bracketTops(host))).toBeGreaterThanOrEqual(TUPLET_INK);
  });

  it('reserves more height than the same notes without tuplets', async () => {
    const withT = await system(down);
    const without = await system(passage([bar(note('B4', 'quaver'), note('B4', 'quaver'), note('B4', 'quaver'), note('B4', 'quaver'))], time));
    expect(withT.out.model.systems[0].height).toBeGreaterThan(without.out.model.systems[0].height);
    expect(withT.out.model.systems[0].bottomLineY).toBeGreaterThan(without.out.model.systems[0].bottomLineY);
  });

  it('a passage without tuplets keeps its original size', async () => {
    const { out } = await system(plain);
    expect({ h: out.model.height, w: out.model.width, sys: out.model.systems.map((s) => [s.height, s.bottomLineY]) }).toEqual(NO_TUPLET_SIZE);
  });
});

/** Recorded from the code before the tuplet-room change: drawings without tuplets must not move. */
const NO_TUPLET_SIZE = { h: 88, w: 312, sys: [[88, 64]] };
