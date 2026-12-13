import { pitch } from '@/engine/pitch';
import type { Bar, Duration, Expression, NoteValue, Passage, ScoreEvent } from '@/engine/types';

/**
 * Passages for the Grades 2-3 stave harness (/dev/stave-grades-2-3): one per sign added for Grades 2 and 3,
 * drawn by the real stave in read mode. Pitches come from the engine's parser, never typed as numbers.
 */
export interface GalleryItem {
  id: string;
  title: string;
  passage: Passage;
  /** Squeeze the stave so it must break into systems at any screen width. */
  narrow?: boolean;
  /** Marks (class names) the passage must draw, with how many of each, for the tests and the screenshots. */
  expect?: Record<string, number>;
}

type NoteExtra = Partial<Extract<ScoreEvent, { kind: 'note' }>>;
const dur = (value: NoteValue, dots: 0 | 1 | 2 = 0, tuplet?: Duration['tuplet']): Duration => (tuplet ? { value, dots, tuplet } : { value, dots });
const n = (p: string, value: NoteValue = 'crotchet', extra: NoteExtra = {}, tuplet?: Duration['tuplet']): ScoreEvent => ({
  kind: 'note',
  pitches: [pitch.parsePitch(p)],
  duration: dur(value, 0, tuplet),
  ...extra,
});
const r = (value: NoteValue = 'crotchet', tuplet?: Duration['tuplet']): ScoreEvent => ({ kind: 'rest', duration: dur(value, 0, tuplet) });
const bar = (events: ScoreEvent[], extra: Partial<Bar> = {}): Bar => ({ events, ...extra });
const ref = (b: number, e: number) => ({ bar: b, event: e });
const span = (b0: number, e0: number, b1: number, e1: number) => ({ from: ref(b0, e0), to: ref(b1, e1) });
const T3 = { actual: 3, normal: 2 } as const;
const row = (pitches: string[], extra: NoteExtra = {}, value: NoteValue = 'crotchet') => pitches.map((p) => n(p, value, extra));

function make(
  bars: Bar[],
  expression?: Expression,
  opts: { time?: Passage['time']; clef?: Passage['clef']; key?: string; mode?: 'major' | 'minor' } = {},
): Passage {
  const p: Passage = {
    clef: opts.clef ?? 'treble',
    key: { tonic: pitch.parsePitchClass(opts.key ?? 'C'), mode: opts.mode ?? 'major' },
    time: opts.time ?? { beats: 4, beatUnit: 4 },
    bars,
  };
  if (expression) p.expression = expression;
  return p;
}

export const GALLERY: GalleryItem[] = [
  {
    id: 'triplet-crotchet-quaver',
    title: 'Triplets: crotchet and quaver (one bracket over two notes), then three quavers',
    passage: make([
      bar([
        n('E5', 'crotchet', {}, T3),
        n('G5', 'quaver', {}, T3),
        n('F5', 'quaver', {}, T3),
        n('E5', 'quaver', {}, T3),
        n('D5', 'quaver', {}, T3),
        n('C5'),
        n('C5'),
      ]),
    ]),
    expect: { 'vf-tuplet': 2 },
  },
  {
    id: 'triplet-first-line-rests-down',
    title: 'Triplet brackets above the top line, with rests (stems down, B4)',
    passage: make(
      [
        bar([r('quaver', T3), n('B4', 'quaver', {}, T3), n('B4', 'quaver', {}, T3), n('B4', 'quaver', {}, T3), n('B4', 'quaver', {}, T3), r('quaver', T3)]),
        bar([r('quaver', T3), n('B4', 'quaver', {}, T3), n('B4', 'quaver', {}, T3), n('B4', 'quaver', {}, T3), n('B4', 'quaver', {}, T3), r('quaver', T3)]),
      ],
      undefined,
      { time: { beats: 2, beatUnit: 4 } },
    ),
    expect: { 'vf-tuplet': 4 },
  },
  {
    id: 'triplet-first-line-stems-up',
    title: 'Triplet brackets above the top line (stems up, low notes and a high note)',
    passage: make(
      [
        bar([n('C4', 'quaver', {}, T3), n('D4', 'quaver', {}, T3), n('E4', 'quaver', {}, T3), r('quaver', T3), n('G4', 'quaver', {}, T3), n('A4', 'quaver', {}, T3)]),
        bar([n('A5', 'quaver', {}, T3), n('G5', 'quaver', {}, T3), n('A5', 'quaver', {}, T3), n('C4', 'crotchet')]),
      ],
      undefined,
      { time: { beats: 2, beatUnit: 4 } },
    ),
    expect: { 'vf-tuplet': 3 },
  },
  {
    id: 'triplet-six',
    title: 'Six triplet quavers are two brackets, with a rest inside one',
    passage: make([
      bar([
        n('C5', 'quaver', {}, T3),
        n('D5', 'quaver', {}, T3),
        n('E5', 'quaver', {}, T3),
        n('F5', 'quaver', {}, T3),
        r('quaver', T3),
        n('A5', 'quaver', {}, T3),
        n('G5'),
        n('E5'),
      ]),
    ]),
    expect: { 'vf-tuplet': 2 },
  },
  {
    id: 'triplet-minim-time',
    title: 'Triplet crotchets in 2/2',
    passage: make(
      [bar([n('E5', 'crotchet', {}, T3), n('F5', 'crotchet', {}, T3), n('G5', 'crotchet', {}, T3), n('A5', 'minim')]), bar([n('G5', 'minim'), n('E5', 'minim')])],
      undefined,
      { time: { beats: 2, beatUnit: 2 } },
    ),
    expect: { 'vf-tuplet': 1 },
  },
  {
    id: 'time-common',
    title: 'Common time, C',
    passage: make([bar(row(['C5', 'D5', 'E5', 'F5'])), bar([n('G5', 'semibreve')])], undefined, { time: { beats: 4, beatUnit: 4, symbol: 'common' } }),
  },
  {
    id: 'time-cut',
    title: 'Alla breve, cut C',
    passage: make([bar([n('C5', 'minim'), n('G4', 'minim')]), bar([n('E5', 'minim'), n('C5', 'minim')])], undefined, { time: { beats: 2, beatUnit: 2, symbol: 'cut' } }),
  },
  {
    id: 'artic-staccatissimo',
    title: 'Staccatissimo, stems up and stems down',
    passage: make([bar(row(['C4', 'E4', 'B5', 'D6'], { articulations: ['staccatissimo'] }))]),
    expect: { 'mtn-artic': 4 },
  },
  {
    id: 'artic-marcato',
    title: 'Strong accent, stems up and stems down',
    passage: make([bar(row(['C4', 'E4', 'B5', 'D6'], { articulations: ['marcato'] }))]),
    expect: { 'mtn-artic': 4 },
  },
  {
    id: 'artic-semi',
    title: 'Semi-staccato: staccato with tenuto, and dots under a slur',
    passage: make(
      [bar([...row(['E4', 'G4'], { articulations: ['staccato', 'tenuto'] }), ...row(['B4', 'G4'], { articulations: ['staccato'] })])],
      { slurs: [span(0, 2, 0, 3)] },
    ),
    expect: { 'mtn-artic': 6, 'mtn-slur': 1 },
  },
  {
    id: 'slur-room-down',
    title: 'Slur with staccato dots over stems-down notes (B4 to E5), in the first system',
    passage: make([bar(row(['B4', 'C5', 'D5', 'E5'], { articulations: ['staccato'] }))], { slurs: [span(0, 0, 0, 3)] }),
    expect: { 'mtn-artic': 4, 'mtn-slur': 1 },
  },
  {
    id: 'slur-room-up-low',
    title: 'Slur with staccato dots under stems-up low notes (C4 to F4), in the last system',
    passage: make([bar(row(['C4', 'D4', 'E4', 'F4'], { articulations: ['staccato'] }))], { slurs: [span(0, 0, 0, 3)] }),
    expect: { 'mtn-artic': 4, 'mtn-slur': 1 },
  },
  {
    id: 'slur-room-long',
    title: 'Long slur over two bars, rising then falling (was clipped at the top)',
    passage: make([bar(row(['G4', 'B4', 'D5', 'B4'])), bar(row(['G4', 'B4', 'D5', 'B4']))], { slurs: [span(0, 0, 1, 3)] }),
    expect: { 'mtn-slur': 1 },
  },
  {
    id: 'tie-room-down',
    title: 'Ties over stems-down notes (B4, C5) and under stems-up low notes (C4, D4)',
    passage: make([
      bar([n('B4', 'minim', { tieToNext: true }), n('B4', 'minim'), ]),
      bar([n('C4', 'minim', { tieToNext: true }), n('C4', 'minim')]),
    ]),
  },
  {
    id: 'dynamic-accents',
    title: 'fp, sf and sfz under notes',
    passage: make(
      [bar(row(['E4', 'G4', 'B4', 'C5'])), bar([n('D5', 'minim'), n('B4', 'minim')])],
      {
        dynamics: [{ at: ref(0, 0), level: 'mf' }],
        dynamicAccents: [
          { at: ref(0, 1), kind: 'fp' },
          { at: ref(0, 2), kind: 'sf' },
          { at: ref(1, 0), kind: 'sfz' },
        ],
      },
    ),
    expect: { 'mtn-dyn': 4 },
  },
  {
    id: 'tempo-words',
    title: 'allarg., riten., più mosso, meno mosso and a tempo',
    passage: make(
      [
        bar(row(['C5', 'D5', 'E5', 'F5'])),
        bar(row(['G5', 'F5', 'E5', 'D5'])),
        bar(row(['C5', 'D5', 'E5', 'F5'])),
        bar(row(['G5', 'F5', 'E5', 'D5'])),
        bar(row(['C5', 'D5', 'E5', 'F5'])),
        bar([n('C5', 'semibreve')]),
      ],
      {
        tempo: { text: 'Andante', bpm: 80 },
        tempoChanges: [
          { kind: 'allargando', ...span(0, 2, 1, 1) },
          { kind: 'a-tempo', at: ref(2, 0) },
          { kind: 'riten', at: ref(2, 2) },
          { kind: 'piu-mosso', at: ref(3, 0) },
          { kind: 'meno-mosso', at: ref(4, 0) },
          { kind: 'a-tempo', at: ref(5, 0) },
        ],
      },
    ),
    expect: { 'mtn-words': 6 },
  },
  {
    id: 'ottava',
    title: '8va over two bars of high notes',
    passage: make(
      [bar(row(['C6', 'D6', 'E6', 'G6'])), bar([n('A6', 'minim'), n('G6', 'minim')])],
      { ottava: [{ kind: '8va', ...span(0, 0, 1, 1) }] },
    ),
    expect: { 'mtn-ottava': 1 },
  },
  {
    id: 'ottava-break',
    title: '8va that runs over a line break (narrow)',
    narrow: true,
    passage: make(
      [bar(row(['A5', 'B5', 'C6', 'D6'])), bar(row(['E6', 'D6', 'C6', 'B5'])), bar(row(['A5', 'B5', 'C6', 'D6'])), bar([n('E6', 'semibreve')])],
      { ottava: [{ kind: '8va', ...span(0, 1, 3, 0) }] },
    ),
    expect: { 'mtn-ottava': 2 },
  },
  {
    id: 'volta',
    title: 'First- and second-time bars',
    passage: make(
      [
        bar(row(['C5', 'D5', 'E5', 'F5']), { repeatStart: true }),
        bar(row(['G5', 'F5', 'E5', 'D5']), { endBarline: 'repeat-end' }),
        bar([n('C5', 'minim'), n('G4', 'minim')], { endBarline: 'final' }),
      ],
      { voltas: [{ fromBar: 1, toBar: 1, endings: [1] }, { fromBar: 2, toBar: 2, endings: [2], open: true }] },
    ),
    expect: { 'mtn-volta': 2 },
  },
  {
    id: 'volta-two-bars',
    title: 'Two-bar endings over a line break (narrow)',
    narrow: true,
    passage: make(
      [
        bar(row(['C5', 'D5', 'E5', 'F5']), { repeatStart: true }),
        bar(row(['G5', 'F5', 'E5', 'D5'])),
        bar(row(['E5', 'F5', 'G5', 'A5'])),
        bar(row(['G5', 'F5', 'E5', 'D5']), { endBarline: 'repeat-end' }),
        bar(row(['C5', 'E5', 'D5', 'B4'])),
        bar([n('C5', 'semibreve')], { endBarline: 'final' }),
      ],
      { voltas: [{ fromBar: 2, toBar: 3, endings: [1] }, { fromBar: 4, toBar: 5, endings: [2], open: true }] },
    ),
    expect: { 'mtn-volta': 4 },
  },
  {
    id: 'multirest',
    title: 'Four bars of rest, then two',
    passage: make(
      [
        bar(row(['C5', 'D5', 'E5', 'F5'])),
        bar([r('semibreve')]),
        bar([r('semibreve')]),
        bar([r('semibreve')]),
        bar([r('semibreve')]),
        bar(row(['G5', 'F5', 'E5', 'D5'])),
        bar([r('semibreve')]),
        bar([r('semibreve')]),
        bar([n('C5', 'semibreve')], { endBarline: 'final' }),
      ],
      { multiBarRests: [{ bar: 1, count: 4 }, { bar: 6, count: 2 }] },
    ),
    expect: { 'mtn-multirest': 2 },
  },
  {
    id: 'multirest-start',
    title: 'Multi-bar rest at the start, with a tempo, ending the piece',
    passage: make(
      [bar([r('semibreve')]), bar([r('semibreve')]), bar([r('semibreve')]), bar(row(['C5', 'D5', 'E5', 'F5'])), bar([r('semibreve')]), bar([r('semibreve')], { endBarline: 'final' })],
      { tempo: { text: 'Allegro', bpm: 120 }, multiBarRests: [{ bar: 0, count: 3 }, { bar: 4, count: 2 }] },
    ),
    expect: { 'mtn-multirest': 2 },
  },
  {
    id: 'breve',
    title: 'Breve and breve rest in 4/2',
    passage: make([bar([n('E5', 'breve')]), bar([r('breve')]), bar([n('G4', 'breve')]), bar([r('minim'), r('minim'), n('C5', 'minim'), n('E5', 'minim')])], undefined, { time: { beats: 4, beatUnit: 2 } }),
  },
];
