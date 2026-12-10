import { describe, expect, it } from 'vitest';
import { TheoryError } from '@/engine/api';
import { blankResults, mark } from './mark';
import { answer, chord, cMinor, gMajorScale, interval, makePassage, note, P, scale } from './test-helpers';
import type { PlaceNotesPayload } from './types';

describe('place-notes mark', () => {
  it('is right when every blank is the model, and a sign matching the key signature may be written or left out', () => {
    expect(mark(scale, answer([P('C5')], [P('G#5'), 1]))).toEqual({ correct: true, score: 1 });
    expect(mark(gMajorScale, answer([P('F#5')]))).toEqual({ correct: true, score: 1 });
    // An unnecessary but correct accidental (the key signature already gives the F sharp) is right (owner open question).
    expect(mark(gMajorScale, answer([P('F#5'), 1]))).toEqual({ correct: true, score: 1 });
  });

  it('either form of the minor 7th is right when alsoAccept lists it', () => {
    expect(mark(interval, answer([P('G#5'), 1])).correct).toBe(true);
    expect(mark(interval, answer([P('G5'), 0])).correct).toBe(true);
    expect(mark(interval, answer([P('G5')])).correct).toBe(true);
    expect(mark(interval, answer([P('F5')])).correct).toBe(false);
  });

  it('gives the fraction of blanks right, and blankResults says which', () => {
    const r = mark(scale, answer([P('C5')], [P('G5'), 0]));
    expect(r.correct).toBe(false);
    expect(r.score).toBe(0.5);
    expect(blankResults(scale, answer([P('C5')], [P('G5'), 0]))).toEqual([true, false]);
    expect(blankResults(scale, answer([P('D5')], [P('G#5'), 1]))).toEqual([false, true]);
  });

  describe('reasons', () => {
    it('wrong letter: names the right note and where it goes, and the learner\'s', () => {
      expect(mark(scale, answer([P('D5')], [P('G#5'), 1]))).toEqual({
        correct: false,
        score: 0.5,
        reason: '1 of 2 notes is right. The 3rd note is C, in the third space. Yours is D, on the fourth line.',
      });
    });

    it('wrong letter, only blank: no count', () => {
      expect(mark(chord, answer([P('A4')])).reason).toBe('The 5th of the triad is G♯, on the second line. Yours is A, in the second space.');
    });

    it('none right uses "None of the n notes are right"', () => {
      const r = mark(scale, answer([P('D5')], [P('F5')]));
      expect(r.score).toBe(0);
      expect(r.reason).toMatch(/^None of the 2 notes are right\. The 3rd note is C, in the third space\. Yours is D/);
    });

    it('right letter, wrong octave: says higher or lower than yours', () => {
      expect(mark(scale, answer([P('C4')], [P('G#5'), 1])).reason).toBe(
        '1 of 2 notes is right. That C is in the wrong octave. The 3rd note is C, in the third space, higher than yours.',
      );
      expect(mark(scale, answer([P('C6')], [P('G#5'), 1])).reason).toContain('lower than yours.');
    });

    it('right place, no sign, and the key signature has none for the letter: needs a sharp in front', () => {
      expect(mark(scale, answer([P('C5')], [P('G5')])).reason).toBe(
        '1 of 2 notes is right. Right place, but the 7th note is G♯, so it needs a sharp sign in front of it. The harmonic minor raises the 7th note.',
      );
    });

    it('right place, no sign, and the key signature makes it something else', () => {
      expect(mark(cMinor, answer([P('Bb4')])).reason).toBe(
        'Right place, but the key signature makes yours B♭. The 7th note is B, so it needs a natural sign.',
      );
    });

    it('right place, a wrong sign written', () => {
      expect(mark(chord, answer([P('Gb4'), -1])).reason).toBe('Right place, but the 5th of the triad is G♯, not G♭.');
    });

    it('right place, no sign, but a sign earlier in the bar still applies', () => {
      // A sharp is written on the first A; the second A, written with no sign, is read as A sharp by the stave.
      const later: PlaceNotesPayload = {
        passage: makePassage('treble', 'C', 'major', [[note([P('A#4')]), note([P('A4')]), note([P('B4')]), note([P('C5')])]]),
        blanks: [{ bar: 0, event: 1, role: 'the 2nd note' }],
      };
      expect(mark(later, answer([P('A#4')])).reason).toBe(
        'Right place, but the sharp earlier in the [[bar|bar]] still applies, so yours is A♯. The 2nd note is A: write a natural sign.',
      );
    });

    it('leaves the why out when the whole reason would pass 40 words', () => {
      const long: PlaceNotesPayload = {
        ...scale,
        blanks: [
          scale.blanks[0]!,
          { ...scale.blanks[1]!, role: 'the very long seventh note of the scale here', why: 'one two three four five six seven eight nine ten eleven twelve' },
        ],
      };
      const r = mark(long, answer([P('C5')], [P('F5')]));
      expect(r.reason!.split(/\s+/).length).toBeLessThanOrEqual(40);
      expect(r.reason).not.toContain('twelve');
    });
  });

  it('throws TheoryError for an answer the component could never produce', () => {
    expect(() => mark(scale, answer([P('C5')]))).toThrow(TheoryError);
    expect(() => mark(scale, { notes: [{ pitch: P('C5'), sign: null }, { pitch: P('G#5'), sign: 0 }] })).toThrow(TheoryError);
    expect(() => mark(scale, { notes: [{ pitch: P('C5'), sign: null }, { pitch: P('G#9'), sign: 1 }] })).toThrow(TheoryError);
    expect(() => mark(scale, { notes: [{ pitch: { letter: 'H' as 'C', accidental: 0, octave: 4 }, sign: null }, { pitch: P('G5'), sign: null }] })).toThrow(TheoryError);
    expect(() => mark(scale, undefined as never)).toThrow(TheoryError);
    // A chord head the same as another head of its chord.
    expect(() => mark(chord, answer([P('E4')]))).toThrow(TheoryError);
  });
});
