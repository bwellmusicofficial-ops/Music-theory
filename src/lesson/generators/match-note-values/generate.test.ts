import { describe, expect, it } from 'vitest';
import { D } from '../shared/params';
import { recordingRng, runBattery } from '../shared/test-kit';
import { matchNoteValues, paramsSchema } from './index';

const parse = (input: object) => paramsSchema.parse(input);
const five = [D('semibreve'), D('minim'), D('crotchet'), D('quaver'), D('semiquaver')];

runBattery({
  generator: matchNoteValues as never,
  sets: [
    { name: 'beats, defaults', params: {} },
    { name: 'beats, five notes', params: { values: five } },
    { name: 'name, four notes', params: { match: 'name', values: five.slice(0, 4) } },
    { name: 'name, rests', params: { kind: 'rest', match: 'name', values: five } },
    { name: 'beats, rests', params: { kind: 'rest', values: five.slice(1) } },
    { name: 'beats, dotted', params: { values: [D('minim', 1), D('minim'), D('crotchet', 1), D('crotchet')] } },
    { name: 'beats, with the breve', params: { values: [D('breve'), D('semibreve'), D('minim')] } },
    { name: 'beats, breve rests', params: { kind: 'rest', values: [D('breve'), D('semibreve'), D('minim'), D('crotchet')] } },
    { name: 'beats, minim beats in 3/2', params: { time: { beats: 3, beatUnit: 2 }, values: [D('semibreve'), D('minim'), D('crotchet')] } },
    { name: 'name, with the demisemiquaver', params: { match: 'name', values: [D('quaver'), D('semiquaver'), D('demisemiquaver'), D('breve')] } },
    { name: 'name, demisemiquaver rests', params: { kind: 'rest', match: 'name', values: [D('quaver'), D('semiquaver'), D('demisemiquaver')] } },
    { name: 'count demisemiquavers', params: { match: 'count', unit: D('demisemiquaver'), values: [D('semiquaver'), D('quaver'), D('quaver', 1)] } },
    { name: 'count demisemiquavers, four values', params: { match: 'count', unit: D('demisemiquaver'), values: [D('semiquaver'), D('quaver'), D('quaver', 1), D('crotchet')] } },
    { name: 'count quavers, rests', params: { kind: 'rest', match: 'count', unit: D('quaver'), values: [D('crotchet'), D('minim'), D('semibreve'), D('breve')] } },
    { name: 'count crotchets with the breve', params: { match: 'count', unit: D('crotchet'), values: [D('minim'), D('semibreve'), D('breve')] } },
  ],
});

describe('match-note-values spec', () => {
  it('rejects pools that are too small or have equal lengths', () => {
    expect(paramsSchema.safeParse({ values: [D('crotchet'), D('minim')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ values: [D('crotchet'), D('minim'), D('crotchet')] }).success).toBe(false);
  });

  it('draws one shuffle for the left order, then shuffles the right side', () => {
    const { rng, calls } = recordingRng();
    const out = matchNoteValues.generate(parse({}), rng, 'uk');
    // The recording shuffle never reorders, so every attempt fails and the right side is rotated.
    expect(calls).toEqual(['shuffle', ...Array(10).fill('shuffle')]);
    const payload = out.payload as { left: { id: string; match: string }[]; right: { id: string }[] };
    expect(payload.right.map((r) => r.id)).toEqual(['r-minim', 'r-semibreve', 'r-crotchet']);
    expect(payload.left.map((l) => l.id)).toEqual(['crotchet', 'minim', 'semibreve']);
  });

  it('example: the spec JSON with the rotated right side', () => {
    const { rng } = recordingRng();
    const out = matchNoteValues.generate(parse({}), rng, 'uk');
    expect(out.prompt).toBe('Match each symbol with how long it lasts.');
    expect((out.payload as { left: { reason: string }[] }).left[1]!.reason).toBe(
      'The [[minim|minim]] lasts 2 beats, so it belongs with 2 beats.',
    );
  });
});

// --- Grades 2 and 3 (task C1b, docs/generators-grades-2-3.md 4.4) ------------------------------------------------

describe('match-note-values: Grades 2 and 3', () => {
  it('count needs a unit that is plain and shorter than every value, and whole counts from 2 to 16', () => {
    const ok = { match: 'count', unit: D('demisemiquaver'), values: [D('semiquaver'), D('quaver'), D('quaver', 1)] };
    expect(paramsSchema.safeParse(ok).success).toBe(true);
    expect(paramsSchema.safeParse({ ...ok, unit: undefined }).success).toBe(false);
    expect(paramsSchema.safeParse({ ...ok, unit: D('demisemiquaver', 1) }).success).toBe(false);
    // 4 values of 2 to 16 units; a breve is 64 demisemiquavers
    expect(paramsSchema.safeParse({ ...ok, values: [D('semiquaver'), D('quaver'), D('breve')] }).success).toBe(false);
    // not shorter than the unit
    expect(paramsSchema.safeParse({ ...ok, unit: D('quaver') }).success).toBe(false);
    // 16 units is allowed (a minim), 24 is not (a dotted minim)
    expect(paramsSchema.safeParse({ match: 'count', unit: D('demisemiquaver'), values: [D('semiquaver'), D('quaver'), D('minim')] }).success).toBe(true);
    expect(paramsSchema.safeParse({ match: 'count', unit: D('demisemiquaver'), values: [D('semiquaver'), D('quaver'), D('minim', 1)] }).success).toBe(false);
    // not a whole number: a dotted crotchet in minims
    expect(paramsSchema.safeParse({ match: 'count', unit: D('minim'), values: [D('semibreve'), D('breve'), D('crotchet', 1)] }).success).toBe(false);
  });

  it('`unit` is for count and `time` for beats; beats refuses eighth-beat values', () => {
    expect(paramsSchema.safeParse({ unit: D('quaver') }).success).toBe(false);
    expect(paramsSchema.safeParse({ match: 'name', time: { beats: 3, beatUnit: 2 } }).success).toBe(false);
    expect(paramsSchema.safeParse({ values: [D('demisemiquaver'), D('quaver'), D('crotchet')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ match: 'name', values: [D('demisemiquaver'), D('quaver'), D('crotchet')] }).success).toBe(true);
    expect(paramsSchema.safeParse({ values: [D('breve'), D('semibreve'), D('minim')] }).success).toBe(true);
  });

  it('count: the same rng calls as the other matches; the right side is the number of units', () => {
    const { rng, calls } = recordingRng();
    const out = matchNoteValues.generate(parse({ match: 'count', unit: D('demisemiquaver'), values: [D('semiquaver'), D('quaver'), D('quaver', 1)] }), rng, 'uk');
    expect(calls).toEqual(['shuffle', ...Array(10).fill('shuffle')]);
    expect(out.prompt).toBe('Match each symbol with how many [[demisemiquaver|demisemiquavers]] last as long.');
    const payload = out.payload as { left: { id: string; match: string; reason: string }[]; right: { id: string; face: { text: string } }[] };
    // Engine, checked by hand: semiquaver 2, quaver 4, dotted quaver 6 demisemiquavers.
    const text = (id: string) => payload.right.find((r) => r.id === id)!.face.text;
    expect(text('r-semiquaver')).toBe('2 [[demisemiquaver|demisemiquavers]]');
    expect(text('r-quaver')).toBe('4 [[demisemiquaver|demisemiquavers]]');
    expect(text('r-quaver-dotted')).toBe('6 [[demisemiquaver|demisemiquavers]]');
    expect(payload.left.find((l) => l.id === 'quaver-dotted')!.reason).toBe('The dotted [[quaver|quaver]] lasts as long as 6 [[demisemiquaver|demisemiquavers]].');
  });

  it('count in US words, and with rests', () => {
    const out = matchNoteValues.generate(parse({ kind: 'rest', match: 'count', unit: D('quaver'), values: [D('crotchet'), D('minim'), D('semibreve')] }), recordingRng().rng, 'us');
    expect(out.prompt).toBe('Match each symbol with how many [[quaver|eighth notes]] last as long.');
    const payload = out.payload as { left: { reason: string }[] };
    expect(payload.left.map((l) => l.reason)).toContain('The [[minim-rest|half rest]] lasts as long as 4 [[quaver|eighth notes]].');
  });

  it('name with an eighth-beat value writes demisemiquavers; without one the words are today\'s', () => {
    const named = matchNoteValues.generate(parse({ match: 'name', values: [D('quaver'), D('semiquaver'), D('demisemiquaver')] }), recordingRng().rng, 'uk');
    const left = (named.payload as { left: { id: string; reason: string }[] }).left;
    expect(left.find((l) => l.id === 'demisemiquaver')!.reason).toBe('This symbol is as long as 1 [[demisemiquaver|demisemiquaver]], so it is the [[demisemiquaver|demisemiquaver]].');
    expect(left.find((l) => l.id === 'quaver')!.reason).toBe('This symbol is as long as 4 [[demisemiquaver|demisemiquavers]], so it is the [[quaver|quaver]].');
    const old = matchNoteValues.generate(parse({ match: 'name', values: [D('crotchet'), D('minim'), D('semibreve')] }), recordingRng().rng, 'uk');
    expect((old.payload as { left: { reason: string }[] }).left[0]!.reason).toBe('This symbol lasts 1 beat, so it is the [[crotchet|crotchet]].');
  });

  it('beats with the breve: 8 beats; with a time: minim beats', () => {
    const out = matchNoteValues.generate(parse({ values: [D('breve'), D('semibreve'), D('minim')] }), recordingRng().rng, 'uk');
    const left = (out.payload as { left: { id: string; reason: string }[] }).left;
    expect(left.find((l) => l.id === 'breve')!.reason).toBe('The [[breve|breve]] lasts 8 beats, so it belongs with 8 beats.');
    const two = matchNoteValues.generate(parse({ time: { beats: 3, beatUnit: 2 }, values: [D('semibreve'), D('minim'), D('crotchet')] }), recordingRng().rng, 'uk');
    expect((two.payload as { left: { id: string; reason: string }[] }).left.find((l) => l.id === 'semibreve')!.reason).toBe(
      'The [[semibreve|semibreve]] lasts 2 [[minim|minim]] beats, so it belongs with 2 [[minim|minim]] beats.',
    );
  });
});
