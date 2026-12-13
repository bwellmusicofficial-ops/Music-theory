import { describe, expect, it } from 'vitest';
import { pitch } from '@/engine/pitch';
import { createRng } from '@/engine/rng';
import { recordingRng, runBattery } from '../shared/test-kit';
import { intervalQuality, paramsSchema } from './index';

const minor = (letter: string, accidental = 0) => ({ tonic: { letter, accidental }, mode: 'minor' });
const major = (letter: string, accidental = 0) => ({ tonic: { letter, accidental }, mode: 'major' });
const ALL_KEYS = [
  ...['C', 'G', 'D', 'F', 'A'],
  major('B', -1), major('E', -1), major('E'), major('A', -1),
  minor('A'), minor('E'), minor('D'), minor('B'), minor('F', 1), minor('C', 1), minor('G'), minor('C'), minor('F'),
];

runBattery({
  generator: intervalQuality as never,
  minDistinct: 20,
  sets: [
    { name: 'defaults', params: {} },
    { name: 'full, defaults', params: { ask: 'full' } },
    { name: 'full, four options, every Grade 3 key, bass', params: { ask: 'full', options: 4, clef: 'bass', keys: ALL_KEYS } },
    { name: 'type, every Grade 3 key', params: { keys: ALL_KEYS } },
    { name: 'full, two options, 2nd only', params: { ask: 'full', options: 2, numbers: [2], keys: ALL_KEYS } },
    { name: 'full, four options, octave only', params: { ask: 'full', options: 4, numbers: [8], keys: ALL_KEYS } },
  ],
});

const parse = (input: object) => paramsSchema.parse(input);
interface Opt { id: string; face: { text: string }; reason?: string }
interface Payload { options: Opt[]; correct: string; exhibit: { passage: { bars: { events: { pitches: object[] }[] }[] } } }
const payloadOf = (q: { payload: unknown }) => q.payload as Payload;
const correctText = (q: { payload: unknown }) => {
  const p = payloadOf(q);
  return p.options.find((o) => o.id === p.correct)!.face.text;
};
const notesOf = (q: { payload: unknown }) => payloadOf(q).exhibit.passage.bars[0]!.events.map((e) => pitch.formatPitch(e.pitches[0] as never));

describe('interval-quality spec', () => {
  it('rng calls: key, number, the form only for a minor key; the shuffle only for ask full', () => {
    const keys = [major('C'), minor('A')];
    const a = recordingRng([0, 0]);
    intervalQuality.generate(parse({ keys }), a.rng, 'uk');
    expect(a.calls).toEqual(['pick', 'pick']);
    const b = recordingRng([1, 0, 0]);
    intervalQuality.generate(parse({ keys }), b.rng, 'uk');
    expect(b.calls).toEqual(['pick', 'pick', 'pick']);
    const c = recordingRng([1, 0, 0]);
    intervalQuality.generate(parse({ keys, ask: 'full' }), c.rng, 'uk');
    expect(c.calls).toEqual(['pick', 'pick', 'pick', 'shuffle']);
    const d = recordingRng([0, 0]);
    intervalQuality.generate(parse({ keys, ask: 'full' }), d.rng, 'uk');
    expect(d.calls).toEqual(['pick', 'pick', 'shuffle']);
  });

  it('ask type: Perfect, Major, Minor in that fixed order, linked, and the number is in the prompt', () => {
    const q = intervalQuality.generate(parse({ keys: ['C'], numbers: [3] }), createRng(1), 'uk');
    expect(payloadOf(q).options.map((o) => o.face.text)).toEqual(['[[perfect-interval|Perfect]]', '[[major-interval|Major]]', '[[minor-interval|Minor]]']);
    expect(q.prompt).toBe('What type of 3rd is this?');
    expect(correctText(q)).toBe('[[major-interval|Major]]');
    expect(notesOf(q)).toEqual(['C4', 'E4']);
  });

  it('a minor key is named in the prompt (owner ruling 11), a major key is not', () => {
    const q = intervalQuality.generate(parse({ keys: [minor('F', 1)], numbers: [6], forms: ['melodic'] }), createRng(1), 'uk');
    expect(q.prompt).toBe('In F♯ minor, what type of 6th is this?');
  });

  it('hand-checked qualities above the tonic, from the engine-checked table in docs section 6 (type)', () => {
    // [key, form, number, expected type]
    const rows: [object, string, number, string][] = [
      [minor('F', 1), 'harmonic', 2, 'Major'], [minor('F', 1), 'harmonic', 3, 'Minor'], [minor('F', 1), 'harmonic', 4, 'Perfect'],
      [minor('F', 1), 'harmonic', 5, 'Perfect'], [minor('F', 1), 'harmonic', 6, 'Minor'], [minor('F', 1), 'melodic', 6, 'Major'],
      [minor('F', 1), 'harmonic', 7, 'Major'], [minor('F', 1), 'natural', 7, 'Minor'], [minor('F', 1), 'harmonic', 8, 'Perfect'],
      [minor('C', 1), 'harmonic', 2, 'Major'], [minor('C', 1), 'harmonic', 3, 'Minor'], [minor('C', 1), 'harmonic', 6, 'Minor'],
      [minor('C', 1), 'melodic', 6, 'Major'], [minor('C', 1), 'harmonic', 7, 'Major'], [minor('C', 1), 'natural', 7, 'Minor'],
      [minor('G'), 'harmonic', 2, 'Major'], [minor('G'), 'harmonic', 3, 'Minor'], [minor('G'), 'harmonic', 6, 'Minor'],
      [minor('G'), 'melodic', 6, 'Major'], [minor('G'), 'harmonic', 7, 'Major'], [minor('G'), 'natural', 7, 'Minor'],
      [major('B', -1), 'harmonic', 2, 'Major'], [major('B', -1), 'harmonic', 3, 'Major'], [major('B', -1), 'harmonic', 4, 'Perfect'],
      [major('B', -1), 'harmonic', 5, 'Perfect'], [major('B', -1), 'harmonic', 6, 'Major'], [major('B', -1), 'harmonic', 7, 'Major'],
      [major('A', -1), 'harmonic', 2, 'Major'], [major('A', -1), 'harmonic', 3, 'Major'], [major('A', -1), 'harmonic', 4, 'Perfect'],
      [major('A', -1), 'harmonic', 6, 'Major'], [major('A', -1), 'harmonic', 7, 'Major'], [major('A', -1), 'harmonic', 8, 'Perfect'],
    ];
    for (const [key, form, n, expected] of rows) {
      const q = intervalQuality.generate(parse({ keys: [key], forms: [form], numbers: [n] }), createRng(2), 'uk');
      expect(correctText(q), `${JSON.stringify(key)} ${form} ${n}`).toBe(`[[${expected.toLowerCase()}-interval|${expected}]]`);
    }
  });

  it('the melodic 6th of F sharp minor is D sharp, the harmonic 6th is D; the natural 7th is E, the harmonic E sharp', () => {
    const f = (form: string, n: number) => notesOf(intervalQuality.generate(parse({ keys: [minor('F', 1)], forms: [form], numbers: [n] }), createRng(2), 'uk'))[1];
    expect(f('melodic', 6)).toBe('D#5');
    expect(f('harmonic', 6)).toBe('D5');
    expect(f('natural', 7)).toBe('E5');
    expect(f('harmonic', 7)).toBe('E#5');
  });

  it('reasons for ask type, worked by hand: A major 2nd is B, 2 semitones', () => {
    const q = intervalQuality.generate(parse({ keys: ['A'], numbers: [2] }), createRng(1), 'uk');
    const [perfect, , minorOpt] = payloadOf(q).options;
    expect(perfect!.reason).toBe('Only 4ths, 5ths and 8ths can be perfect. This 2nd is B, 2 [[semitone|semitones]] above A, which makes it [[major-interval|major]].');
    expect(minorOpt!.reason).toBe('B is 2 [[semitone|semitones]] above A. A [[minor-interval|minor]] 2nd would be 1 [[semitone|semitone]], so this is a [[major-interval|major]] 2nd.');
  });

  it('reasons for ask type: a perfect 5th is never major or minor', () => {
    const q = intervalQuality.generate(parse({ keys: ['G'], numbers: [5] }), createRng(1), 'uk');
    const [, major, minorOpt] = payloadOf(q).options;
    const text = '4ths, 5ths and 8ths are never major or minor. The upper note, D, is a [[perfect-interval|perfect]] 5th above G.';
    expect(major!.reason).toBe(text);
    expect(minorOpt!.reason).toBe(text);
  });

  it('US text says half steps inside the reasons', () => {
    const q = intervalQuality.generate(parse({ keys: ['A'], numbers: [2] }), createRng(1), 'us');
    expect(payloadOf(q).options[0]!.reason).toContain('[[semitone|half steps]]');
  });

  it('ask full: the right answer is "{Quality} {n}th", wrong options come in the stated order', () => {
    // C major 3rd: major 3rd right; wrong in order: minor 3rd (same number), then the key's 4th, then its 2nd
    const q = intervalQuality.generate(parse({ keys: ['C'], numbers: [3], ask: 'full', options: 4 }), createRng(1), 'uk');
    const texts = payloadOf(q).options.map((o) => o.face.text).sort();
    expect(texts).toEqual(['[[major-interval|Major]] 2nd', '[[major-interval|Major]] 3rd', '[[minor-interval|Minor]] 3rd', '[[perfect-interval|Perfect]] 4th'].sort());
    expect(correctText(q)).toBe('[[major-interval|Major]] 3rd');
    const minorThird = payloadOf(q).options.find((o) => o.face.text === '[[minor-interval|Minor]] 3rd')!;
    expect(minorThird.reason).toBe('A [[minor-interval|minor]] 3rd would be 3 [[semitone|semitones]] above C. This note, E, is 4 [[semitone|semitones]] above: a [[major-interval|major]] 3rd.');
  });

  it('ask full with two options offers just the other major or minor, or the 3rd up for a perfect interval', () => {
    const q = intervalQuality.generate(parse({ keys: ['C'], numbers: [6], ask: 'full', options: 2 }), createRng(1), 'uk');
    expect(payloadOf(q).options.map((o) => o.face.text).sort()).toEqual(['[[major-interval|Major]] 6th', '[[minor-interval|Minor]] 6th']);
    const five = intervalQuality.generate(parse({ keys: ['C'], numbers: [5], ask: 'full', options: 2 }), createRng(1), 'uk');
    expect(payloadOf(five).options.map((o) => o.face.text).sort()).toEqual(['[[major-interval|Major]] 6th', '[[perfect-interval|Perfect]] 5th']);
  });

  it('ask full in a minor key offers the other form of the 6th or 7th', () => {
    // A minor harmonic 7th is G sharp (major 7th); the natural form is a minor 7th
    const q = intervalQuality.generate(parse({ keys: [minor('A')], numbers: [7], forms: ['harmonic'], ask: 'full', options: 3 }), createRng(1), 'uk');
    expect(correctText(q)).toBe('[[major-interval|Major]] 7th');
    expect(payloadOf(q).options.map((o) => o.face.text)).toContain('[[minor-interval|Minor]] 7th');
  });

  it('the options and numbers schema: type takes no options; repeats and big keys are refused', () => {
    expect(paramsSchema.safeParse({ options: 3 }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'full', options: 3 }).success).toBe(true);
    expect(paramsSchema.safeParse({ numbers: [1] }).success).toBe(false);
    expect(paramsSchema.safeParse({ keys: [major('B')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ numbers: [3, 3] }).success).toBe(false);
  });

  it('bass clef uses the tonic octave of the key', () => {
    const q = intervalQuality.generate(parse({ keys: [minor('B')], numbers: [3], clef: 'bass' }), createRng(1), 'uk');
    expect(notesOf(q)).toEqual(['B2', 'D3']);
  });
});
