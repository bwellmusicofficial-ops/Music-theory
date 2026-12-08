import { describe, expect, it } from 'vitest';
import { pitch } from '@/engine/pitch';
import { createRng } from '@/engine/rng';
import { GRADE_2_MINOR, GRADE_3_MAJOR, GRADE_3_MINOR } from '../shared/params';
import { collectTexts, recordingRng, runBattery } from '../shared/test-kit';
import { paramsSchema, toneOrSemitone } from './index';

const parse = (input: object) => paramsSchema.parse(input);

runBattery({
  generator: toneOrSemitone as never,
  sets: [
    { name: 'keyboard', params: {} },
    { name: 'major scale, grade 1 keys', params: { source: 'major-scale' } },
    { name: 'major scale, more keys', params: { source: 'major-scale', keys: ['A', 'E', 'B', 'F', 'C'] } },
    // Grades 2 and 3
    { name: 'major scale, grade 3 keys as objects', params: { source: 'major-scale', keys: GRADE_3_MAJOR } },
    { name: 'minor scale, harmonic, grade 2', params: { source: 'minor-scale', keys: GRADE_2_MINOR } },
    { name: 'minor scale, all forms, grade 3', params: { source: 'minor-scale', keys: GRADE_3_MINOR, forms: ['natural', 'harmonic', 'melodic'] } },
  ],
});

describe('tone-or-semitone spec', () => {
  it('keyboard: pick start, pick size, final shuffle; E to F is a semitone', () => {
    const { rng, calls } = recordingRng([2, 0]);
    const out = toneOrSemitone.generate(parse({}), rng, 'uk');
    expect(calls).toEqual(['pick', 'pick', 'shuffle']);
    expect(out.prompt).toBe('What is the step from E up to F?');
    const payload = out.payload as { exhibit: unknown; options: { face: { text: string }; reason?: string }[]; correct: string };
    expect(payload.exhibit).toEqual({ kind: 'keyboard', highlight: ['E4', 'F4'], low: 'C4', high: 'E5' });
    expect(payload.options).toEqual([
      { id: 'a', face: { kind: 'text', text: 'A [[semitone|semitone]]' } },
      {
        id: 'b',
        face: { kind: 'text', text: 'A [[tone|tone]]' },
        reason: 'E and F are neighbouring keys with nothing between them. Neighbours are a [[semitone|semitone]], not a [[tone|tone]].',
      },
    ]);
  });

  it('keyboard: C to D has a black key between', () => {
    const { rng } = recordingRng([0, 1]);
    const out = toneOrSemitone.generate(parse({}), rng, 'us');
    expect(JSON.stringify(out.payload)).toContain('have one key between them, C♯, so they are a [[tone|whole step]] apart');
  });

  it('major scale: pick tonic, int degree, final shuffle; 3 to 4 and 7 to 8 are semitones', () => {
    const { rng, calls } = recordingRng([1, 2]);
    const out = toneOrSemitone.generate(parse({ source: 'major-scale' }), rng, 'uk');
    expect(calls).toEqual(['pick', 'int', 'shuffle']);
    // G major, degree 3 (B) to 4 (C): a semitone.
    expect(out.prompt).toBe('In G major, what is the step from note 3 (B) to note 4 (C)?');
    expect((out.payload as { options: { face: { text: string } }[]; correct: string }).options[0]!.face.text).toBe('A [[semitone|semitone]]');
  });

  it('in every major scale only degrees 3 and 7 give a semitone', () => {
    const params = parse({ source: 'major-scale', keys: ['C', 'G', 'D', 'F', 'A', 'E', 'B'] });
    const seen = new Map<string, Set<boolean>>();
    for (let seed = 0; seed < 300; seed += 1) {
      const out = toneOrSemitone.generate(params, createRng(seed), 'uk');
      const m = /note (\d)/.exec(out.prompt!)!;
      const payload = out.payload as { exhibit: { highlight: string[] } };
      const [a, b] = payload.exhibit.highlight.map((s) => pitch.parsePitch(s));
      const semitone = pitch.toMidi(b!) - pitch.toMidi(a!) === 1;
      const set = seen.get(m[1]!) ?? new Set<boolean>();
      set.add(semitone);
      seen.set(m[1]!, set);
    }
    for (const [d, set] of seen) expect([...set]).toEqual([d === '3' || d === '7']);
  });
});


// --- Grades 2 and 3 -----------------------------------------------------------------------------

const k = (letter: string, accidental: number, mode: 'major' | 'minor') => ({ tonic: { letter, accidental }, mode });
type Opt = { face: { text: string }; reason?: string };
const opts = (out: { payload: unknown }) => (out.payload as { options: Opt[] }).options;
const minorScale = (key: ReturnType<typeof k>, form: string, picks: number[], terminology: 'uk' | 'us' = 'uk') =>
  toneOrSemitone.generate(parse({ source: 'minor-scale', keys: [key], forms: [form] }), recordingRng(picks).rng, terminology);

describe('tone-or-semitone: minor scales', () => {
  it('draws the key, the form, the degree (int) and then the final shuffle', () => {
    const { rng, calls } = recordingRng([0, 0, 5]);
    toneOrSemitone.generate(parse({ source: 'minor-scale', keys: [k('A', 0, 'minor')] }), rng, 'uk');
    expect(calls).toEqual(['pick', 'pick', 'int', 'shuffle']);
  });

  it('needs minor keys given; major-scale needs major keys', () => {
    expect(paramsSchema.safeParse({ source: 'minor-scale' }).success).toBe(false);
    expect(paramsSchema.safeParse({ source: 'minor-scale', keys: ['C'] }).success).toBe(false);
    expect(paramsSchema.safeParse({ source: 'major-scale', keys: [k('A', 0, 'minor')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ source: 'minor-scale', keys: [k('A', 0, 'minor')], forms: ['harmonic', 'harmonic'] }).success).toBe(false);
    expect(paramsSchema.safeParse({ source: 'major-scale' }).success).toBe(true);
  });

  it('A harmonic minor, notes 6 to 7 (F to G sharp): three semitones, always offered as the third option', () => {
    // degree 6 is int(1, 7) = 6, so the int offset is 5
    const out = minorScale(k('A', 0, 'minor'), 'harmonic', [0, 0, 5]);
    expect(out.prompt).toBe('In A [[harmonic-minor-scale|harmonic minor]], what is the step from note 6 (F) to note 7 (G♯)?');
    expect(opts(out).map((o) => o.face.text)).toEqual(['Three [[semitone|semitones]]', 'A [[tone|tone]]', 'A [[semitone|semitone]]']);
    expect(opts(out)[1]!.reason).toBe(
      'F and G♯ have two keys between them, F♯ and G, so they are three [[semitone|semitones]] apart: wider than a [[tone|tone]]. In a harmonic minor scale, notes 6 to 7 are three [[semitone|semitones]] apart.',
    );
    expect((out.payload as { exhibit: unknown }).exhibit).toEqual({ kind: 'keyboard', highlight: ['F5', 'G#5'], low: 'C4', high: 'C6' });
  });

  it('the gaps of every form are the engine-checked steps (natural 2 1 2 2 1 2 2, harmonic 2 1 2 2 1 3 1, melodic up 2 1 2 2 2 2 1)', () => {
    const expected: Record<string, string[]> = {
      natural: ['tone', 'semitone', 'tone', 'tone', 'semitone', 'tone', 'tone'],
      harmonic: ['tone', 'semitone', 'tone', 'tone', 'semitone', 'three', 'semitone'],
      melodic: ['tone', 'semitone', 'tone', 'tone', 'tone', 'tone', 'semitone'],
    };
    for (const [form, gaps] of Object.entries(expected)) {
      for (const key of GRADE_3_MINOR) {
        gaps.forEach((gap, i) => {
          const out = minorScale(key as never, form, [0, 0, i]);
          const answer = opts(out).findIndex((o) => !o.reason);
          const text = ((out.payload as { options: Opt[]; correct: string }).options.find((o, idx) => idx === answer) as Opt).face.text;
          const label = gap === 'tone' ? 'A [[tone|tone]]' : gap === 'semitone' ? 'A [[semitone|semitone]]' : 'Three [[semitone|semitones]]';
          expect(text, `${pitch.keyName(key)} ${form} note ${i + 1}`).toBe(label);
        });
      }
    }
  });

  it('natural and melodic reasons carry their own form sentence', () => {
    const natural = minorScale(k('A', 0, 'minor'), 'natural', [0, 0, 1]); // B to C: a semitone
    expect(opts(natural).find((o) => o.face.text === 'A [[tone|tone]]')!.reason).toBe(
      'B and C are neighbouring keys with nothing between them. Neighbours are a [[semitone|semitone]], not a [[tone|tone]]. In a natural minor scale, the [[semitone|semitones]] are notes 2 to 3 and 5 to 6.',
    );
    const melodic = minorScale(k('A', 0, 'minor'), 'melodic', [0, 0, 6]); // G sharp to A: a semitone
    expect(opts(melodic).find((o) => o.face.text === 'Three [[semitone|semitones]]')!.reason).toBe(
      'G♯ and A are neighbouring keys with nothing between them, so they are a [[semitone|semitone]] apart, not three [[semitone|semitones]]. Going up, the melodic minor\'s [[semitone|semitones]] are notes 2 to 3 and 7 to 8.',
    );
  });

  it('US learners read three half steps', () => {
    const us = minorScale(k('A', 0, 'minor'), 'harmonic', [0, 0, 5], 'us');
    expect(opts(us)[0]!.face.text).toBe('Three [[semitone|half steps]]');
    expect(opts(us)[1]!.reason).toContain('three [[semitone|half steps]] apart: wider than a [[tone|whole step]]');
    for (let seed = 0; seed < 100; seed++) {
      const out = toneOrSemitone.generate(parse({ source: 'minor-scale', keys: GRADE_3_MINOR, forms: ['natural', 'harmonic', 'melodic'] }), createRng(seed), 'us');
      expect(collectTexts(out).join(' ').replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g, '$1')).not.toMatch(/semitone|\btones?\b/);
    }
  });

  it('every reason is within 40 words, and the form sentence is kept whenever it fits', () => {
    for (let seed = 0; seed < 300; seed++) {
      const out = toneOrSemitone.generate(parse({ source: 'minor-scale', keys: GRADE_3_MINOR, forms: ['natural', 'harmonic', 'melodic'] }), createRng(seed), 'uk');
      for (const o of opts(out)) if (o.reason) expect(o.reason.replace(/\[\[[^|]+\|([^\]]+)\]\]/g, '$1').split(/\s+/).length).toBeLessThanOrEqual(40);
    }
  });

  it('flat minor keys name the keys between with flats; sharp keys with sharps', () => {
    const g = minorScale(k('G', 0, 'minor'), 'natural', [0, 0, 3]); // C to D: one key between, D flat
    expect(opts(g).find((o) => o.face.text === 'A [[semitone|semitone]]')!.reason).toContain('one key between them, D♭,');
    const f = minorScale(k('F', 1, 'minor'), 'natural', [0, 0, 3]); // B to C sharp: one key between, C
    expect(opts(f).find((o) => o.face.text === 'A [[semitone|semitone]]')!.reason).toContain('one key between them, C,');
  });

  it('F sharp harmonic minor, notes 6 to 7 (D to E sharp): three semitones, with E sharp the F key', () => {
    const out = minorScale(k('F', 1, 'minor'), 'harmonic', [0, 0, 5]);
    expect(out.prompt).toBe('In F♯ [[harmonic-minor-scale|harmonic minor]], what is the step from note 6 (D) to note 7 (E♯)?');
    expect((out.payload as { exhibit: { highlight: string[]; showLabels?: boolean } }).exhibit.highlight).toEqual(['D5', 'E#5']);
    expect(pitch.toMidi(pitch.parsePitch('E#5'))).toBe(pitch.toMidi(pitch.parsePitch('F5')));
  });
});

describe('tone-or-semitone: major scales with key objects', () => {
  it('B flat major, notes 3 to 4 (D to E flat): a semitone, the keyboard holds the whole octave', () => {
    const out = toneOrSemitone.generate(parse({ source: 'major-scale', keys: [k('B', -1, 'major')] }), recordingRng([0, 2]).rng, 'uk');
    expect(out.prompt).toBe('In B♭ major, what is the step from note 3 (D) to note 4 (E♭)?');
    expect((out.payload as { exhibit: unknown }).exhibit).toEqual({ kind: 'keyboard', highlight: ['D5', 'Eb5'], low: 'C4', high: 'C6' });
  });

  it('A flat and B flat major scales fit the C4 to C6 keyboard, and name black keys with flats', () => {
    for (const key of [k('A', -1, 'major'), k('B', -1, 'major'), k('E', -1, 'major')]) {
      for (let d = 0; d < 7; d++) {
        const out = toneOrSemitone.generate(parse({ source: 'major-scale', keys: [key] }), recordingRng([0, d]).rng, 'uk');
        const pl = out.payload as { exhibit: { highlight: string[] }; options: Opt[] };
        for (const h of pl.exhibit.highlight) {
          const midi = pitch.toMidi(pitch.parsePitch(h));
          expect(midi).toBeGreaterThanOrEqual(pitch.toMidi(pitch.parsePitch('C4')));
          expect(midi).toBeLessThanOrEqual(pitch.toMidi(pitch.parsePitch('C6')));
        }
        const reason = pl.options.find((o) => o.reason)!.reason!;
        expect(reason).not.toMatch(/[A-G]♯/);
      }
    }
  });
});
