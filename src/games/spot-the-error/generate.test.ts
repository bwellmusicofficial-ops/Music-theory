import { describe, expect, it } from 'vitest';
import { createRng } from '@/engine/rng';
import { DECKS, ERROR_KINDS, type ErrorKind } from './decks';
import { findProblems } from './detect';
import { generateItem, kindsOf } from './generate';

describe('generateItem', () => {
  for (const deck of DECKS) {
    const kinds = kindsOf(deck).map(([k]) => k);
    for (const kind of kinds) {
      it(`${deck.id} ${kind}: the right passage passes and the written one fails in exactly that way (60 seeds)`, () => {
        for (let seed = 1; seed <= 60; seed += 1) {
          const item = generateItem(deck.id, createRng(seed * 7919 + kind.length), undefined, kind);
          expect(findProblems(item.correct, item.claim), `seed ${seed} correct`).toEqual([]);
          const problems = findProblems(item.passage, item.claim);
          expect(problems, `seed ${seed} written`).toHaveLength(1);
          expect(problems[0]!.kind).toBe(kind);
          expect(item.problem).toEqual(problems[0]);
          expect(item.passage).not.toEqual(item.correct);
        }
      });
    }
  }

  it('draws the deck mix, never the same kind twice in a row when told', () => {
    const rng = createRng(5);
    const seen = new Set<ErrorKind>();
    let last: ErrorKind | undefined;
    for (let i = 0; i < 80; i += 1) {
      const item = generateItem('grade-3', rng, last);
      expect(item.kind).not.toBe(last);
      seen.add(item.kind);
      last = item.kind;
    }
    expect([...seen].sort()).toEqual([...ERROR_KINDS].sort());
  });

  it('Grade 1 has no minor keys and no raised 7th; a seed gives the same item', () => {
    const rng = createRng(11);
    for (let i = 0; i < 60; i += 1) {
      const item = generateItem('grade-1', rng);
      expect(item.kind).not.toBe('raised-seventh');
      if (item.claim.type !== 'rhythm') expect(item.claim.key.mode).toBe('major');
    }
    expect(generateItem('grade-2', createRng(3))).toEqual(generateItem('grade-2', createRng(3)));
  });
});
