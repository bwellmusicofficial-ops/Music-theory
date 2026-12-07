import { describe, expect, it } from 'vitest';
import type { Articulation, Passage } from '../types';
import { expression } from './index';
import { passage, ref, withEvents } from './test-helpers';

const arts = (...a: Articulation[]) => ({ articulations: a });

describe('expression.semiStaccato', () => {
  it('is all false with no markings', () => {
    expect(expression.semiStaccato(passage(['c c c c', 'm m']))).toEqual([
      [false, false, false, false],
      [false, false],
    ]);
  });

  it('staccato with tenuto on one note is semi-staccato', () => {
    const p = withEvents(passage(['c c c c']), { '0:1': arts('staccato', 'tenuto'), '0:2': arts('tenuto') });
    expect(expression.semiStaccato(p)).toEqual([[false, true, false, false]]);
  });

  it('staccato dots under a slur, every note dotted, are semi-staccato', () => {
    const base = passage(['c c c c'], { slurs: [{ from: ref(0, 0), to: ref(0, 3) }] });
    const p = withEvents(base, { '0:0': arts('staccato'), '0:1': arts('staccato'), '0:2': arts('staccato'), '0:3': arts('staccato') });
    expect(expression.semiStaccato(p)).toEqual([[true, true, true, true]]);
  });

  it('a slur that only ends on a staccato note is a phrase ending, not semi-staccato', () => {
    const base = passage(['c c c c'], { slurs: [{ from: ref(0, 0), to: ref(0, 1) }] });
    const p = withEvents(base, { '0:1': arts('staccato') });
    expect(expression.semiStaccato(p)).toEqual([[false, false, false, false]]);
  });

  it('a slur across a bar line, rests ignored', () => {
    const base = passage(['c c rc c', 'c c m'], { slurs: [{ from: ref(0, 3), to: ref(1, 1) }] });
    const p = withEvents(base, { '0:3': arts('staccato'), '1:0': arts('staccato'), '1:1': arts('staccato') });
    expect(expression.semiStaccato(p)).toEqual([
      [false, false, false, true],
      [true, true, false],
    ]);
  });

  it('staccato alone, staccatissimo and marcato are not semi-staccato', () => {
    const p = withEvents(passage(['c c c c']), { '0:0': arts('staccato'), '0:1': arts('staccatissimo'), '0:2': arts('marcato') });
    expect(expression.semiStaccato(p)).toEqual([[false, false, false, false]]);
  });
});

describe('expression.octaveShifts', () => {
  it('is all 0 with no 8va', () => {
    expect(expression.octaveShifts(passage(['c c rc c']))).toEqual([[0, 0, 0, 0]]);
  });

  it('is 1 for every event under an 8va, across bars, rests included', () => {
    const p: Passage = passage(['c c rc c', 'm m'], { ottava: [{ from: ref(0, 2), to: ref(1, 0), kind: '8va' }] });
    expect(expression.octaveShifts(p)).toEqual([
      [0, 0, 1, 1],
      [1, 0],
    ]);
  });
});

describe('passages with the Grades 2-3 fields still behave as before in the Grade 1 functions', () => {
  // B2 gives these fields sound. Until then they must not change anything that exists.
  const plain = passage(['c c c c', 'c c c c']);
  const marked: Passage = {
    ...plain,
    time: { beats: 4, beatUnit: 4, symbol: 'common' },
    expression: {
      dynamicAccents: [{ at: ref(0, 1), kind: 'sfz' }],
      ottava: [{ from: ref(1, 0), to: ref(1, 3), kind: '8va' }],
      multiBarRests: [],
      voltas: [],
    },
  };

  it('timing and order are unchanged', () => {
    expect(expression.performanceOrder(marked)).toEqual(expression.performanceOrder(plain));
    expect(expression.performedEvents(marked, 90)).toEqual(expression.performedEvents(plain, 90));
  });

  it('a new tempo change kind is ignored by the Grade 1 tempo map for now', () => {
    const riten: Passage = { ...plain, expression: { tempoChanges: [{ at: ref(1, 0), kind: 'riten' }] } };
    expect(expression.tempoMap(riten, 60).totalSeconds).toBeCloseTo(expression.tempoMap(plain, 60).totalSeconds, 9);
  });
});
