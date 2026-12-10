import { describe, expect, it } from 'vitest';
import { pitch } from '@/engine/pitch';
import { createRng } from '@/engine/rng';
import type { Pitch } from '@/engine/types';
import { recordingRng, runBattery } from '../shared/test-kit';
import { chooseClef, paramsSchema } from './index';

const parse = (input: object) => paramsSchema.parse(input);

runBattery({
  generator: chooseClef as never,
  minDistinct: 8,
  sets: [
    { name: 'defaults', params: {} },
    { name: 'three ledger lines', params: { range: 'three-ledger' } },
  ],
});

interface Opt {
  id: string;
  reason?: string;
  face: { passage: { clef: string; bars: { events: { pitches: Pitch[] }[] }[] } };
}
const optionsOf = (q: { payload: unknown }) => (q.payload as { options: Opt[]; correct: string }).options;

describe('choose-clef spec', () => {
  it('rng calls: pick the clef, pick the position, nothing else (no shuffle)', () => {
    const r = recordingRng([0, 0]);
    chooseClef.generate(parse({}), r.rng, 'uk');
    expect(r.calls).toEqual(['pick', 'pick']);
  });

  it('hand-checked: bass, position 3: C3 in bass and A4 in treble, so the question asks for C', () => {
    // pick 1 -> bass; pick index 7 -> position -4 + 7 = 3. Bass position 3 is C3; treble position 3 is A4.
    const { rng } = recordingRng([1, 7]);
    const q = chooseClef.generate(parse({}), rng, 'uk');
    expect(q.prompt).toBe('Which [[stave|stave]] shows the note C?');
    const options = optionsOf(q);
    expect(options.map((o) => o.face.passage.clef)).toEqual(['treble', 'bass']);
    expect(options.map((o) => pitch.formatPitch(o.face.passage.bars[0]!.events[0]!.pitches[0]!))).toEqual(['A4', 'C3']);
    expect((q.payload as { correct: string }).correct).toBe('b');
    expect(options[0]!.reason).toBe(
      'With a treble clef, the note in the second space is A, not C. The bass clef makes it C.',
    );
    expect(options[1]!.reason).toBeUndefined();
  });

  it('the two staves always give different letters; the named one is the right clef; positions span the range', () => {
    for (const [range, lo, hi] of [['two-ledger', -4, 12], ['three-ledger', -6, 14]] as const) {
      const seen = new Set<number>();
      for (let seed = 0; seed < 600; seed++) {
        const q = chooseClef.generate(parse({ range }), createRng(seed), 'uk');
        const [t, b] = optionsOf(q).map((o) => o.face.passage.bars[0]!.events[0]!.pitches[0]!);
        expect(t!.letter).not.toBe(b!.letter);
        const posT = pitch.stavePosition(t!, 'treble');
        expect(posT).toBe(pitch.stavePosition(b!, 'bass'));
        seen.add(posT);
        const named = /note ([A-G])\?/.exec(q.prompt!)![1];
        const correct = (q.payload as { correct: string }).correct;
        expect(named).toBe(correct === 'a' ? t!.letter : b!.letter);
      }
      expect(Math.min(...seen)).toBe(lo);
      expect(Math.max(...seen)).toBe(hi);
    }
  });

  it('US text says staff', () => {
    const q = chooseClef.generate(parse({}), createRng(1), 'us');
    expect(q.prompt).toContain('[[stave|staff]]');
  });
});
