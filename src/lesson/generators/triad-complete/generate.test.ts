import { describe, expect, it } from 'vitest';
import { pitch } from '@/engine/pitch';
import { createRng } from '@/engine/rng';
import { placeNotes } from '@/lesson/questions/place-notes';
import type { PlaceNotesPayload } from '@/lesson/questions/place-notes';
import { pitchesIn, recordingRng, runBattery } from '../shared/test-kit';
import { paramsSchema, triadComplete } from './index';

const minor = (letter: string, accidental = 0) => ({ tonic: { letter, accidental }, mode: 'minor' });
const major = (letter: string, accidental = 0) => ({ tonic: { letter, accidental }, mode: 'major' });
const ALL_KEYS = [
  ...['C', 'G', 'D', 'F', 'A'],
  major('B', -1), major('E', -1), major('E'), major('A', -1),
  minor('A'), minor('E'), minor('D'), minor('B'), minor('F', 1), minor('C', 1), minor('G'), minor('C'), minor('F'),
];

runBattery({
  generator: triadComplete as never,
  minDistinct: 8,
  sets: [
    { name: 'defaults', params: {} },
    { name: 'every key, treble, key signature, any missing', params: { keys: ALL_KEYS, signature: 'key', missing: ['third', 'fifth', 'both'] } },
    { name: 'every key, bass, accidentals', params: { keys: ALL_KEYS, clef: 'bass', missing: ['third', 'fifth', 'both'] } },
  ],
});

const parse = (input: object) => paramsSchema.parse(input);
const payloadOf = (q: { payload: unknown }) => q.payload as PlaceNotesPayload;
const chordOf = (q: { payload: unknown }) => pitchesIn(payloadOf(q).passage.bars[0]!.events[0]!).map((p) => pitch.formatPitch(p));
const heads = (q: { payload: unknown }) => payloadOf(q).blanks.map((b) => b.head);

describe('triad-complete spec', () => {
  it('rng calls: pick the key, pick which note is missing, nothing else', () => {
    const r = recordingRng([0, 0]);
    triadComplete.generate(parse({}), r.rng, 'uk');
    expect(r.calls).toEqual(['pick', 'pick']);
  });

  it('hand-checked triads (engine-checked, section 6.5): E flat, B minor, F minor, C sharp minor in treble', () => {
    const rows: [object | string, string[]][] = [
      [major('E', -1), ['Eb4', 'G4', 'Bb4']],
      [minor('B'), ['B4', 'D5', 'F#5']],
      [minor('F'), ['F4', 'Ab4', 'C5']],
      [minor('C', 1), ['C#4', 'E4', 'G#4']],
      ['D', ['D4', 'F#4', 'A4']],
      [major('A', -1), ['Ab4', 'C5', 'Eb5']],
      [major('E'), ['E4', 'G#4', 'B4']],
    ];
    for (const [key, chord] of rows) {
      const q = triadComplete.generate(parse({ keys: [key] }), createRng(1), 'uk');
      expect(chordOf(q), JSON.stringify(key)).toEqual(chord);
    }
  });

  it('E major in the bass: the tonic octave of E is 2, so E2 G sharp 2 B2, at positions -2, 0 and 2', () => {
    const q = triadComplete.generate(parse({ keys: [major('E')], clef: 'bass' }), createRng(1), 'uk');
    expect(chordOf(q)).toEqual(['E2', 'G#2', 'B2']);
    const positions = pitchesIn(payloadOf(q).passage.bars[0]!.events[0]!).map((p) => pitch.stavePosition(p, 'bass'));
    expect(positions).toEqual([-2, 0, 2]);
  });

  it('which note is blank: the third is head 1, the fifth head 2, both is heads 1 and 2; the root is never blank', () => {
    const keys = ['C'];
    // missing list ['third', 'fifth', 'both']: pick index 0, 1, 2
    const third = triadComplete.generate(parse({ keys, missing: ['third', 'fifth', 'both'] }), recordingRng([0, 0]).rng, 'uk');
    const fifth = triadComplete.generate(parse({ keys, missing: ['third', 'fifth', 'both'] }), recordingRng([0, 1]).rng, 'uk');
    const both = triadComplete.generate(parse({ keys, missing: ['third', 'fifth', 'both'] }), recordingRng([0, 2]).rng, 'uk');
    expect([heads(third), heads(fifth), heads(both)]).toEqual([[1], [2], [1, 2]]);
    expect(payloadOf(third).blanks[0]!.role).toBe('the 3rd of the triad');
    expect(payloadOf(fifth).blanks[0]!.role).toBe('the 5th of the triad');
  });

  it('prompts name the triad and the key; one note or two', () => {
    const q = triadComplete.generate(parse({ keys: [minor('D')], missing: ['third'] }), createRng(1), 'uk');
    expect(q.prompt).toBe('Add the missing note to make the tonic [[minor-triad|minor triad]] of D minor.');
    const both = triadComplete.generate(parse({ keys: [major('E', -1)], missing: ['both'] }), createRng(1), 'uk');
    expect(both.prompt).toBe('Add the missing notes to make the tonic [[major-triad|major triad]] of E♭ major.');
  });

  it('whys: the 3rd by key quality, the 5th counted as note 5', () => {
    const q = triadComplete.generate(parse({ keys: [minor('B')], missing: ['both'] }), createRng(1), 'uk');
    expect(payloadOf(q).blanks.map((b) => b.why)).toEqual([
      'The 3rd is note 3 counting up from B, in a [[minor-triad|minor triad]]: D.',
      'The 5th is note 5 counting up from B: F♯.',
    ]);
  });

  it('accidentals (default) draws C major; key draws the signature; C major goes without sign tools', () => {
    const acc = payloadOf(triadComplete.generate(parse({ keys: [major('E', -1)] }), createRng(1), 'uk'));
    expect(pitch.keySignature(acc.passage.key)).toBe(0);
    expect(acc.accidentals).toBe(true);
    const key = payloadOf(triadComplete.generate(parse({ keys: [major('E', -1)], signature: 'key' }), createRng(1), 'uk'));
    expect(pitch.keySignature(key.passage.key)).toBe(-3);
    expect(payloadOf(triadComplete.generate(parse({ keys: ['C'] }), createRng(1), 'uk')).accidentals).toBe(false);
  });

  it('marking: the third a step out is wrong and the reason names the key', () => {
    const q = triadComplete.generate(parse({ keys: [minor('D')], missing: ['third'] }), createRng(1), 'uk');
    const wrong = placeNotes.mark(payloadOf(q), { notes: [{ pitch: pitch.parsePitch('F#4'), sign: 1 }] });
    expect(wrong.correct).toBe(false);
    expect(wrong.reason).toContain('The 3rd is note 3 counting up from D, in a [[minor-triad|minor triad]]: F');
    expect(placeNotes.mark(payloadOf(q), { notes: [{ pitch: pitch.parsePitch('F4'), sign: null }] }).correct).toBe(true);
  });

  it('refuses a key with more than four sharps or flats and a repeated `missing`', () => {
    expect(paramsSchema.safeParse({ keys: [major('B')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ missing: ['third', 'third'] }).success).toBe(false);
  });
});
