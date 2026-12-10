import { describe, expect, it } from 'vitest';
import { createRng } from '@/engine/rng';
import { D } from '../shared/params';
import { recordingRng, runBattery } from '../shared/test-kit';
import { chooseNoteValue, paramsSchema } from './index';

const parse = (input: object) => paramsSchema.parse(input);
const all = [D('semibreve'), D('minim'), D('crotchet'), D('quaver'), D('semiquaver')];

runBattery({
  generator: chooseNoteValue as never,
  sets: [
    { name: 'name, notes (defaults)', params: {} },
    { name: 'name, five notes, four options', params: { values: all, options: 4 } },
    { name: 'name, rests', params: { kind: 'rest', values: all, options: 3 } },
    { name: 'beats, notes with a dotted value', params: { question: 'beats', values: [D('minim', 1), D('minim'), D('crotchet'), D('quaver')], options: 4 } },
    { name: 'beats, rests', params: { question: 'beats', kind: 'rest', values: all } },
    { name: 'longer, two options', params: { question: 'longer', values: all, options: 2 } },
    { name: 'longest, four notes', params: { question: 'longer', values: all, options: 4 } },
    { name: 'shortest, rests', params: { question: 'shorter', kind: 'rest', values: all, options: 3 } },
    { name: 'whole bar in 4/4', params: { question: 'whole-bar', kind: 'rest', options: 4 } },
    { name: 'whole bar in 3/4', params: { question: 'whole-bar', kind: 'rest', options: 4, time: { beats: 3, beatUnit: 4 } } },
    { name: 'whole bar in 2/4', params: { question: 'whole-bar', kind: 'rest', options: 3, time: { beats: 2, beatUnit: 4 } } },
    { name: 'whole bar in 4/2 (the breve rest)', params: { question: 'whole-bar', kind: 'rest', options: 4, time: { beats: 4, beatUnit: 2 } } },
    { name: 'whole bar in 4/2, two options', params: { question: 'whole-bar', kind: 'rest', time: { beats: 4, beatUnit: 2 } } },
    { name: 'whole bar in 2/2, 6/8 and 3/8', params: { question: 'whole-bar', kind: 'rest', options: 4, time: { beats: 6, beatUnit: 8 } } },
    { name: 'name, breve and demisemiquaver', params: { values: [D('breve'), D('semibreve'), D('semiquaver'), D('demisemiquaver')], options: 3 } },
    { name: 'name, rests down to the demisemiquaver rest', params: { kind: 'rest', values: [D('breve'), D('minim'), D('quaver'), D('demisemiquaver')], options: 4 } },
    { name: 'longer, with a dotted semiquaver', params: { question: 'longer', values: [D('semiquaver', 1), D('semiquaver'), D('demisemiquaver')], options: 3 } },
    { name: 'shorter, breve to demisemiquaver', params: { question: 'shorter', values: [D('breve'), D('crotchet'), D('demisemiquaver')], options: 2 } },
    { name: 'beats, breve in 2/2', params: { question: 'beats', time: { beats: 2, beatUnit: 2 }, values: [D('breve'), D('semibreve'), D('minim'), D('crotchet')], options: 4 } },
    { name: 'beats, quavers in 3/8', params: { question: 'beats', time: { beats: 3, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver')], options: 3 } },
    { name: 'beats, breve rests', params: { question: 'beats', kind: 'rest', values: [D('breve'), D('semibreve'), D('minim')], options: 3 } },
    { name: 'name in 6/8, semiquavers counted in demisemiquavers', params: { time: { beats: 6, beatUnit: 8 }, values: [D('crotchet'), D('quaver'), D('semiquaver')], options: 3 } },
    { name: 'name in 2/2, semiquavers counted in demisemiquavers', params: { time: { beats: 2, beatUnit: 2 }, values: [D('crotchet'), D('quaver'), D('semiquaver')], options: 3 } },
  ],
});

describe('choose-note-value spec', () => {
  it('rejects bad params', () => {
    expect(paramsSchema.safeParse({ values: [D('crotchet')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ values: [D('crotchet'), D('crotchet')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ options: 3 }).success).toBe(false);
    expect(paramsSchema.safeParse({ question: 'whole-bar' }).success).toBe(false);
    expect(paramsSchema.safeParse({ kind: 'rest', values: [D('minim', 1), D('minim')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ values: [D('quaver', 1), D('quaver')] }).success).toBe(true);
    // A dotted semiquaver is three demisemiquavers: allowed since Grade 2 (spec 4.3).
    expect(paramsSchema.safeParse({ values: [D('semiquaver', 1), D('quaver')] }).success).toBe(true);
    expect(paramsSchema.safeParse({ values: [D('semiquaver', 2), D('quaver')] }).success).toBe(false);
  });

  it('name: pick, shuffle(others), final shuffle', () => {
    const { rng, calls, lists } = recordingRng([1]);
    chooseNoteValue.generate(parse({ values: all, options: 3 }), rng, 'uk');
    expect(calls).toEqual(['pick', 'shuffle', 'shuffle']);
    expect(lists[0]).toEqual(all);
    expect(lists[1]).toEqual([all[0], all[2], all[3], all[4]]);
  });

  it('longer: shuffle(values), final shuffle', () => {
    const { rng, calls } = recordingRng();
    chooseNoteValue.generate(parse({ question: 'longer', values: all, options: 3 }), rng, 'uk');
    expect(calls).toEqual(['shuffle', 'shuffle']);
  });

  it('whole-bar: shuffle(distractors), final shuffle; the semibreve rest is correct', () => {
    const { rng, calls } = recordingRng();
    const out = chooseNoteValue.generate(parse({ question: 'whole-bar', kind: 'rest', options: 4, time: { beats: 3, beatUnit: 4 } }), rng, 'uk');
    expect(calls).toEqual(['shuffle', 'shuffle']);
    const payload = out.payload as { options: { id: string; face: { glyph: { duration: { value: string; dots: number } } }; reason?: string }[]; correct: string };
    const right = payload.options.find((o) => o.id === payload.correct)!;
    expect(right.face.glyph.duration).toEqual(D('semibreve'));
    // 3/4: the dotted minim rest is the plausible mistake
    const dotted = payload.options.find((o) => o.face.glyph.duration.dots === 1)!;
    expect(dotted.reason).toContain('does last 3 beats');
  });

  it('example: name a minim rest', () => {
    const { rng } = recordingRng([1]);
    const out = chooseNoteValue.generate(parse({ kind: 'rest', values: [D('crotchet'), D('minim'), D('semibreve')], options: 3 }), rng, 'uk');
    expect(out.prompt).toBe('Which of these is the [[minim-rest|minim rest]]?');
    expect(out.payload).toEqual({
      options: [
        { id: 'a', face: { kind: 'glyph', glyph: { kind: 'rest', duration: D('minim') } } },
        {
          id: 'b',
          face: { kind: 'glyph', glyph: { kind: 'rest', duration: D('crotchet') } },
          reason: 'That symbol lasts 1 beat, so it is the [[crotchet-rest|crotchet rest]]. The [[minim-rest|minim rest]] lasts 2 beats.',
        },
        {
          id: 'c',
          face: { kind: 'glyph', glyph: { kind: 'rest', duration: D('semibreve') } },
          reason: 'That symbol lasts 4 beats, so it is the [[semibreve-rest|semibreve rest]]. The [[minim-rest|minim rest]] lasts 2 beats.',
        },
      ],
      correct: 'a',
    });
  });

  it('US text uses quarter, half and whole rests', () => {
    const out = chooseNoteValue.generate(parse({ kind: 'rest', values: all, question: 'beats' }), createRng(3), 'us');
    expect(out.prompt).toMatch(/^Which rest lasts /);
    expect(JSON.stringify(out.payload)).toMatch(/quarter rest|half rest|whole rest|eighth rest|sixteenth rest/);
  });
});

// --- Grades 2 and 3 (task C1b, docs/generators-grades-2-3.md 4.3) ------------------------------------------------

type Opts = { options: { id: string; face: { glyph: { duration: { value: string; dots: number } } }; reason?: string }[]; correct: string };
const optsOf = (out: { payload: unknown }) => out.payload as Opts;

describe('choose-note-value: Grades 2 and 3', () => {
  it('accepts the breve, the demisemiquaver and the dotted semiquaver, and any Grade 1 to 3 time', () => {
    expect(paramsSchema.safeParse({ values: [D('breve'), D('semibreve')] }).success).toBe(true);
    expect(paramsSchema.safeParse({ values: [D('demisemiquaver'), D('semiquaver')] }).success).toBe(true);
    expect(paramsSchema.safeParse({ kind: 'rest', values: [D('demisemiquaver'), D('breve')] }).success).toBe(true);
    for (const time of [{ beats: 2, beatUnit: 2 }, { beats: 3, beatUnit: 2 }, { beats: 4, beatUnit: 2 }, { beats: 3, beatUnit: 8 }, { beats: 6, beatUnit: 8 }, { beats: 9, beatUnit: 8 }, { beats: 12, beatUnit: 8 }]) {
      expect(paramsSchema.safeParse({ time }).success).toBe(true);
    }
    expect(paramsSchema.safeParse({ time: { beats: 4, beatUnit: 8 } }).success).toBe(false);
    // Rests are still never dotted, and a double-dotted value is still refused.
    expect(paramsSchema.safeParse({ kind: 'rest', values: [D('semiquaver', 1), D('quaver')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ values: [D('demisemiquaver', 1), D('quaver')] }).success).toBe(false);
  });

  it('`beats` refuses eighth-beat values (the answer would read "lasts 1 demisemiquaver") and 2/2 semiquavers', () => {
    expect(paramsSchema.safeParse({ question: 'beats', values: [D('demisemiquaver'), D('quaver')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ question: 'beats', values: [D('semiquaver', 1), D('quaver')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ question: 'beats', values: [D('breve'), D('quaver')] }).success).toBe(true);
    expect(paramsSchema.safeParse({ question: 'beats', time: { beats: 2, beatUnit: 2 }, values: [D('semiquaver'), D('quaver')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ question: 'beats', time: { beats: 2, beatUnit: 2 }, values: [D('crotchet'), D('quaver')] }).success).toBe(true);
  });

  it('whole-bar in 4/2: the breve rest is right; the semibreve rest is always the first wrong option', () => {
    const { rng, calls, lists } = recordingRng();
    const out = chooseNoteValue.generate(parse({ question: 'whole-bar', kind: 'rest', options: 4, time: { beats: 4, beatUnit: 2 } }), rng, 'uk');
    expect(calls).toEqual(['shuffle', 'shuffle']);
    expect(lists[0]).toEqual([D('minim'), D('crotchet'), D('quaver')]);
    expect(out.prompt).toBe('A whole [[bar|bar]] of silence in 4/2. Which rest do you write?');
    const o = optsOf(out);
    // recordingRng keeps the order: right first, then the semibreve rest, then the shuffled distractors.
    expect(o.options.map((x) => x.face.glyph.duration)).toEqual([D('breve'), D('semibreve'), D('minim'), D('crotchet')]);
    expect(o.correct).toBe('a');
    expect(o.options[1]!.reason).toBe(
      'A [[semibreve-rest|semibreve rest]] lasts only 2 [[minim|minim]] beats, but this [[bar|bar]] has 4 [[minim|minim]] beats. Silence for a whole [[bar|bar]] of 4/2 is the [[breve-rest|breve rest]].',
    );
    expect(o.options[3]!.reason).toBe(
      'A [[crotchet-rest|crotchet rest]] lasts only ½ [[minim|minim]] beat, but this [[bar|bar]] has 4 [[minim|minim]] beats. Silence for a whole [[bar|bar]] of 4/2 is the [[breve-rest|breve rest]].',
    );
  });

  it('whole-bar in 4/2 with two options is the breve rest against the semibreve rest', () => {
    for (let seed = 0; seed < 30; seed += 1) {
      const o = optsOf(chooseNoteValue.generate(parse({ question: 'whole-bar', kind: 'rest', time: { beats: 4, beatUnit: 2 } }), createRng(seed), 'uk'));
      expect(o.options.map((x) => x.face.glyph.duration.value).sort()).toEqual(['breve', 'semibreve']);
      expect(o.options.find((x) => x.id === o.correct)!.face.glyph.duration.value).toBe('breve');
    }
  });

  it('whole-bar in every other time is still the semibreve rest, and the old words are unchanged', () => {
    for (const time of [{ beats: 2, beatUnit: 4 }, { beats: 3, beatUnit: 4 }, { beats: 4, beatUnit: 4 }, { beats: 2, beatUnit: 2 }, { beats: 3, beatUnit: 2 }, { beats: 3, beatUnit: 8 }, { beats: 6, beatUnit: 8 }, { beats: 9, beatUnit: 8 }, { beats: 12, beatUnit: 8 }]) {
      for (let seed = 0; seed < 20; seed += 1) {
        const o = optsOf(chooseNoteValue.generate(parse({ question: 'whole-bar', kind: 'rest', options: 4, time }), createRng(seed), 'uk'));
        expect(o.options.find((x) => x.id === o.correct)!.face.glyph.duration).toEqual(D('semibreve'));
        expect(o.options.some((x) => x.face.glyph.duration.value === 'breve')).toBe(false);
      }
    }
  });

  it('name with an eighth-beat value counts every length in demisemiquavers', () => {
    // pick index 1 of [breve, semibreve, semiquaver, demisemiquaver] is the semibreve
    const { rng } = recordingRng([1]);
    const out = chooseNoteValue.generate(parse({ values: [D('breve'), D('semibreve'), D('semiquaver'), D('demisemiquaver')], options: 4 }), rng, 'uk');
    expect(out.prompt).toBe('Which of these is the [[semibreve|semibreve]]?');
    const o = optsOf(out);
    expect(o.options.map((x) => x.face.glyph.duration.value)).toEqual(['semibreve', 'breve', 'semiquaver', 'demisemiquaver']);
    expect(o.options[1]!.reason).toBe('That symbol is as long as 64 [[demisemiquaver|demisemiquavers]], so it is the [[breve|breve]]. The [[semibreve|semibreve]] is as long as 32 [[demisemiquaver|demisemiquavers]].');
    expect(o.options[2]!.reason).toBe('That symbol is as long as 2 [[demisemiquaver|demisemiquavers]], so it is the [[semiquaver|semiquaver]]. The [[semibreve|semibreve]] is as long as 32 [[demisemiquaver|demisemiquavers]].');
    expect(o.options[3]!.reason).toBe('That symbol is as long as 1 [[demisemiquaver|demisemiquaver]], so it is the [[demisemiquaver|demisemiquaver]]. The [[semibreve|semibreve]] is as long as 32 [[demisemiquaver|demisemiquavers]].');
  });

  it('longer and shorter with a dotted semiquaver: 3 demisemiquavers against 2 and 1', () => {
    const out = chooseNoteValue.generate(parse({ question: 'shorter', values: [D('semiquaver', 1), D('semiquaver'), D('demisemiquaver')], options: 3 }), recordingRng().rng, 'uk');
    const o = optsOf(out);
    expect(o.options.find((x) => x.id === o.correct)!.face.glyph.duration).toEqual(D('demisemiquaver'));
    const dotted = o.options.find((x) => x.face.glyph.duration.dots === 1)!;
    expect(dotted.reason).toBe('That dotted [[semiquaver|semiquaver]] is as long as 3 [[demisemiquaver|demisemiquavers]]. The [[demisemiquaver|demisemiquaver]] is as long as only 1 [[demisemiquaver|demisemiquaver]], which is shorter.');
  });

  it('the time sets the beat wording: minim beats in 2/2, quaver beats in 3/8, quavers in 6/8', () => {
    const two = chooseNoteValue.generate(parse({ question: 'beats', time: { beats: 2, beatUnit: 2 }, values: [D('semibreve'), D('minim'), D('crotchet')], options: 3 }), recordingRng([0]).rng, 'uk');
    expect(two.prompt).toBe('Which note lasts 2 [[minim|minim]] beats?');
    expect(optsOf(two).options[1]!.reason).toBe('That note lasts 1 [[minim|minim]] beat, not 2 [[minim|minim]] beats. It is the [[minim|minim]].');
    const eight = chooseNoteValue.generate(parse({ question: 'beats', time: { beats: 3, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver')], options: 3 }), recordingRng([0]).rng, 'uk');
    expect(eight.prompt).toBe('Which note lasts 3 [[quaver|quaver]] beats?');
    const six = chooseNoteValue.generate(parse({ question: 'beats', time: { beats: 6, beatUnit: 8 }, values: [D('crotchet', 1), D('crotchet'), D('quaver')], options: 3 }), recordingRng([0]).rng, 'uk');
    expect(six.prompt).toBe('Which note lasts 3 [[quaver|quavers]]?');
    // US: half note beats.
    const us = chooseNoteValue.generate(parse({ question: 'beats', time: { beats: 2, beatUnit: 2 }, values: [D('semibreve'), D('minim'), D('crotchet')] }), recordingRng([0]).rng, 'us');
    expect(us.prompt).toBe('Which note lasts 2 [[minim|half note]] beats?');
  });

  it('in 2/2 a pool with semiquavers counts demisemiquavers rather than writing "1 semiquaver"', () => {
    const out = chooseNoteValue.generate(parse({ time: { beats: 2, beatUnit: 2 }, values: [D('crotchet'), D('semiquaver'), D('quaver')], options: 3 }), recordingRng([0]).rng, 'uk');
    expect(JSON.stringify(out.payload)).toContain('demisemiquavers');
  });
});
