import { describe, expect, it } from 'vitest';
import { D } from '../shared/params';
import { recordingRng, runBattery } from '../shared/test-kit';
import { countBeats, paramsSchema } from './index';

const parse = (input: object) => paramsSchema.parse(input);
const five = [D('semibreve'), D('minim'), D('crotchet'), D('quaver')];

runBattery({
  generator: countBeats as never,
  sets: [
    { name: 'dotted, defaults', params: {} },
    { name: 'dotted, four options, all values', params: { ask: 'dotted', values: [D('minim'), D('crotchet'), D('quaver'), D('semibreve')], options: 4 } },
    { name: 'tie, defaults', params: { ask: 'tie' } },
    { name: 'tie, four values', params: { ask: 'tie', values: five, options: 3 } },
    { name: 'exchange, defaults', params: { ask: 'exchange' } },
    { name: 'exchange, wide pool', params: { ask: 'exchange', values: [...five, D('semiquaver')], options: 3 } },
    { name: 'fits, defaults', params: { ask: 'fits' } },
    { name: 'fits, two times', params: { ask: 'fits', times: [{ beats: 3, beatUnit: 4 }, { beats: 4, beatUnit: 4 }], values: [D('minim'), D('crotchet')] } },
    { name: 'fits, quavers', params: { ask: 'fits', values: [D('crotchet'), D('quaver')] } },
    { name: 'fits, showing the bar', params: { ask: 'fits', showBar: true } },
    { name: 'fits, showing the bar, quavers', params: { ask: 'fits', showBar: true, values: [D('crotchet'), D('quaver')] } },
    { name: 'meaning, defaults', params: { ask: 'meaning' } },
    { name: 'meaning, four options', params: { ask: 'meaning', options: 4 } },
    { name: 'meaning, minim and quaver beats', params: { ask: 'meaning', options: 4, times: [{ beats: 2, beatUnit: 2 }, { beats: 3, beatUnit: 2 }, { beats: 3, beatUnit: 8 }] } },
    { name: 'meaning, compound time', params: { ask: 'meaning', options: 4, times: [{ beats: 6, beatUnit: 8 }, { beats: 9, beatUnit: 8 }, { beats: 12, beatUnit: 8 }] } },
    { name: 'meaning, mixed', params: { ask: 'meaning', times: [{ beats: 4, beatUnit: 4 }, { beats: 4, beatUnit: 2 }, { beats: 12, beatUnit: 8 }] } },
    { name: 'fits, minim and quaver beats', params: { ask: 'fits', times: [{ beats: 2, beatUnit: 4 }, { beats: 3, beatUnit: 2 }, { beats: 3, beatUnit: 8 }] } },
    { name: 'fits, listed, 2/2 and 4/2', params: { ask: 'fits', values: [D('semibreve'), D('minim'), D('crotchet')], times: [{ beats: 2, beatUnit: 2 }, { beats: 4, beatUnit: 2 }] } },
    { name: 'fits, showing a compound bar', params: { ask: 'fits', showBar: true, times: [{ beats: 6, beatUnit: 8 }, { beats: 9, beatUnit: 8 }, { beats: 4, beatUnit: 2 }] } },
    { name: 'fits, showing semiquavers in 3/8', params: { ask: 'fits', showBar: true, values: [D('quaver'), D('semiquaver'), D('crotchet')], times: [{ beats: 3, beatUnit: 8 }, { beats: 2, beatUnit: 4 }] } },
    { name: 'metre, every time', params: { ask: 'metre', options: 4, times: [{ beats: 2, beatUnit: 4 }, { beats: 3, beatUnit: 4 }, { beats: 4, beatUnit: 4 }, { beats: 2, beatUnit: 2 }, { beats: 3, beatUnit: 2 }, { beats: 4, beatUnit: 2 }, { beats: 3, beatUnit: 8 }, { beats: 6, beatUnit: 8 }, { beats: 9, beatUnit: 8 }, { beats: 12, beatUnit: 8 }] } },
    { name: 'metre, defaults', params: { ask: 'metre' } },
    { name: 'metre, one time, two options', params: { ask: 'metre', options: 2, times: [{ beats: 6, beatUnit: 8 }] }, },
    { name: 'exchange, demisemiquavers and a dotted quaver', params: { ask: 'exchange', values: [D('quaver', 1), D('demisemiquaver'), D('semiquaver'), D('quaver')] } },
    { name: 'exchange, a dotted crotchet', params: { ask: 'exchange', values: [D('crotchet', 1), D('quaver')] , options: 3} },
  ],
});

describe('count-beats spec', () => {
  it('rejects bad params', () => {
    expect(paramsSchema.safeParse({ ask: 'dotted', values: [D('semiquaver')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'dotted', values: [D('minim', 1)] }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'tie', values: [D('minim')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'tie', options: 4 }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'exchange', values: [D('minim'), D('semibreve')] }).success).toBe(true);
    expect(paramsSchema.safeParse({ ask: 'exchange', values: [D('semibreve'), D('crotchet', 1)] }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'fits', values: [D('minim'), D('semibreve')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'fits', times: [{ beats: 6, beatUnit: 8 }, { beats: 3, beatUnit: 4 }] }).success).toBe(false);
  });

  it('dotted: pick, final shuffle', () => {
    const { rng, calls, lists } = recordingRng([1]);
    const out = countBeats.generate(parse({}), rng, 'uk');
    expect(calls).toEqual(['pick', 'shuffle']);
    expect(lists[0]).toEqual([D('crotchet'), D('minim'), D('quaver')]);
    expect(out.prompt).toBe('How many beats does a dotted [[minim|minim]] last?');
  });

  it('dotted: the minim is 3 beats and the wrong options are the plain, doubled and bar-beat mistakes', () => {
    const { rng } = recordingRng([1]);
    const out = countBeats.generate(parse({ options: 4 }), rng, 'uk');
    const payload = out.payload as { options: { face: { text: string }; reason?: string }[]; correct: string };
    expect(payload.options.map((o) => o.face.text)).toEqual(['3 beats', '2 beats', '4 beats', '3 beats'.replace('3', '6')]);
    expect(payload.options[1]!.reason).toContain('plain [[minim|minim]] without its dot');
    expect(payload.options[2]!.reason).toContain('adds half the note');
    expect(payload.options[3]!.reason).toContain('not 6 beats');
  });

  it('tie: pick, pick, final shuffle; example', () => {
    const { rng, calls } = recordingRng([1, 0]);
    const out = countBeats.generate(parse({ ask: 'tie' }), rng, 'uk');
    expect(calls).toEqual(['pick', 'pick', 'shuffle']);
    // first = minim; the second pick is from [crotchet, quaver]: crotchet
    expect(out.prompt).toBe('A [[tie|tie]] joins one [[minim|minim]] and one [[crotchet|crotchet]]. How many beats in all?');
    expect(out.payload).toEqual({
      options: [
        { id: 'a', face: { kind: 'text', text: '3 beats' } },
        { id: 'b', face: { kind: 'text', text: '2 beats' }, reason: 'A tie joins the notes into one sound, so the second note counts too: 2 beats plus 1 beat is 3 beats.' },
        { id: 'c', face: { kind: 'text', text: '1 beat' }, reason: 'A tie joins the notes into one sound, so the first note counts too: 2 beats plus 1 beat is 3 beats.' },
      ],
      correct: 'a',
    });
  });

  it('exchange: pick big, pick small, final shuffle; the answer is the length ratio', () => {
    const { rng, calls, lists } = recordingRng([1, 0]);
    const out = countBeats.generate(parse({ ask: 'exchange' }), rng, 'uk');
    expect(calls).toEqual(['pick', 'pick', 'shuffle']);
    expect(lists[0]).toEqual([D('crotchet'), D('minim')]);
    expect(out.prompt).toBe('How many [[crotchet|crotchets]] last as long as one [[minim|minim]]?');
    const payload = out.payload as { options: { face: { text: string } }[]; correct: string };
    expect(payload.options.map((o) => o.face.text)).toEqual(['2', '4', '1']);
  });

  it('fits: pick time, build the bar, final shuffle; options are the times', () => {
    const { rng, calls } = recordingRng([1]);
    const out = countBeats.generate(parse({ ask: 'fits', values: [D('minim'), D('crotchet')] }), rng, 'uk');
    expect(calls[0]).toBe('pick');
    expect(calls[calls.length - 1]).toBe('shuffle');
    const payload = out.payload as { options: { face: { text: string } }[]; correct: string };
    expect(payload.options.map((o) => o.face.text)).toEqual(['3/4', '2/4', '4/4']);
  });

  it('fits with showBar: the same bar and options as without it, shown as a passage with the time signature hidden', () => {
    const base = parse({ ask: 'fits', values: [D('minim'), D('crotchet')] });
    const plain = countBeats.generate(base, recordingRng([1]).rng, 'uk');
    const shown = countBeats.generate(parse({ ask: 'fits', values: [D('minim'), D('crotchet')], showBar: true }), recordingRng([1]).rng, 'uk');
    const sp = shown.payload as { options: unknown; correct: string; exhibit: { kind: string; hideTime: boolean; passage: { time: { beats: number }; bars: { events: unknown[] }[] } } };
    const pp = plain.payload as { options: unknown; correct: string; exhibit?: unknown };
    expect(pp.exhibit).toBeUndefined();
    expect(sp.options).toEqual(pp.options);
    expect(sp.correct).toBe(pp.correct);
    expect(sp.exhibit).toMatchObject({ kind: 'passage', hideTime: true });
    expect(sp.exhibit.passage.bars).toHaveLength(1);
    // The right option is the time signature the passage really has.
    const right = (shown.payload as { options: { id: string; face: { text: string } }[] }).options.find((o) => o.id === sp.correct)!;
    expect(right.face.text).toBe(`${sp.exhibit.passage.time.beats}/4`);
    // The notes are not listed in words any more.
    expect(shown.prompt).toBe('This [[bar|bar]] has no time signature. Which [[time-signature|time signature]] fits it?');
    expect(plain.prompt).toContain('These notes fill one');
  });

  it('showBar defaults to false and changes nothing for the other asks', () => {
    expect(parse({ ask: 'fits' }).showBar).toBe(false);
    const a = countBeats.generate(parse({ ask: 'tie' }), recordingRng([0, 0]).rng, 'uk');
    const b = countBeats.generate(parse({ ask: 'tie', showBar: true }), recordingRng([0, 0]).rng, 'uk');
    expect(b).toEqual(a);
  });

  it('meaning: pick time, pick part, final shuffle', () => {
    const { rng, calls } = recordingRng([2, 0]);
    const out = countBeats.generate(parse({ ask: 'meaning' }), rng, 'uk');
    expect(calls).toEqual(['pick', 'pick', 'shuffle']);
    expect(out.prompt).toBe('In 4/4 time, how many beats are in each [[bar|bar]]?');
  });

  it('meaning, bottom number: crotchet is right and never "a quaver"', () => {
    const { rng } = recordingRng([1, 1]);
    const out = countBeats.generate(parse({ ask: 'meaning', options: 4 }), rng, 'uk');
    expect(out.prompt).toBe('In 3/4, what does the bottom number 4 tell you?');
    const text = JSON.stringify(out.payload);
    expect(text).toContain('Each beat is the [[quaver|quaver]]');
    expect(text).not.toMatch(/a \[\[quaver\|/);
  });
});

// --- Grades 2 and 3 (task C1b, docs/generators-grades-2-3.md 4.1) ------------------------------------------------

type Opts = { options: { id: string; face: { text: string }; reason?: string }[]; correct: string; exhibit?: { hideTime?: boolean; passage: { time: unknown; bars: { events: unknown[] }[] } } };
const optsOf = (out: { payload: unknown }) => out.payload as Opts;
const strip = (s: string) => s.replace(/\[\[[^|\]]+\|([^\]]*)\]\]/g, '$1');
const T = (beats: number, beatUnit: 2 | 4 | 8) => ({ beats, beatUnit });

describe('count-beats: Grade 2 and 3 params', () => {
  it('accepts the new signatures and refuses 4/8, 5/4 and equal bar lengths in `fits`', () => {
    expect(paramsSchema.safeParse({ ask: 'meaning', times: [T(2, 2), T(3, 8)] }).success).toBe(true);
    expect(paramsSchema.safeParse({ ask: 'meaning', times: [T(4, 8), T(3, 8)] }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'meaning', times: [T(5, 4), T(3, 4)] }).success).toBe(false);
    // 3/4 and 6/8 are both 3/4 of a semibreve; 2/2 and 4/4 are both a semibreve.
    expect(paramsSchema.safeParse({ ask: 'fits', times: [T(3, 4), T(6, 8)] }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'fits', times: [T(2, 2), T(4, 4)] }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'fits', showBar: true, times: [T(6, 8), T(9, 8)] }).success).toBe(true);
    // Listed in words, a 9/8 bar of plain notes always has more than five notes.
    expect(paramsSchema.safeParse({ ask: 'fits', times: [T(6, 8), T(9, 8)] }).success).toBe(false);
    // Four times is still too many for fits and meaning, but metre takes up to ten.
    const four = [T(2, 4), T(3, 4), T(4, 4), T(2, 2)];
    expect(paramsSchema.safeParse({ ask: 'meaning', times: four }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'metre', times: four }).success).toBe(true);
    expect(paramsSchema.safeParse({ ask: 'metre', times: [T(6, 8), T(6, 8)] }).success).toBe(false);
  });

  it('`fits` lists the notes in words, so semiquavers need `showBar`; values that cannot fill the bar are refused', () => {
    const values = [D('quaver'), D('semiquaver'), D('crotchet')];
    expect(paramsSchema.safeParse({ ask: 'fits', values }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'fits', values, showBar: true, times: [T(3, 8), T(2, 4)] }).success).toBe(true);
    // Crotchets and minims cannot make a 3/8 bar.
    expect(paramsSchema.safeParse({ ask: 'fits', values: [D('crotchet'), D('minim')], times: [T(3, 8), T(2, 4)] }).success).toBe(false);
  });

  it('`exchange` takes a dotted big value and eighth-beat values; the small value stays plain', () => {
    expect(paramsSchema.safeParse({ ask: 'exchange', values: [D('quaver', 1), D('demisemiquaver'), D('semiquaver')] }).success).toBe(true);
    expect(paramsSchema.safeParse({ ask: 'exchange', values: [D('crotchet', 1), D('quaver')] }).success).toBe(true);
    // A dotted value cannot be the small one: dotted semiquaver (3/8 beat) and quaver would be 4/3.
    expect(paramsSchema.safeParse({ ask: 'exchange', values: [D('quaver'), D('semiquaver', 1)] }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'exchange', values: [D('quaver', 1), D('demisemiquaver', 1)] }).success).toBe(false);
    // The other asks still refuse eighth-beat values.
    expect(paramsSchema.safeParse({ ask: 'tie', values: [D('quaver'), D('demisemiquaver')] }).success).toBe(false);
  });
});

describe('count-beats: metre', () => {
  it('rng: pick the time, final shuffle', () => {
    const { rng, calls, lists } = recordingRng([1]);
    countBeats.generate(parse({ ask: 'metre', times: [T(6, 8), T(9, 8)] }), rng, 'uk');
    expect(calls).toEqual(['pick', 'shuffle']);
    expect(lists[0]).toEqual([T(6, 8), T(9, 8)]);
  });

  // Written by hand from the engine check in docs/generators-grades-2-3.md 4.1 (6/8 compound duple and so on).
  const NAMES: [number, 2 | 4 | 8, string][] = [
    [6, 8, 'Compound duple'],
    [9, 8, 'Compound triple'],
    [12, 8, 'Compound quadruple'],
    [2, 2, 'Simple duple'],
    [3, 2, 'Simple triple'],
    [4, 2, 'Simple quadruple'],
    [3, 8, 'Simple triple'],
    [2, 4, 'Simple duple'],
    [3, 4, 'Simple triple'],
    [4, 4, 'Simple quadruple'],
  ];
  it.each(NAMES)('%i/%i is %s', (beats, beatUnit, name) => {
    const { rng } = recordingRng([0]);
    const out = countBeats.generate(parse({ ask: 'metre', times: [T(beats, beatUnit)] }), rng, 'uk');
    expect(out.prompt).toBe(`What kind of time is ${beats}/${beatUnit}?`);
    // recordingRng does not reorder: the correct option is first.
    expect(optsOf(out).options[0]!.face.text).toBe(name);
    expect(optsOf(out).correct).toBe('a');
  });

  it('the wrong options are the same kind with the other counts, then the other kind with the same count', () => {
    const out = countBeats.generate(parse({ ask: 'metre', options: 4, times: [T(6, 8)] }), recordingRng([0]).rng, 'uk');
    expect(optsOf(out).options.map((o) => o.face.text)).toEqual(['Compound duple', 'Compound triple', 'Compound quadruple', 'Simple duple']);
    expect(optsOf(out).options[1]!.reason).toBe(
      'Compound triple would have three beats in a [[bar|bar]], each split into three. 6/8 has two dotted [[crotchet|crotchet]] beats in a [[bar|bar]], with three [[quaver|quavers]] in each beat.',
    );
    const simple = countBeats.generate(parse({ ask: 'metre', options: 4, times: [T(2, 2)] }), recordingRng([0]).rng, 'uk');
    expect(optsOf(simple).options.map((o) => o.face.text)).toEqual(['Simple duple', 'Simple triple', 'Simple quadruple', 'Compound duple']);
    expect(optsOf(simple).options[1]!.reason).toBe('Simple triple would have three beats in a [[bar|bar]]. 2/2 has two [[minim|minim]] beats in a [[bar|bar]].');
  });

  it('US learners read measure, half note and eighth note', () => {
    const out = countBeats.generate(parse({ ask: 'metre', times: [T(9, 8)] }), recordingRng([0]).rng, 'us');
    expect(strip(optsOf(out).options[1]!.reason!)).toBe(
      'Compound duple would have two beats in a measure, each split into three. 9/8 has three dotted quarter note beats in a measure, with three eighth notes in each beat.',
    );
  });
});

describe('count-beats: meaning with the Grade 2 and 3 times', () => {
  it('top, compound: beats are the dotted crotchets (6/8 -> 2), wrong: the top number, half of it, one more', () => {
    const out = countBeats.generate(parse({ ask: 'meaning', options: 4, times: [T(12, 8), T(9, 8)] }), recordingRng([0, 0]).rng, 'uk');
    expect(out.prompt).toBe('In 12/8, how many beats are in each [[bar|bar]]?');
    expect(optsOf(out).options.map((o) => o.face.text)).toEqual(['4 beats', '12 beats', '6 beats', '5 beats']);
    expect(optsOf(out).options[1]!.reason).toBe(
      '12/8 has 12 [[quaver|quavers]] in each [[bar|bar]], but they are felt in threes: four dotted [[crotchet|crotchet]] beats in a [[bar|bar]], with three [[quaver|quavers]] in each beat.',
    );
    expect(optsOf(out).options[2]!.reason).toBe(
      '12/8 has four dotted [[crotchet|crotchet]] beats in a [[bar|bar]], with three [[quaver|quavers]] in each beat, so each [[bar|bar]] has 4 beats.',
    );
    // 9/8: half of 9 is not a whole number, so the second wrong option is skipped.
    const nine = countBeats.generate(parse({ ask: 'meaning', options: 4, times: [T(9, 8), T(6, 8)] }), recordingRng([0, 0]).rng, 'uk');
    expect(optsOf(nine).options.map((o) => o.face.text)).toEqual(['3 beats', '9 beats', '4 beats']);
    const six = countBeats.generate(parse({ ask: 'meaning', options: 4, times: [T(6, 8), T(9, 8)] }), recordingRng([0, 0]).rng, 'uk');
    // beats + 1 equals half the top number for 6/8, so it appears once.
    expect(optsOf(six).options.map((o) => o.face.text)).toEqual(['2 beats', '6 beats', '3 beats']);
  });

  it('top, simple minim and quaver beats name the beat; the bottom number comes first among the wrong options', () => {
    const two = countBeats.generate(parse({ ask: 'meaning', options: 4, times: [T(3, 2), T(2, 2)] }), recordingRng([0, 0]).rng, 'uk');
    expect(two.prompt).toBe('In 3/2 time, how many beats are in each [[bar|bar]]?');
    // Wrong options in order: the bottom number (2), then the top number plus one, minus one, plus two.
    expect(optsOf(two).options.map((o) => o.face.text)).toEqual(['3 [[minim|minim]] beats', '2 [[minim|minim]] beats', '4 [[minim|minim]] beats', '5 [[minim|minim]] beats']);
    expect(optsOf(two).options[1]!.reason).toBe('The bottom 2 does not count the beats. The top number does: 3/2 has 3 [[minim|minim]] beats in each [[bar|bar]].');
    expect(optsOf(two).options[2]!.reason).toBe('4 [[minim|minim]] beats would be 4/2. The top number of 3/2 is 3, so each [[bar|bar]] has 3 [[minim|minim]] beats.');
    // A single minim beat is singular.
    const one = countBeats.generate(parse({ ask: 'meaning', options: 4, times: [T(2, 2), T(3, 2)] }), recordingRng([0, 0]).rng, 'uk');
    expect(optsOf(one).options.map((o) => o.face.text)).toEqual(['2 [[minim|minim]] beats', '3 [[minim|minim]] beats', '1 [[minim|minim]] beat', '4 [[minim|minim]] beats']);
    // 3/8: the bottom number 8 is the first distractor.
    const eight = countBeats.generate(parse({ ask: 'meaning', options: 3, times: [T(3, 8), T(2, 2)] }), recordingRng([0, 0]).rng, 'uk');
    expect(optsOf(eight).options.map((o) => o.face.text)).toEqual(['3 [[quaver|quaver]] beats', '8 [[quaver|quaver]] beats', '4 [[quaver|quaver]] beats']);
    expect(optsOf(eight).options[1]!.reason).toBe('The bottom 8 does not count the beats. The top number does: 3/8 has 3 [[quaver|quaver]] beats in each [[bar|bar]].');
  });

  it('bottom, simple: 2 is the minim, 8 is the quaver; wrong in order crotchet, quaver or minim, semibreve', () => {
    const two = countBeats.generate(parse({ ask: 'meaning', options: 4, times: [T(4, 2), T(2, 2)] }), recordingRng([0, 1]).rng, 'uk');
    expect(two.prompt).toBe('In 4/2, what does the bottom number 2 tell you?');
    expect(optsOf(two).options.map((o) => o.face.text)).toEqual(['Each beat is the [[minim|minim]]', 'Each beat is the [[crotchet|crotchet]]', 'Each beat is the [[quaver|quaver]]', 'Each beat is the [[semibreve|semibreve]]']);
    expect(optsOf(two).options[1]!.reason).toBe('A bottom number of 4 stands for the [[crotchet|crotchet]]. The 2 stands for the [[minim|minim]], so each beat in 4/2 is the [[minim|minim]].');
    const eight = countBeats.generate(parse({ ask: 'meaning', options: 4, times: [T(3, 8), T(2, 2)] }), recordingRng([0, 1]).rng, 'uk');
    expect(optsOf(eight).options.map((o) => o.face.text)).toEqual(['Each beat is the [[quaver|quaver]]', 'Each beat is the [[crotchet|crotchet]]', 'Each beat is the [[minim|minim]]', 'Each beat is the [[semibreve|semibreve]]']);
    expect(JSON.stringify(eight.payload)).not.toMatch(/a \[\[quaver\|/);
  });

  it('bottom, compound: the bar is counted in quavers', () => {
    const out = countBeats.generate(parse({ ask: 'meaning', options: 4, times: [T(9, 8), T(6, 8)] }), recordingRng([0, 1]).rng, 'uk');
    expect(out.prompt).toBe('In 9/8, what does the bottom number 8 tell you?');
    expect(optsOf(out).options.map((o) => o.face.text)).toEqual([
      'The [[bar|bar]] is counted in [[quaver|quavers]]',
      'Each beat is the [[quaver|quaver]]',
      'Each beat is the [[crotchet|crotchet]]',
      'There are 8 beats in each [[bar|bar]]',
    ]);
    expect(optsOf(out).options[1]!.reason).toBe('In compound time the beat is a dotted [[crotchet|crotchet]], three [[quaver|quavers]] long. The 8 tells you the [[bar|bar]] is counted in [[quaver|quavers]].');
    expect(optsOf(out).options[2]!.reason).toBe('The 8 stands for the [[quaver|quaver]]: 9/8 is counted in [[quaver|quavers]], three in each dotted [[crotchet|crotchet]] beat.');
  });

  it('x/4 only lists draw the old words (4/4 top number)', () => {
    const out = countBeats.generate(parse({ ask: 'meaning', options: 4 }), recordingRng([2, 0]).rng, 'uk');
    expect(optsOf(out).options.map((o) => o.face.text)).toEqual(['4 beats', '5 beats', '3 beats', '6 beats']);
    expect(optsOf(out).options[1]!.reason).toBe('5 beats would be 5/4. The top number of 4/4 is 4, so each [[bar|bar]] has 4 beats.');
  });
});

describe('count-beats: fits with the Grade 2 and 3 times', () => {
  it('the reason counts the bar in the option\'s own beats and names its beat', () => {
    // pick 1 of [2/4, 3/2, 3/8] is 3/2; every later pick takes the first allowed note: three minims (3 minim beats).
    const out = countBeats.generate(parse({ ask: 'fits', values: [D('minim'), D('crotchet'), D('quaver')], times: [T(2, 4), T(3, 2), T(3, 8)] }), recordingRng([1]).rng, 'uk');
    const o = optsOf(out);
    expect(o.options.find((x) => x.id === o.correct)!.face.text).toBe('3/2');
    expect(out.prompt).toBe('These notes fill one [[bar|bar]]: [[minim|minim]], [[minim|minim]], [[minim|minim]]. Which [[time-signature|time signature]] fits?');
    const wrong = Object.fromEntries(o.options.filter((x) => x.id !== o.correct).map((x) => [x.face.text, strip(x.reason!)]));
    // Three minims last 6 crotchet beats, or 12 quavers.
    expect(wrong['2/4']).toBe('2/4 has two crotchet beats in a bar, but these notes last 6 beats.');
    expect(wrong['3/8']).toBe('3/8 has three quaver beats in a bar, but these notes last 12 quaver beats.');
  });

  it('US reasons use measure, half note and quarter note', () => {
    const out = countBeats.generate(parse({ ask: 'fits', values: [D('minim'), D('crotchet')], times: [T(2, 4), T(3, 2)] }), recordingRng([1]).rng, 'us');
    expect(out.prompt).toBe('These notes fill one [[bar|measure]]: [[minim|half note]], [[minim|half note]], [[minim|half note]]. Which [[time-signature|time signature]] fits?');
    const o = optsOf(out);
    const wrong = o.options.find((x) => x.id !== o.correct)!;
    expect(strip(wrong.reason!)).toBe('2/4 has two quarter note beats in a measure, but these notes last 6 beats.');
  });

  it('x/4 lists draw exactly the old words', () => {
    const out = countBeats.generate(parse({ ask: 'fits', values: [D('minim'), D('crotchet')] }), recordingRng([1]).rng, 'uk');
    expect(JSON.stringify(out.payload)).toContain('means 2 beats in each [[bar|bar]], but these notes add up to');
  });
});

describe('count-beats: exchange with eighth-beat values', () => {
  it('how many demisemiquavers last as long as a dotted quaver is 6 (3/16 divided by 1/32)', () => {
    // Pairs in order: (dotted quaver, demisemiquaver), (dotted quaver, semiquaver), (quaver, ...) ...
    const values = [D('quaver', 1), D('demisemiquaver'), D('semiquaver')];
    const { rng, lists } = recordingRng([0, 0]);
    const out = countBeats.generate(parse({ ask: 'exchange', values }), rng, 'uk');
    expect(lists[0]).toEqual([D('quaver', 1), D('semiquaver')]);
    expect(out.prompt).toBe('How many [[demisemiquaver|demisemiquavers]] last as long as one dotted [[quaver|quaver]]?');
    const o = optsOf(out);
    expect(o.options.map((x) => x.face.text)).toEqual(['6', '12', '3']);
    expect(o.options[1]!.reason).toBe('The dotted [[quaver|quaver]] lasts 6 [[demisemiquaver|demisemiquavers]], so you need 6, not 12.');
  });

  it('semiquavers in a dotted quaver is 3, and the lengths are written in demisemiquavers', () => {
    const values = [D('quaver', 1), D('demisemiquaver'), D('semiquaver')];
    const out = countBeats.generate(parse({ ask: 'exchange', values }), recordingRng([0, 1]).rng, 'uk');
    expect(out.prompt).toBe('How many [[demisemiquaver|demisemiquavers]] last as long as one dotted [[quaver|quaver]]?'.replace('demisemiquavers', 'semiquavers').replace('demisemiquaver|', 'semiquaver|'));
    expect(optsOf(out).options[0]!.face.text).toBe('3');
    expect(optsOf(out).options[1]!.reason).toBe(
      '6 [[semiquaver|semiquavers]] last 12 [[demisemiquaver|demisemiquavers]] in all, but the dotted [[quaver|quaver]] lasts 6 [[demisemiquaver|demisemiquavers]]. You need 3.',
    );
  });

  it('a pool of quarter-beat values still writes beats', () => {
    const out = countBeats.generate(parse({ ask: 'exchange', values: [D('crotchet', 1), D('quaver')] }), recordingRng([0, 0]).rng, 'uk');
    expect(out.prompt).toBe('How many [[quaver|quavers]] last as long as one dotted [[crotchet|crotchet]]?');
    expect(optsOf(out).options.map((x) => x.face.text)).toEqual(['3', '6', '5']);
    expect(optsOf(out).options[1]!.reason).toBe('6 [[quaver|quavers]] last 3 beats in all, but the dotted [[crotchet|crotchet]] lasts 1½ beats. You need 3.');
  });
});
