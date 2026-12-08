import { describe, expect, it } from 'vitest';
import { pitch } from '@/engine/pitch';
import { createRng } from '@/engine/rng';
import type { Passage, Rng } from '@/engine/types';
import { GRADE_2_MAJOR, GRADE_2_MINOR, GRADE_3_MAJOR, GRADE_3_MINOR } from '../shared/params';
import { runBattery } from '../shared/test-kit';
import { needsAccidental, paramsSchema } from './index';

const parse = (input: object) => paramsSchema.parse(input);
const minorKey = (letter: string, accidental: number) => ({ tonic: { letter, accidental }, mode: 'minor' });
const majorKey = (letter: string, accidental: number) => ({ tonic: { letter, accidental }, mode: 'major' });

runBattery({
  generator: needsAccidental as never,
  sets: [
    { name: 'default keys, notes', params: {} },
    { name: 'default keys, bars', params: { select: 'bar' } },
    { name: 'flat major keys', params: { keys: [majorKey('B', -1), majorKey('E', -1), majorKey('A', -1)] } },
    { name: 'minor keys, harmonic', params: { keys: [minorKey('G', 0), minorKey('B', 0), minorKey('E', 0), minorKey('D', 0), minorKey('F', 1), minorKey('C', 0)] } },
    { name: 'minor keys, natural and harmonic, bars, bass', params: { select: 'bar', clef: 'bass', keys: [minorKey('G', 0), minorKey('B', 0), minorKey('E', 0), minorKey('D', 0), minorKey('C', 0)], forms: ['natural', 'harmonic'] } },
    { name: 'two bars, bass, every Grade 3 key', params: { bars: 2, clef: 'bass', keys: [...GRADE_3_MAJOR.filter((k) => k.tonic.letter !== 'C'), ...GRADE_3_MINOR.filter((k) => k.tonic.letter !== 'A')] } },
  ],
});

/** The notes of the passage in order, as sounding names. */
const flat = (passage: Passage) => passage.bars.flatMap((b) => b.events);

describe('needs-accidental', () => {
  it('rejects keys with nothing to find, and bad params', () => {
    expect(paramsSchema.safeParse({ keys: ['C'] }).success).toBe(false);
    expect(paramsSchema.safeParse({ keys: [minorKey('A', 0)], forms: ['natural'] }).success).toBe(false);
    expect(paramsSchema.safeParse({ keys: [minorKey('A', 0)] }).success).toBe(true);
    expect(paramsSchema.safeParse({ select: 'bar', bars: 2 }).success).toBe(false);
    expect(paramsSchema.safeParse({ forms: ['melodic'] }).success).toBe(false);
    expect(paramsSchema.safeParse({ keys: [majorKey('D', 1)] }).success).toBe(false);
  });

  it('draws in the spec order: key, form (minor only), then per attempt the patterns, the start and the steps; no shuffle', () => {
    const spy = (seed: number) => {
      const real = createRng(seed);
      const calls: { kind: string; list: unknown[] }[] = [];
      const rng: Rng = {
        next: () => (calls.push({ kind: 'next', list: [] }), real.next()),
        int: (a, b) => (calls.push({ kind: 'int', list: [] }), real.int(a, b)),
        pick: <T,>(items: readonly T[]): T => (calls.push({ kind: 'pick', list: [...items] }), real.pick(items)),
        shuffle: <T,>(items: readonly T[]): T[] => (calls.push({ kind: 'shuffle', list: [] }), real.shuffle(items)),
      };
      return { rng, calls };
    };
    const major = spy(11);
    needsAccidental.generate(parse({ bars: 2 }), major.rng, 'uk');
    expect(major.calls[0]!.list).toEqual(['D', 'F', 'A']);
    expect(major.calls[1]!.list).toHaveLength(4); // the one pattern before the fixed last bar
    expect(major.calls[2]!.list).toEqual([0, 2, 4, 7]);
    expect(major.calls.every((c) => c.kind === 'pick')).toBe(true);

    const minor = spy(11);
    needsAccidental.generate(parse({ bars: 2, keys: [minorKey('G', 0)], forms: ['natural', 'harmonic'] }), minor.rng, 'uk');
    expect(minor.calls[0]!.list).toEqual([minorKey('G', 0)]);
    expect(minor.calls[1]!.list).toEqual(['natural', 'harmonic']);
    expect(minor.calls[2]!.list).toHaveLength(4);
    expect(minor.calls[3]!.list).toEqual([0, 2, 4, 7]);
    expect(minor.calls.every((c) => c.kind === 'pick')).toBe(true);
  });

  it('writes every note natural with no key signature, and the targets are the notes that need a sign (G minor: B flat, E flat, F sharp)', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 200; seed += 1) {
      const out = needsAccidental.generate(parse({ keys: [minorKey('G', 0)] }), createRng(seed), 'uk');
      const payload = out.payload as { passage: Passage; targets: { bar: number; event: number }[] };
      expect(payload.passage.key).toEqual({ tonic: { letter: 'C', accidental: 0 }, mode: 'major' });
      for (const e of flat(payload.passage)) if (e.kind === 'note') expect(e.pitches[0]!.accidental).toBe(0);
      for (const t of payload.targets) {
        const note = payload.passage.bars[t.bar]!.events[t.event]!;
        if (note.kind === 'note') seen.add(note.pitches[0]!.letter);
      }
      expect(out.prompt).toBe('This melody is in G minor, with no [[key-signature|key signature]]. Tap every note that needs a sharp or flat.');
    }
    // G harmonic minor: G A B♭ C D E♭ F♯ G
    expect([...seen].sort()).toEqual(['B', 'E', 'F']);
  });

  it('F minor: the raised 7th is E natural, so E needs no sign but A, B, D and E flat would', () => {
    const letters = new Set<string>();
    for (let seed = 0; seed < 300; seed += 1) {
      const out = needsAccidental.generate(parse({ keys: [minorKey('F', 0)] }), createRng(seed), 'uk');
      const payload = out.payload as { passage: Passage; targets: { bar: number; event: number }[] };
      for (const t of payload.targets) {
        const note = payload.passage.bars[t.bar]!.events[t.event]!;
        if (note.kind === 'note') letters.add(note.pitches[0]!.letter);
      }
    }
    expect(letters.has('E')).toBe(false);
    expect([...letters].sort()).toEqual(['A', 'B', 'D']);
  });

  it('natural minor names the form in the prompt; harmonic does not', () => {
    const natural = needsAccidental.generate(parse({ keys: [minorKey('E', 0)], forms: ['natural'] }), createRng(3), 'uk');
    expect(natural.prompt).toBe('This melody is in E [[natural-minor-scale|natural minor]], with no [[key-signature|key signature]]. Tap every note that needs a sharp or flat.');
    const harmonic = needsAccidental.generate(parse({ keys: [minorKey('E', 0)] }), createRng(3), 'uk');
    expect(harmonic.prompt).toContain('This melody is in E minor,');
  });

  it('bar questions: the targets are the bars with no sharps or flats, linked for US learners', () => {
    const uk = needsAccidental.generate(parse({ select: 'bar' }), createRng(5), 'uk');
    const us = needsAccidental.generate(parse({ select: 'bar' }), createRng(5), 'us');
    expect(uk.prompt).toMatch(/^This melody is in [A-G][♭♯]? major, with no \[\[key-signature\|key signature\]\]\. Tap every \[\[bar\|bar\]\] that needs no sharps or flats\.$/);
    expect(us.prompt).toContain('[[bar|measure]]');
    const payload = uk.payload as { passage: Passage; targets: { bar: number }[]; select: string };
    expect(payload.select).toBe('bar');
    expect(payload.targets.length).toBeGreaterThan(0);
    expect(payload.targets.length).toBeLessThan(payload.passage.bars.length);
  });

  it('a melody can be found for every key the schema accepts, both clefs, both forms (refused settings are the heavily signed keys)', () => {
    const all = [...GRADE_2_MAJOR, ...GRADE_3_MAJOR, ...GRADE_2_MINOR, ...GRADE_3_MINOR];
    const keys = all.filter((k, i) => all.findIndex((x) => pitch.keyName(x) === pitch.keyName(k)) === i).filter((k) => pitch.keyName(k) !== 'C major' && pitch.keyName(k) !== 'A minor');
    let accepted = 0;
    let refused = 0;
    for (const select of ['event', 'bar'] as const) {
      for (const bars of [2, 3, 4]) {
        for (const clef of ['treble', 'bass'] as const) {
          for (const key of keys) {
            const result = paramsSchema.safeParse({ keys: [key], clef, select, bars, forms: ['natural', 'harmonic'] });
            if (!result.success) {
              refused += 1;
              continue;
            }
            accepted += 1;
            for (let seed = 0; seed < 25; seed += 1) {
              expect(() => needsAccidental.generate(result.data, createRng(seed), 'uk'), `${pitch.keyName(key)} ${clef} ${select} ${bars} seed ${seed}`).not.toThrow();
            }
          }
        }
      }
    }
    expect(accepted).toBeGreaterThan(refused);
    // Every Grade 2 key works with every setting; of Grade 3 keys, only A flat major and C sharp minor are refused for bars.
    for (const key of [...GRADE_2_MAJOR, ...GRADE_2_MINOR].filter((k) => pitch.keyName(k) !== 'C major' && pitch.keyName(k) !== 'A minor')) {
      expect(paramsSchema.safeParse({ keys: [key], select: 'bar' }).success, pitch.keyName(key)).toBe(true);
      expect(paramsSchema.safeParse({ keys: [key], select: 'bar', bars: 4 }).success, pitch.keyName(key)).toBe(true);
    }
    expect(paramsSchema.safeParse({ keys: [GRADE_3_MAJOR[8]], select: 'bar' }).success).toBe(false);
    expect(paramsSchema.safeParse({ keys: [GRADE_3_MINOR[5]!], select: 'bar' }).success).toBe(false);
    expect(paramsSchema.safeParse({ keys: [GRADE_3_MINOR[5]!], select: 'bar', bars: 2 }).success).toBe(false);
  });

  it('keeps every note within two ledger lines of the stave', () => {
    for (const clef of ['treble', 'bass'] as const) {
      for (const key of [...GRADE_3_MAJOR, ...GRADE_3_MINOR].filter((k) => pitch.keyName(k) !== 'C major' && pitch.keyName(k) !== 'A minor')) {
        for (let seed = 0; seed < 20; seed += 1) {
          const out = needsAccidental.generate(parse({ keys: [key], clef, bars: 2, forms: ['natural', 'harmonic'] }), createRng(seed), 'uk');
          for (const e of flat((out.payload as { passage: Passage }).passage)) {
            if (e.kind !== 'note') continue;
            const pos = pitch.stavePosition(e.pitches[0]!, clef);
            expect(pos, `${pitch.keyName(key)} ${clef}`).toBeGreaterThanOrEqual(-3);
            expect(pos).toBeLessThanOrEqual(11);
          }
        }
      }
    }
  });
});
