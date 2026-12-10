import { describe, expect, it } from 'vitest';
import { D } from '../shared/params';
import { recordingRng, runBattery } from '../shared/test-kit';
import { orderNoteValues, paramsSchema } from './index';

const parse = (input: object) => paramsSchema.parse(input);
const six = [D('semibreve'), D('minim', 1), D('minim'), D('crotchet'), D('quaver'), D('semiquaver')];

runBattery({
  generator: orderNoteValues as never,
  sets: [
    { name: 'defaults', params: {} },
    { name: 'six notes with a dotted one', params: { values: six, count: 6 } },
    { name: 'four of six, longest first', params: { values: six, count: 4, direction: 'longest-first' } },
    { name: 'rests, either direction', params: { kind: 'rest', values: [D('semibreve'), D('minim'), D('crotchet'), D('quaver')], direction: 'either' } },
    { name: 'three of three', params: { count: 3 } },
    { name: 'breve to quaver', params: { values: [D('breve'), D('semibreve'), D('minim'), D('quaver')], count: 4, direction: 'either' } },
    { name: 'breve rests', params: { kind: 'rest', values: [D('breve'), D('semibreve'), D('minim'), D('crotchet')], direction: 'longest-first' } },
    { name: 'down to the demisemiquaver', params: { values: [D('demisemiquaver'), D('semiquaver'), D('quaver'), D('breve')], count: 4, direction: 'either' } },
    { name: 'demisemiquaver rests, three of five', params: { kind: 'rest', values: [D('demisemiquaver'), D('semiquaver'), D('quaver'), D('crotchet'), D('breve')], count: 3 } },
    { name: 'dotted semiquaver', params: { values: [D('semiquaver', 1), D('semiquaver'), D('demisemiquaver'), D('quaver')], count: 4 } },
  ],
});

describe('order-note-values spec', () => {
  it('rejects a count above the pool', () => {
    expect(paramsSchema.safeParse({ count: 4 }).success).toBe(false);
    expect(paramsSchema.safeParse({ count: 3 }).success).toBe(true);
  });

  it('either: pick, shuffle(values), shuffle(shown)', () => {
    const { rng, calls } = recordingRng();
    orderNoteValues.generate(parse({ direction: 'either' }), rng, 'uk');
    expect(calls).toEqual(['pick', 'shuffle', 'shuffle']);
    const fixed = recordingRng();
    orderNoteValues.generate(parse({}), fixed.rng, 'uk');
    expect(fixed.calls).toEqual(['shuffle', 'shuffle']);
  });

  it('example: the spec JSON (rotated start)', () => {
    const { rng } = recordingRng();
    const out = orderNoteValues.generate(parse({}), rng, 'uk');
    expect(out.prompt).toBe('Put these in order, shortest first.');
    expect(out.payload).toEqual({
      items: [
        { id: 'minim', face: { kind: 'glyph', glyph: { kind: 'note', duration: D('minim') } } },
        { id: 'semibreve', face: { kind: 'glyph', glyph: { kind: 'note', duration: D('semibreve') } } },
        { id: 'crotchet', face: { kind: 'glyph', glyph: { kind: 'note', duration: D('crotchet') } } },
      ],
      correctOrder: ['crotchet', 'minim', 'semibreve'],
      ends: { first: 'shortest', last: 'longest' },
      reason:
        'Shortest to longest: [[crotchet|crotchet]] 1 beat, [[minim|minim]] 2 beats, [[semibreve|semibreve]] 4 beats.',
    });
  });
});

// --- Grades 2 and 3 (task C1b, docs/generators-grades-2-3.md 4.5) ------------------------------------------------

type Payload = { items: { id: string }[]; correctOrder: string[]; reason: string };

describe('order-note-values: Grades 2 and 3', () => {
  it('accepts the breve, the demisemiquaver and the dotted semiquaver', () => {
    expect(paramsSchema.safeParse({ values: [D('breve'), D('semibreve'), D('minim')] }).success).toBe(true);
    expect(paramsSchema.safeParse({ values: [D('demisemiquaver'), D('semiquaver'), D('quaver')] }).success).toBe(true);
    expect(paramsSchema.safeParse({ values: [D('semiquaver', 1), D('semiquaver'), D('quaver')] }).success).toBe(true);
    expect(paramsSchema.safeParse({ kind: 'rest', values: [D('semiquaver', 1), D('semiquaver'), D('quaver')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ values: [D('demisemiquaver', 1), D('semiquaver'), D('quaver')] }).success).toBe(false);
  });

  it('breve to demisemiquaver: the order is by length and the reason lists names only', () => {
    const { rng, calls } = recordingRng();
    const out = orderNoteValues.generate(parse({ values: [D('breve'), D('quaver'), D('demisemiquaver'), D('semiquaver')], count: 4 }), rng, 'uk');
    expect(calls).toEqual(['shuffle', 'shuffle']);
    const p = out.payload as Payload;
    expect(p.correctOrder).toEqual(['demisemiquaver', 'semiquaver', 'quaver', 'breve']);
    expect(p.reason).toBe('Shortest to longest: [[demisemiquaver|demisemiquaver]], [[semiquaver|semiquaver]], [[quaver|quaver]], [[breve|breve]].');
  });

  it('US names for the breve and demisemiquaver', () => {
    const out = orderNoteValues.generate(parse({ values: [D('breve'), D('quaver'), D('demisemiquaver')] }), recordingRng().rng, 'us');
    expect((out.payload as Payload).reason).toBe('Shortest to longest: [[demisemiquaver|thirty-second note]], [[quaver|eighth note]], [[breve|double whole note]].');
  });

  it('without an eighth-beat value the reason still lists the lengths; the breve is 8 beats', () => {
    const out = orderNoteValues.generate(parse({ values: [D('breve'), D('semibreve'), D('minim')], direction: 'longest-first' }), recordingRng().rng, 'uk');
    expect((out.payload as Payload).reason).toBe('Longest to shortest: [[breve|breve]] 8 beats, [[semibreve|semibreve]] 4 beats, [[minim|minim]] 2 beats.');
  });

  it('rests: the breve rest and the demisemiquaver rest have their own ids', () => {
    const out = orderNoteValues.generate(parse({ kind: 'rest', values: [D('breve'), D('demisemiquaver'), D('quaver')] }), recordingRng().rng, 'uk');
    expect((out.payload as Payload).correctOrder).toEqual(['demisemiquaver-rest', 'quaver-rest', 'breve-rest']);
    expect((out.payload as Payload).reason).toBe('Shortest to longest: [[demisemiquaver-rest|demisemiquaver rest]], [[quaver-rest|quaver rest]], [[breve-rest|breve rest]].');
  });
});
