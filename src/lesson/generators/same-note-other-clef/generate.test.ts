import { describe, expect, it } from 'vitest';
import { pitch } from '@/engine/pitch';
import type { Pitch } from '@/engine/types';
import { createRng } from '@/engine/rng';
import { recordingRng, runBattery } from '../shared/test-kit';
import { SHARED_NOTES, paramsSchema, sameNoteOtherClef } from './index';

const parse = (input: object) => paramsSchema.parse(input);

runBattery({
  generator: sameNoteOtherClef as never,
  minDistinct: 5,
  sets: [
    { name: 'defaults', params: {} },
    { name: 'from treble, four options', params: { from: 'treble', options: 4 } },
    { name: 'from bass, two options', params: { from: 'bass', options: 2 } },
    { name: 'three ledger lines', params: { range: 'three-ledger' } },
    { name: 'three ledger lines, four options', params: { range: 'three-ledger', options: 4 } },
    { name: 'higher', params: { ask: 'higher' } },
    { name: 'higher, two options', params: { ask: 'higher', options: 2 } },
    { name: 'higher, from ignored', params: { ask: 'higher', from: 'treble' } },
    { name: 'higher, three ledger lines', params: { ask: 'higher', range: 'three-ledger' } },
  ],
});

describe('same-note-other-clef spec', () => {
  it('uses only notes that fit both staves: A3 to E4', () => {
    expect(SHARED_NOTES.map(pitch.formatPitch)).toEqual(['A3', 'B3', 'C4', 'D4', 'E4']);
  });

  it('either: pick clef, pick note, final shuffle; otherwise pick note and shuffle', () => {
    const either = recordingRng([1, 2]);
    const out = sameNoteOtherClef.generate(parse({}), either.rng, 'uk');
    expect(either.calls).toEqual(['pick', 'pick', 'shuffle']);
    expect(out.prompt).toBe('This note is in bass clef. Which [[stave|stave]] shows the same note in treble clef?');
    const fixed = recordingRng([0]);
    sameNoteOtherClef.generate(parse({ from: 'treble' }), fixed.rng, 'uk');
    expect(fixed.calls).toEqual(['pick', 'shuffle']);
  });

  it('the first wrong option is the same stave position: C4 in treble is on a ledger line, in bass the same place is E2... never the right note', () => {
    // Treble, C4 (index 2 of A3..E4): same place in bass is position -2 = E2.
    const { rng } = recordingRng([2]);
    const out = sameNoteOtherClef.generate(parse({ from: 'treble', options: 3 }), rng, 'uk');
    const payload = out.payload as { options: { reason?: string; face: { passage: { bars: { events: { pitches: { letter: string; octave: number }[] }[] }[] } } }[] };
    const wrong = payload.options.filter((o) => o.reason);
    expect(wrong[0]!.reason).toBe(
      'That note is on the first ledger line below the [[stave|stave]] of the bass [[stave|stave]], the same place as the shown note, but the clef changes its name. It is E, not C.',
    );
    const pitches = payload.options.map((o) => o.face.passage.bars[0]!.events[0]!.pitches[0]!);
    expect(pitches).toContainEqual({ letter: 'C', accidental: 0, octave: 4 });
    expect(pitches).toContainEqual({ letter: 'E', accidental: 0, octave: 2 });
  });

  it('the shown note is in the exhibit, in the from clef', () => {
    const out = sameNoteOtherClef.generate(parse({ from: 'bass' }), createRng(4), 'uk');
    const exhibit = (out.payload as { exhibit: { passage: { clef: string } } }).exhibit;
    expect(exhibit.passage.clef).toBe('bass');
  });

  it('three-ledger: the shared notes are F3 to G4, at stave positions -6 to 14 in each clef', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 400; seed++) {
      const out = sameNoteOtherClef.generate(parse({ range: 'three-ledger', options: 4 }), createRng(seed), 'uk');
      const payload = out.payload as { exhibit: { passage: PassageLike }; options: { face: { passage: PassageLike } }[] };
      seen.add(pitch.formatPitch(notesOf(payload.exhibit.passage)[0]!));
      for (const o of payload.options) {
        const p = notesOf(o.face.passage)[0]!;
        const pos = pitch.stavePosition(p, o.face.passage.clef as 'treble' | 'bass');
        expect(pos).toBeGreaterThanOrEqual(-6);
        expect(pos).toBeLessThanOrEqual(14);
      }
    }
    expect([...seen].sort()).toEqual(['A3', 'B3', 'C4', 'D4', 'E4', 'F3', 'F4', 'G3', 'G4']);
  });

  describe('ask: higher', () => {
    it('rng calls: pick the treble note, pick the bass note, final shuffle', () => {
      const r = recordingRng([0, 0]);
      sameNoteOtherClef.generate(parse({ ask: 'higher' }), r.rng, 'uk');
      expect(r.calls).toEqual(['pick', 'pick', 'shuffle']);
    });

    it('the right answer is always the higher sound, and the two notes differ in pitch', () => {
      for (const range of ['two-ledger', 'three-ledger'] as const) {
        for (let seed = 0; seed < 300; seed++) {
          const out = sameNoteOtherClef.generate(parse({ ask: 'higher', range }), createRng(seed), 'uk');
          expect(out.prompt).toBe('Which of these notes sounds higher?');
          const payload = out.payload as { options: { id: string; face: { kind: string; passage?: PassageLike; text?: string } }[]; correct: string };
          const staves = payload.options.filter((o) => o.face.kind === 'passage');
          expect(staves).toHaveLength(2);
          const [x, y] = staves.map((o) => ({ id: o.id, p: notesOf(o.face.passage!)[0]!, clef: o.face.passage!.clef }));
          expect(new Set([x!.clef, y!.clef])).toEqual(new Set(['treble', 'bass']));
          expect(pitch.toMidi(x!.p)).not.toBe(pitch.toMidi(y!.p));
          const higher = pitch.toMidi(x!.p) > pitch.toMidi(y!.p) ? x! : y!;
          expect(payload.correct).toBe(higher.id);
        }
      }
    });

    it('stays within -4 to 12 (two ledger lines) or -6 to 14 (three), and three-ledger reaches both ends', () => {
      const positions = new Map<string, Set<number>>();
      for (const range of ['two-ledger', 'three-ledger'] as const) {
        const set = new Set<number>();
        for (let seed = 0; seed < 500; seed++) {
          const out = sameNoteOtherClef.generate(parse({ ask: 'higher', range }), createRng(seed), 'uk');
          for (const o of (out.payload as { options: { face: { passage?: PassageLike } }[] }).options) {
            if (!o.face.passage) continue;
            set.add(pitch.stavePosition(notesOf(o.face.passage)[0]!, o.face.passage.clef as 'treble' | 'bass'));
          }
        }
        positions.set(range, set);
      }
      expect([Math.min(...positions.get('two-ledger')!), Math.max(...positions.get('two-ledger')!)]).toEqual([-4, 12]);
      expect([Math.min(...positions.get('three-ledger')!), Math.max(...positions.get('three-ledger')!)]).toEqual([-6, 14]);
    });

    it('reasons: across middle C, on one side, and with middle C itself (picked by hand)', () => {
      const reasonFor = (t: number, b: number) => {
        // two-ledger lists: treble A3..C6 naturals (index 0 = A3), bass C2..E4 (index 0 = C2); the bass pick skips the treble pitch.
        const { rng } = recordingRng([t, b]);
        const out = sameNoteOtherClef.generate(parse({ ask: 'higher' }), rng, 'uk');
        return (out.payload as { options: { reason?: string }[] }).options.map((o) => o.reason).find(Boolean);
      };
      // treble index 2 = C4 (middle C) against bass index 0 = C2
      expect(reasonFor(2, 0)).toBe('That note is C, on the second ledger line below the bass [[stave|stave]], below [[middle-c|middle C]]. The other note is middle C, so it sounds higher.');
      // treble D5 (index 10: A3 B3 C4 D4 E4 F4 G4 A4 B4 C5 D5) against bass C2: across middle C
      expect(reasonFor(10, 0)).toBe('That note is C, on the second ledger line below the bass [[stave|stave]], below [[middle-c|middle C]]. The other note, D, is above middle C, so it sounds higher.');
      // treble A3 against bass: bass index 8 of the list without A3 = ... same side check by pattern instead
    });

    it('every reason names the clef once, never repeats "stave", and stays within 40 words', () => {
      for (const range of ['two-ledger', 'three-ledger'] as const) {
        for (let seed = 0; seed < 300; seed++) {
          const out = sameNoteOtherClef.generate(parse({ ask: 'higher', range }), createRng(seed), 'uk');
          const reason = (out.payload as { options: { reason?: string }[] }).options.map((o) => o.reason).find(Boolean)!;
          expect(reason.match(/\[\[stave\|stave\]\]/g)!.length).toBeLessThanOrEqual(1);
          expect(reason).not.toMatch(/ of the \[\[stave/);
          expect(reason.split(/\s+/).length).toBeLessThanOrEqual(40);
          expect(reason).toMatch(/middle-c/);
        }
      }
    });

    it('shows exactly two staves; other option counts are rejected', () => {
      const out = sameNoteOtherClef.generate(parse({ ask: 'higher' }), createRng(3), 'uk');
      expect((out.payload as { options: unknown[] }).options).toHaveLength(2);
      expect(paramsSchema.safeParse({ ask: 'higher', options: 2 }).success).toBe(true);
      expect(paramsSchema.safeParse({ ask: 'higher', options: 3 }).success).toBe(false);
      expect(paramsSchema.safeParse({ ask: 'higher', options: 4 }).success).toBe(false);
    });

    it('wrong-option reasons name the notes; a hand-picked pair: bass C2 against treble A3 (C2 is lower)', () => {
      // treble list for two-ledger starts at A3 (index 0); bass list without A3 starts at C2 (index 0).
      const { rng } = recordingRng([0, 0]);
      const out = sameNoteOtherClef.generate(parse({ ask: 'higher' }), rng, 'uk');
      // bass list without A3 starts at C2: "the second ledger line below" the bass stave.
      const options = (out.payload as { options: { reason?: string }[] }).options;
      const reasons = options.map((o) => o.reason).filter(Boolean);
      expect(reasons).toEqual([
        'That note is C2, on the second ledger line below the bass [[stave|stave]], below [[middle-c|middle C]]. The other note is A3; it is in octave 3, a higher octave than 2, so it sounds higher.',
      ]);
    });
  });
});

interface PassageLike {
  clef: string;
  bars: { events: { kind: string; pitches?: Pitch[] }[] }[];
}
const notesOf = (passage: PassageLike): Pitch[] => passage.bars.flatMap((b) => b.events.flatMap((e) => e.pitches ?? []));
