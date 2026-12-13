import { describe, expect, it } from 'vitest';
import { pitch } from '@/engine/pitch';
import { createRng } from '@/engine/rng';
import { placeNotes } from '@/lesson/questions/place-notes';
import type { PlaceNotesAnswer, PlaceNotesPayload } from '@/lesson/questions/place-notes';
import { blankResults } from '@/lesson/questions/place-notes';
import { pitchesIn, recordingRng, runBattery } from '../shared/test-kit';
import { intervalWrite, paramsSchema } from './index';

const minor = (letter: string, accidental = 0) => ({ tonic: { letter, accidental }, mode: 'minor' });
const major = (letter: string, accidental = 0) => ({ tonic: { letter, accidental }, mode: 'major' });
const ALL_KEYS = [
  ...['C', 'G', 'D', 'F', 'A'],
  major('B', -1), major('E', -1), major('E'), major('A', -1),
  minor('A'), minor('E'), minor('D'), minor('B'), minor('F', 1), minor('C', 1), minor('G'), minor('C'), minor('F'),
];

runBattery({
  generator: intervalWrite as never,
  minDistinct: 20,
  sets: [
    { name: 'defaults', params: {} },
    { name: 'by quality, every key, treble', params: { by: 'quality', keys: ALL_KEYS } },
    { name: 'by number, every key, bass', params: { by: 'number', keys: ALL_KEYS, clef: 'bass' } },
    { name: 'by quality, bass, harmonic, accidentals', params: { by: 'quality', keys: ALL_KEYS, clef: 'bass', shape: 'harmonic', signature: 'accidentals' } },
    { name: 'by number, harmonic, accidentals', params: { keys: ALL_KEYS, shape: 'harmonic', signature: 'accidentals' } },
  ],
});

const parse = (input: object) => paramsSchema.parse(input);
const payloadOf = (q: { payload: unknown }) => q.payload as PlaceNotesPayload;
const accepted = (q: { payload: unknown }) => {
  const p = payloadOf(q);
  const b = p.blanks[0]!;
  const e = p.passage.bars[b.bar]!.events[b.event]!;
  const model = pitchesIn(e)[b.head ?? 0]!;
  return [model, ...(b.alsoAccept ?? [])].map((x) => pitch.formatPitch(x));
};
const written = (name: string, sign: 1 | -1 | 0 | null = null): PlaceNotesAnswer => ({ notes: [{ pitch: pitch.parsePitch(name), sign }] });

describe('interval-write spec', () => {
  it('rng calls: key, number; a form only for a minor key, by quality, 6th or 7th', () => {
    const keys = [major('C'), minor('A')];
    const numbers = [3, 6];
    const cases: [object, number[], string[]][] = [
      [{ keys }, [0, 0], ['pick', 'pick']],
      [{ keys }, [1, 1], ['pick', 'pick']], // A minor by number, 6th: no form drawn
      [{ keys, by: 'quality', numbers }, [1, 0, 0], ['pick', 'pick']], // A minor by quality, 3rd: no form
      [{ keys, by: 'quality', numbers }, [1, 1, 0], ['pick', 'pick', 'pick']], // A minor by quality, 6th: form
      [{ keys, by: 'quality', numbers }, [0, 1], ['pick', 'pick']], // C major by quality, 6th: no form
    ];
    for (const [params, picks, expected] of cases) {
      const r = recordingRng(picks);
      intervalWrite.generate(parse(params), r.rng, 'uk');
      expect(r.calls, JSON.stringify([params, picks])).toEqual(expected);
    }
  });

  it('by number: a 7th above A in A minor is G sharp, and G natural is accepted as well (ruling 11)', () => {
    const q = intervalWrite.generate(parse({ keys: [minor('A')], numbers: [7] }), createRng(1), 'uk');
    expect(accepted(q)).toEqual(['G#5', 'G5']);
    expect(blankResults(payloadOf(q), written('G#5', 1))).toEqual([true]);
    expect(blankResults(payloadOf(q), written('G5'))).toEqual([true]);
    expect(blankResults(payloadOf(q), written('A5'))).toEqual([false]);
    expect(q.prompt).toBe('In A minor, write the note a 7th above the [[tonic|tonic]].');
    expect(payloadOf(q).blanks[0]!.role).toBe('a 7th above A');
  });

  it('by number: a 6th above F sharp in F sharp minor is D, and D sharp is accepted as well', () => {
    const q = intervalWrite.generate(parse({ keys: [minor('F', 1)], numbers: [6] }), createRng(1), 'uk');
    expect(accepted(q)).toEqual(['D5', 'D#5']);
  });

  it('by number in a major key accepts only the scale note, and a 2nd needs no extra accepted pitch', () => {
    const q = intervalWrite.generate(parse({ keys: [major('B', -1)], numbers: [6] }), createRng(1), 'uk');
    expect(accepted(q)).toEqual(['G5']);
    const m = intervalWrite.generate(parse({ keys: [minor('A')], numbers: [3] }), createRng(1), 'uk');
    expect(accepted(m)).toEqual(['C5']);
  });

  it('by quality: F sharp minor, minor 6th is D5 and major 7th is E sharp 5 (engine-checked, section 6.4)', () => {
    const six = intervalWrite.generate(parse({ keys: [minor('F', 1)], by: 'quality', numbers: [6], forms: ['harmonic'] }), createRng(1), 'uk');
    expect(accepted(six)).toEqual(['D5']);
    expect(six.prompt).toBe('In F♯ minor, write the note a [[minor-interval|minor]] 6th above the [[tonic|tonic]].');
    const seven = intervalWrite.generate(parse({ keys: [minor('F', 1)], by: 'quality', numbers: [7], forms: ['harmonic'] }), createRng(1), 'uk');
    expect(accepted(seven)).toEqual(['E#5']);
    expect(seven.prompt).toContain('[[major-interval|major]] 7th');
  });

  it('by quality: the form drawn decides the type, and one answer is accepted', () => {
    // F sharp minor 6th: harmonic and natural give a minor 6th (D), melodic a major 6th (D sharp)
    for (const [form, note, quality] of [['harmonic', 'D5', 'minor'], ['natural', 'D5', 'minor'], ['melodic', 'D#5', 'major']] as const) {
      const q = intervalWrite.generate(parse({ keys: [minor('F', 1)], by: 'quality', numbers: [6], forms: [form] }), createRng(1), 'uk');
      expect(accepted(q), form).toEqual([note]);
      expect(q.prompt, form).toContain(`[[${quality}-interval|${quality}]] 6th`);
    }
    // 7th: natural is a minor 7th (E), harmonic and melodic a major 7th (E sharp)
    const nat = intervalWrite.generate(parse({ keys: [minor('F', 1)], by: 'quality', numbers: [7], forms: ['natural'] }), createRng(1), 'uk');
    expect(accepted(nat)).toEqual(['E5']);
    const mel = intervalWrite.generate(parse({ keys: [minor('F', 1)], by: 'quality', numbers: [7], forms: ['melodic'] }), createRng(1), 'uk');
    expect(accepted(mel)).toEqual(['E#5']);
  });

  it('the octave: the tonic is shown and the 8th is the tonic an octave up', () => {
    const q = intervalWrite.generate(parse({ keys: [major('E', -1)], numbers: [8] }), createRng(1), 'uk');
    expect(accepted(q)).toEqual(['Eb5']);
    expect(q.prompt).toBe('In E♭ major, write the note an [[8th|octave]] above the [[tonic|tonic]].');
    expect(payloadOf(q).blanks[0]!.role).toBe('an octave above E♭');
    const quality = intervalWrite.generate(parse({ keys: [major('E', -1)], numbers: [8], by: 'quality' }), createRng(1), 'uk');
    expect(quality.prompt).toBe('In E♭ major, write the note a [[perfect-interval|perfect]] 8th above the [[tonic|tonic]].');
  });

  it('hand-checked notes above the tonic in B flat and A flat major, both by number and by quality', () => {
    const rows: [object, string[]][] = [
      [major('B', -1), ['C5', 'D5', 'Eb5', 'F5', 'G5', 'A5', 'Bb5']],
      [major('A', -1), ['Bb4', 'C5', 'Db5', 'Eb5', 'F5', 'G5', 'Ab5']],
    ];
    for (const [key, expected] of rows) {
      for (const by of ['number', 'quality'] as const) {
        expected.forEach((note, i) => {
          const q = intervalWrite.generate(parse({ keys: [key], by, numbers: [i + 2] }), createRng(1), 'uk');
          expect(accepted(q)[0], `${JSON.stringify(key)} ${by} ${i + 2}`).toBe(note);
        });
      }
    }
  });

  it('the shape: melodic is two minims with the second blank; harmonic is one chord with head 1 blank', () => {
    const m = payloadOf(intervalWrite.generate(parse({ keys: ['G'], numbers: [3] }), createRng(1), 'uk'));
    expect(m.passage.bars[0]!.events.map((e) => e.duration.value)).toEqual(['minim', 'minim']);
    expect(m.blanks).toEqual([{ bar: 0, event: 1, role: 'a 3rd above G' }]);
    const h = payloadOf(intervalWrite.generate(parse({ keys: ['G'], numbers: [3], shape: 'harmonic' }), createRng(1), 'uk'));
    expect(h.passage.bars[0]!.events).toHaveLength(1);
    expect(h.passage.bars[0]!.events[0]!.duration.value).toBe('semibreve');
    expect(h.blanks[0]).toMatchObject({ bar: 0, event: 0, head: 1 });
  });

  it('the key signature is drawn, or C major with accidentals', () => {
    const key = payloadOf(intervalWrite.generate(parse({ keys: [major('E', -1)], numbers: [3] }), createRng(1), 'uk'));
    expect(pitch.keySignature(key.passage.key)).toBe(-3);
    const acc = payloadOf(intervalWrite.generate(parse({ keys: [major('E', -1)], numbers: [3], signature: 'accidentals' }), createRng(1), 'uk'));
    expect(pitch.keySignature(acc.passage.key)).toBe(0);
    expect(acc.accidentals).toBe(true);
  });

  it('C major with a key signature needs no sign tools; every other key does, so the tools never hint', () => {
    expect(payloadOf(intervalWrite.generate(parse({ keys: ['C'], numbers: [3] }), createRng(1), 'uk')).accidentals).toBe(false);
    expect(payloadOf(intervalWrite.generate(parse({ keys: ['G'], numbers: [2] }), createRng(1), 'uk')).accidentals).toBe(true);
    expect(payloadOf(intervalWrite.generate(parse({ keys: [minor('A')], numbers: [2] }), createRng(1), 'uk')).accidentals).toBe(true);
  });

  it('the why: the key signature does not give the sign, or the signature in words', () => {
    // G major 7th is F sharp, which the signature gives: no why with the signature drawn
    const given = payloadOf(intervalWrite.generate(parse({ keys: ['G'], numbers: [7] }), createRng(1), 'uk'));
    expect(given.blanks[0]!.why).toBeUndefined();
    // G minor, major 7th above G is F sharp: the signature (B flat, E flat) does not give it
    const raised = payloadOf(intervalWrite.generate(parse({ keys: [minor('G')], numbers: [7], by: 'quality', forms: ['harmonic'] }), createRng(1), 'uk'));
    expect(raised.blanks[0]!.why).toBe('The key signature does not give F♯: write a sharp.');
    // with accidentals: C minor's B natural against the B flat in its signature
    const natural = payloadOf(intervalWrite.generate(parse({ keys: [minor('C')], numbers: [7], by: 'quality', forms: ['harmonic'], signature: 'accidentals' }), createRng(1), 'uk'));
    expect(natural.blanks[0]!.why).toBe('C minor has B♭ in its signature: write a natural.');
    const own = payloadOf(intervalWrite.generate(parse({ keys: [major('B', -1)], numbers: [4], signature: 'accidentals' }), createRng(1), 'uk'));
    expect(own.blanks[0]!.why).toBe('B♭ major has two flats, B♭ and E♭.');
  });

  it('marking: a wrong note names the first wrong blank, with the why when it fits', () => {
    const q = intervalWrite.generate(parse({ keys: [minor('G')], numbers: [7], by: 'quality', forms: ['harmonic'] }), createRng(1), 'uk');
    const result = placeNotes.mark(payloadOf(q), written('F5'));
    expect(result.correct).toBe(false);
    expect(result.reason).toContain('The key signature does not give F♯: write a sharp.');
  });

  it('bass clef: the tonic sits in the stave (E2, G2) and the 8th stays on the stave', () => {
    const q = payloadOf(intervalWrite.generate(parse({ keys: [major('E')], numbers: [8], clef: 'bass' }), createRng(1), 'uk'));
    const [t, u] = q.passage.bars[0]!.events.map((e) => pitch.formatPitch(pitchesIn(e)[0]!));
    expect([t, u]).toEqual(['E2', 'E3']);
  });

  it('refuses a key with more than four sharps or flats', () => {
    expect(paramsSchema.safeParse({ keys: [major('B')] }).success).toBe(false);
  });

  it('US text: no UK term outside a link in the prompt', () => {
    const q = intervalWrite.generate(parse({ keys: ['D'] }), createRng(1), 'us');
    expect(q.prompt).not.toMatch(/stave|bar|tone/i);
  });
});
