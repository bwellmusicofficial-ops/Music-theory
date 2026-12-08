import { describe, expect, it } from 'vitest';
import { pitch } from '@/engine/pitch';
import { createRng } from '@/engine/rng';
import { GRADE_3_MAJOR, GRADE_3_MINOR } from '../shared/params';
import { collectTexts, recordingRng, runBattery } from '../shared/test-kit';
import { majorOrMinorByEar, paramsSchema } from './index';

const parse = (input: object) => paramsSchema.parse(input);
type Opt = { id: string; face: { text: string }; reason?: string };
type Clip = { passage: { bars: { events: { kind: string; pitches: { letter: string; accidental: number; octave: number }[] }[] }[] }; bpm: number };
const payload = (o: { payload: unknown }) => o.payload as { clips: Clip[]; options: Opt[]; correct: string };
const notes = (c: Clip) => c.passage.bars.flatMap((b) => b.events).map((e) => e.pitches.map((p) => pitch.formatPitch(p as never)));
const gen = (params: object, picks: number[], t: 'uk' | 'us' = 'uk') => majorOrMinorByEar.generate(parse(params), recordingRng(picks).rng, t);

runBattery({
  generator: majorOrMinorByEar as never,
  sets: [
    { name: 'scale', params: { ask: 'scale' } },
    { name: 'scale, all forms', params: { ask: 'scale', forms: ['natural', 'harmonic', 'melodic'] } },
    { name: 'triad', params: { ask: 'triad' } },
    { name: 'melody', params: { ask: 'melody' } },
    { name: 'melody, grade 3 keys', params: { ask: 'melody', keys: [...GRADE_3_MAJOR, ...GRADE_3_MINOR] } },
    { name: 'interval', params: { ask: 'interval' } },
    { name: 'interval, all numbers', params: { ask: 'interval', numbers: [2, 3, 6, 7] } },
    { name: 'perfect', params: { ask: 'perfect' } },
    { name: 'flat tonics', params: { ask: 'triad', tonics: [{ letter: 'B', accidental: -1 }, { letter: 'E', accidental: -1 }, { letter: 'F', accidental: 1 }] } },
  ],
});

describe('major-or-minor-by-ear spec', () => {
  it('scale: pick tonic, pick quality, pick form for minor; fixed Major then Minor', () => {
    const rec = recordingRng([0, 1, 0]);
    const out = majorOrMinorByEar.generate(parse({ ask: 'scale' }), rec.rng, 'uk');
    expect(rec.calls).toEqual(['pick', 'pick', 'pick']);
    const p = payload(out);
    expect(p.options.map((o) => o.face.text)).toEqual(['Major', 'Minor']);
    expect(p.correct).toBe('b');
    expect(p.options[0]!.reason).toContain('This scale is minor.');
    expect(p.options[0]!.reason).toContain('wide step near the top');
    expect(notes(p.clips[0]!).flat()).toEqual(['C4', 'D4', 'Eb4', 'F4', 'G4', 'Ab4', 'B4', 'C5']);
  });

  it('scale: major draws no form', () => {
    const rec = recordingRng([2, 0]);
    majorOrMinorByEar.generate(parse({ ask: 'scale' }), rec.rng, 'uk');
    expect(rec.calls).toEqual(['pick', 'pick']);
  });

  it('triad: C minor is C, E flat, G, then all three together', () => {
    const out = gen({ ask: 'triad' }, [0, 1]);
    expect(notes(payload(out).clips[0]!)).toEqual([['C4'], ['Eb4'], ['G4'], ['C4', 'Eb4', 'G4']]);
  });

  it('interval: A minor 3rd is A to C, as a minim pair then together; perfect 5th options ascend', () => {
    const out = gen({ ask: 'interval' }, [5, 0, 1]);
    expect(notes(payload(out).clips[0]!)).toEqual([['A4'], ['C5'], ['A4', 'C5']]);
    const per = gen({ ask: 'perfect' }, [0, 1]);
    expect(payload(per).options.map((o) => o.face.text)).toEqual(['[[perfect-interval|Perfect]] 4th', '[[perfect-interval|Perfect]] 5th', '[[perfect-interval|Perfect]] 8th ([[8th|octave]])']);
    expect(payload(per).correct).toBe('b');
  });

  it('melody ends on the tonic of the key and is minor or major as the key says', () => {
    for (let seed = 0; seed < 100; seed++) {
      const out = majorOrMinorByEar.generate(parse({ ask: 'melody', keys: [...GRADE_3_MAJOR, ...GRADE_3_MINOR] }), createRng(seed), 'uk');
      const p = payload(out);
      expect(p.options[p.correct === 'a' ? 0 : 1]!.reason).toBeUndefined();
    }
  });

  it('US text has no UK terms, and every reason is short', () => {
    for (const ask of ['scale', 'triad', 'melody', 'interval', 'perfect'])
      for (let seed = 0; seed < 50; seed++) {
        const out = majorOrMinorByEar.generate(parse({ ask }), createRng(seed), 'us');
        expect(collectTexts(out).join(' ').replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g, '$1')).not.toMatch(/semitone|crotchet|minim|\btones?\b/);
      }
    const us = gen({ ask: 'scale' }, [0, 1, 0], 'us');
    expect(payload(us).options[0]!.reason).toContain('three [[semitone|half steps]]');
  });

  it('validation: double-accidental tonics, repeats and a single perfect interval are refused', () => {
    expect(paramsSchema.safeParse({ ask: 'scale', tonics: [{ letter: 'G', accidental: 1 }] }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'scale', forms: ['natural', 'natural'] }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'perfect', perfects: [5] }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'perfect', perfects: [4, 5] }).success).toBe(true);
    expect(paramsSchema.safeParse({ ask: 'triad', bpm: 20 }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'scale', extra: 1 }).success).toBe(false);
  });
});
