import { describe, expect, it } from 'vitest';
import type { Passage } from '@/engine/types';
import { payloadSchema } from './schema';
import { chord, cMinor, gMajorScale, interval, makePassage, note, P, scale } from './test-helpers';
import type { PlaceNotesPayload } from './types';

const errors = (value: unknown) => {
  const r = payloadSchema.safeParse(value);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
};
const withPassage = (p: PlaceNotesPayload, passage: Passage): PlaceNotesPayload => ({ ...p, passage });

describe('place-notes payload schema', () => {
  it('accepts the spec examples and applies the defaults', () => {
    for (const p of [scale, chord, interval, cMinor, gMajorScale]) expect(errors(p)).toEqual([]);
    const parsed = payloadSchema.parse(scale);
    expect(parsed.accidentals).toBe(true);
    expect(parsed.hideTime).toBe(false);
    expect(parsed.speech).toBe('names');
  });

  it('rejects unknown keys', () => {
    expect(errors({ ...scale, extra: 1 }).length).toBeGreaterThan(0);
    expect(errors({ ...scale, blanks: [{ ...scale.blanks[0], extra: 1 }, scale.blanks[1]] }).length).toBeGreaterThan(0);
  });

  it('needs 1 to 12 blanks', () => {
    expect(errors({ ...scale, blanks: [] }).length).toBeGreaterThan(0);
    const many = Array.from({ length: 13 }, (_, i) => ({ bar: i < 4 ? 0 : 1, event: i % 4, role: 'a note' }));
    expect(errors({ ...scale, blanks: many }).length).toBeGreaterThan(0);
  });

  it('blanks are ordered, point at notes that exist, and are not repeated', () => {
    expect(errors({ ...scale, blanks: [scale.blanks[1], scale.blanks[0]] }).join()).toMatch(/ordered/);
    expect(errors({ ...scale, blanks: [scale.blanks[0], scale.blanks[0]] }).join()).toMatch(/ordered|only blank/);
    expect(errors({ ...scale, blanks: [{ bar: 5, event: 0, role: 'a note' }] }).join()).toMatch(/point at a note/);
    const withRest = withPassage(scale, makePassage('treble', 'C', 'major', [[{ kind: 'rest', duration: { value: 'semibreve', dots: 0 } }]]));
    expect(errors({ ...withRest, blanks: [{ bar: 0, event: 0, role: 'a note' }] }).join()).toMatch(/point at a note/);
  });

  it('a blank without head needs a one-pitch event; with head, the head exists and the chord is ascending', () => {
    expect(errors({ ...chord, blanks: [{ bar: 0, event: 0, role: 'the 5th' }] }).join()).toMatch(/exactly one pitch/);
    expect(errors({ ...chord, blanks: [{ bar: 0, event: 0, head: 3, role: 'the 5th' }] }).join()).toMatch(/index into/);
    const descending = withPassage(chord, makePassage('treble', 'C', 'major', [[note([P('G4'), P('E4'), P('C4')], 'semibreve')]]));
    expect(errors(descending).join()).toMatch(/ascending/);
    expect(errors({ ...chord, blanks: [{ bar: 0, event: 0, head: 1, role: 'the 3rd' }, { bar: 0, event: 0, head: 1, role: 'the 3rd' }] }).join()).toMatch(/ordered/);
    expect(errors({ ...chord, blanks: [{ bar: 0, event: 0, head: 1, role: 'the 3rd' }, { bar: 0, event: 0, head: 2, role: 'the 5th' }] })).toEqual([]);
  });

  it('a blank is not tied to the next note and does not continue a tie', () => {
    const tied = makePassage('treble', 'C', 'major', [
      [{ ...note([P('C5')], 'minim'), tieToNext: true } as never, note([P('C5')], 'minim')],
    ]);
    expect(errors({ ...scale, passage: tied, blanks: [{ bar: 0, event: 0, role: 'a note' }] }).join()).toMatch(/tied/);
    expect(errors({ ...scale, passage: tied, blanks: [{ bar: 0, event: 1, role: 'a note' }] }).join()).toMatch(/continue a tie/);
  });

  it('accepted pitches are on the stave, differ from each other, and never equal another head of the chord', () => {
    expect(errors({ ...interval, blanks: [{ ...interval.blanks[0], alsoAccept: [P('G#5')] }] }).join()).toMatch(/repeat/);
    expect(errors({ ...interval, blanks: [{ ...interval.blanks[0], alsoAccept: [P('G5'), P('G5')] }] }).join()).toMatch(/repeat/);
    expect(errors({ ...interval, blanks: [{ ...interval.blanks[0], alsoAccept: [P('Gx5')] }] }).length).toBeGreaterThan(0);
    expect(errors({ ...interval, blanks: [{ ...interval.blanks[0], alsoAccept: [P('G9')] }] }).join()).toMatch(/off the stave/);
    expect(errors({ ...chord, blanks: [{ ...chord.blanks[0]!, alsoAccept: [P('E4')] }] }).join()).toMatch(/another head/);
    const high = withPassage(interval, makePassage('treble', 'A', 'minor', [[note([P('A4')], 'minim'), note([P('A8')], 'minim')]]));
    expect(errors(high).join()).toMatch(/off the stave/);
  });

  it('with accidentals off, every accepted pitch must be writable without a sign', () => {
    expect(errors({ ...gMajorScale, accidentals: false })).toEqual([]);
    expect(errors({ ...scale, accidentals: false }).join()).toMatch(/cannot be written without a sign/);
    expect(errors({ ...interval, accidentals: false }).join()).toMatch(/cannot be written without a sign/);
  });

  it('the passage may not use ottava or multi-bar rests, and must be full', () => {
    const o = { ...scale.passage, expression: { ottava: [{ from: { bar: 0, event: 0 }, to: { bar: 0, event: 1 }, kind: '8va' as const }] } };
    expect(errors(withPassage(scale, o)).join()).toMatch(/ottava/);
    const short = makePassage('treble', 'C', 'major', [[note([P('C5')])]]);
    expect(errors({ passage: short, blanks: [{ bar: 0, event: 0, role: 'a note' }] }).join()).toMatch(/exactly full/);
  });

  it('the source follows the passage rules', () => {
    expect(errors({ ...scale, source: { passage: scale.passage, hideTime: true } })).toEqual([]);
    expect(errors({ ...scale, source: { passage: makePassage('treble', 'C', 'major', [[note([P('C5')])]]) } }).length).toBeGreaterThan(0);
  });

  it('role is 1 to 8 words starting lower case; why is up to 12 words', () => {
    const one = (extra: object) => ({ ...scale, blanks: [{ bar: 0, event: 2, role: 'the 3rd note', ...extra }] });
    expect(errors(one({ role: 'The 3rd note' })).join()).toMatch(/lower-case/);
    expect(errors(one({ role: 'one two three four five six seven eight nine' })).join()).toMatch(/1 to 8 words/);
    expect(errors(one({ role: '' })).length).toBeGreaterThan(0);
    expect(errors(one({ why: 'one two three four five six seven eight nine ten eleven twelve thirteen' })).join()).toMatch(/12 words/);
    expect(errors(one({ role: '[[semitone|semitone]] up from the 6th' }))).toEqual([]);
  });
});
