import { describe, expect, it } from 'vitest';
import type { Passage } from '@/engine/types';
import { bar, engines, note, passage } from '../fixtures';
import { buildPlaceDisplay, nearestLetterPosition, otherHeadPositions, readPlacedPitches, referencePosition } from './place-notes';

const pos = (p: string, clef: Passage['clef'] = 'treble') => engines.pitch.stavePosition(engines.pitch.parsePitch(p), clef);
const fmt = (p: ReturnType<typeof readPlacedPitches>[number]) => (p ? engines.pitch.formatPitch(p) : null);

describe('readPlacedPitches: the reading rule', () => {
  it('a plain note head takes the key signature (top line in D major is F sharp)', () => {
    const p = passage([bar(note('D5'), note('F#5'))], { key: 'D' });
    expect(fmt(readPlacedPitches(p, [{ bar: 0, event: 1 }], [{ position: pos('F5'), sign: null }])[0])).toBe('F#5');
  });
  it('a sign wins: a natural in D major', () => {
    const p = passage([bar(note('D5'), note('F#5'))], { key: 'D' });
    expect(fmt(readPlacedPitches(p, [{ bar: 0, event: 1 }], [{ position: pos('F5'), sign: 0 }])[0])).toBe('F5');
  });
  it('a sign carries to a later blank on the same line or space in the bar, not to another octave', () => {
    const p = passage([bar(note('F5'), note('F5'), note('F4'), note('G4'))]);
    const blanks = [{ bar: 0, event: 0 }, { bar: 0, event: 1 }, { bar: 0, event: 2 }];
    const out = readPlacedPitches(p, blanks, [{ position: pos('F5'), sign: 1 }, { position: pos('F5'), sign: null }, { position: pos('F4'), sign: null }]);
    expect(out.map(fmt)).toEqual(['F#5', 'F#5', 'F4']);
  });
  it('a sign on a given note counts for a blank after it; a bar line ends it', () => {
    const p = passage([bar(note('G#5'), note('G5')), bar(note('G5'))]);
    const out = readPlacedPitches(p, [{ bar: 0, event: 1 }, { bar: 1, event: 0 }], [{ position: pos('G5'), sign: null }, { position: pos('G5'), sign: null }]);
    expect(out.map(fmt)).toEqual(['G#5', 'G5']);
  });
  it('empty blanks read as null; chord heads read each head', () => {
    const p = passage([bar(note(['C4', 'E4', 'G4'], 'semibreve'))]);
    const out = readPlacedPitches(p, [{ bar: 0, event: 0, head: 2 }], [null]);
    expect(out).toEqual([null]);
    expect(fmt(readPlacedPitches(p, [{ bar: 0, event: 0, head: 2 }], [{ position: pos('G4'), sign: null }])[0])).toBe('G4');
  });
});

describe('buildPlaceDisplay', () => {
  const scale = passage([bar(note('A4'), note('B4'), note('C5'), note('D5'))]);
  it('an empty whole-note blank is an invisible stand-in that keeps its rhythmic space', () => {
    const d = buildPlaceDisplay(engines, scale, [{ bar: 0, event: 2 }], [null]);
    expect([...d.hidden]).toEqual(['0:2']);
    expect(d.passage.bars[0].events).toHaveLength(4);
    expect(d.passage.bars[0].events[2].duration).toEqual({ value: 'crotchet', dots: 0 });
    expect(d.placed).toEqual([]);
  });
  it('a written blank is drawn at the written position, with its sign flag', () => {
    const d = buildPlaceDisplay(engines, scale, [{ bar: 0, event: 2 }], [{ position: pos('C#5'.replace('#', '')), sign: 1 }]);
    const ev = d.passage.bars[0].events[2];
    expect(ev.kind === 'note' && engines.pitch.formatPitch(ev.pitches[0])).toBe('C#5');
    expect(ev.kind === 'note' && ev.showAccidental).toEqual([true]);
    expect(d.hidden.size).toBe(0);
    expect(d.placed).toEqual([{ blank: 0, bar: 0, event: 2, rank: 0, chord: false }]);
  });
  it('the given notes keep the signs they have in the finished music, whatever is written', () => {
    const p = passage([bar(note('G#5'), note('G5'), note('A5'), note('B5'))]);
    const d = buildPlaceDisplay(engines, p, [{ bar: 0, event: 0 }], [{ position: pos('G5'), sign: null }]);
    const ev1 = d.passage.bars[0].events[1];
    // the finished music shows a natural on the second G; it must still show it
    expect(ev1.kind === 'note' && ev1.showAccidental).toEqual([true]);
  });
  it('a chord with one empty head draws the given heads; written, it adds the head and ranks it', () => {
    const p = passage([bar(note(['C4', 'E4', 'G4'], 'semibreve'))]);
    const empty = buildPlaceDisplay(engines, p, [{ bar: 0, event: 0, head: 2 }], [null]);
    const ev = empty.passage.bars[0].events[0];
    expect(ev.kind === 'note' && ev.pitches.map((x) => engines.pitch.formatPitch(x))).toEqual(['C4', 'E4']);
    expect(empty.hidden.size).toBe(0);
    const filled = buildPlaceDisplay(engines, p, [{ bar: 0, event: 0, head: 2 }], [{ position: pos('G4'), sign: null }]);
    expect(filled.placed).toEqual([{ blank: 0, bar: 0, event: 0, rank: 2, chord: true }]);
  });
  it('no beam runs to an invisible note', () => {
    const q = passage([bar(note('C5', 'quaver'), note('D5', 'quaver'), note('E5', 'quaver'), note('F5', 'quaver'), note('G5', 'minim'))]);
    const d = buildPlaceDisplay(engines, q, [{ bar: 0, event: 1 }], [null]);
    expect(d.passage.bars[0].beams).toEqual([[0, 2, 3]]);
  });
  it('does not change the passage it is given', () => {
    const before = JSON.stringify(scale);
    buildPlaceDisplay(engines, scale, [{ bar: 0, event: 2 }], [null]);
    expect(JSON.stringify(scale)).toBe(before);
  });
});

describe('keys', () => {
  it('nearestLetterPosition: the nearest position with that letter, lower on a tie, inside the limits', () => {
    expect(nearestLetterPosition(engines, 'treble', 'G', pos('F5'), -6, 14)).toBe(pos('G5'));
    expect(nearestLetterPosition(engines, 'treble', 'C', pos('F5'), -6, 14)).toBe(pos('C5'));
    // F4 is position -1: C4 is at -2 (one away); C5 is at 5 (six away).
    expect(nearestLetterPosition(engines, 'treble', 'C', pos('F4'), -6, 14)).toBe(-2);
    expect(nearestLetterPosition(engines, 'treble', 'G', 4, 5, 14)).toBe(9);
    expect(nearestLetterPosition(engines, 'treble', 'G', 4, 10, 11)).toBeNull();
  });
  it('referencePosition: the nearest given note before the blank, else the middle line', () => {
    const p = passage([bar(note('A4'), note('B4'), note('C5'), note('D5')), bar(note('E5'), note('F5'))]);
    const blanks = [{ bar: 0, event: 2 }, { bar: 1, event: 0 }];
    expect(referencePosition(engines, p, blanks, blanks[0])).toBe(pos('B4'));
    expect(referencePosition(engines, p, blanks, blanks[1])).toBe(pos('D5'));
    const first = [{ bar: 0, event: 0 }];
    expect(referencePosition(engines, p, first, first[0])).toBe(4);
  });
  it('otherHeadPositions: given heads and written heads of the chord, not the blank itself', () => {
    const p = passage([bar(note(['C4', 'E4', 'G4'], 'semibreve'))]);
    const blanks = [{ bar: 0, event: 0, head: 1 }, { bar: 0, event: 0, head: 2 }];
    expect(otherHeadPositions(engines, p, blanks, [null, { position: 9, sign: null }], 0).sort()).toEqual([-2, 9].sort());
    expect(otherHeadPositions(engines, p, blanks, [null, null], 1)).toEqual([-2]);
    expect(otherHeadPositions(engines, p, [{ bar: 0, event: 0 }], [null], 0)).toEqual([]);
  });
});
