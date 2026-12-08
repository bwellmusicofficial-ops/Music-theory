import { describe, expect, it } from 'vitest';
import { pitch } from '@/engine/pitch';
import { createRng } from '@/engine/rng';
import type { Pitch } from '@/engine/types';
import { GRADE_2_MINOR, GRADE_3_MAJOR, GRADE_3_MINOR } from '../shared/params';
import { collectTexts, recordingRng, runBattery } from '../shared/test-kit';
import { paramsSchema, playScaleOrTriad } from './index';

const parse = (input: object) => paramsSchema.parse(input);
const names = (payload: unknown) => (payload as { targets: never[] }).targets.map(pitch.formatPitch);

runBattery({
  generator: playScaleOrTriad as never,
  sets: [
    { name: 'scale', params: { ask: 'scale' } },
    { name: 'scale, labels, wider keys', params: { ask: 'scale', keys: ['C', 'G', 'D', 'F', 'A', 'E', 'B'], showLabels: true } },
    { name: 'degree', params: { ask: 'degree' } },
    { name: 'degree 3, 5 and 8', params: { ask: 'degree', degrees: [3, 5, 8] } },
    { name: 'triad', params: { ask: 'triad' } },
    { name: 'triad, wider keys', params: { ask: 'triad', keys: ['A', 'E', 'B', 'F'] } },
    // Grades 2 and 3
    { name: 'scale, grade 3 keys, all forms, both directions', params: { ask: 'scale', keys: [...GRADE_3_MAJOR, ...GRADE_3_MINOR].filter((_, i) => i !== 0), forms: ['natural', 'harmonic', 'melodic'] } },
    { name: 'scale down', params: { ask: 'scale', keys: [...GRADE_3_MAJOR.slice(1), ...GRADE_3_MINOR], forms: ['natural', 'harmonic', 'melodic'], direction: 'down' } },
    { name: 'degree, minor, all forms', params: { ask: 'degree', keys: GRADE_3_MINOR, forms: ['natural', 'harmonic', 'melodic'] } },
    { name: 'degree 6 and 7, labels', params: { ask: 'degree', keys: GRADE_3_MINOR, degrees: [6, 7], showLabels: true } },
    { name: 'triad, grade 3 keys', params: { ask: 'triad', keys: [...GRADE_3_MAJOR, ...GRADE_3_MINOR] } },
  ],
});

describe('play-scale-or-triad spec', () => {
  it('scale: one pick for the tonic', () => {
    const { rng, calls } = recordingRng([2]);
    const out = playScaleOrTriad.generate(parse({ ask: 'scale' }), rng, 'uk');
    expect(calls).toEqual(['pick']);
    expect(out.prompt).toBe('Play the scale of D major, going up.');
    expect(names(out.payload)).toEqual(['D4', 'E4', 'F#4', 'G4', 'A4', 'B4', 'C#5', 'D5']);
    expect(out.payload).toMatchObject({ low: { letter: 'D', octave: 4 }, high: { letter: 'D', octave: 5 }, mode: 'sequence', octave: 'exact' });
  });

  it('degree: pick tonic, pick degree', () => {
    const { rng, calls } = recordingRng([1, 3]);
    const out = playScaleOrTriad.generate(parse({ ask: 'degree' }), rng, 'uk');
    expect(calls).toEqual(['pick', 'pick']);
    expect(out.prompt).toBe('Play note 5 of the scale of G major.');
    expect(names(out.payload)).toEqual(['D5']);
  });

  it('triad: together, from the engine', () => {
    const out = playScaleOrTriad.generate(parse({ ask: 'triad' }), recordingRng([3]).rng, 'uk');
    expect(out.prompt).toBe('Play the tonic [[triad|triad]] of F major.');
    expect(names(out.payload)).toEqual(['F4', 'A4', 'C5']);
    expect(out.payload).toMatchObject({ mode: 'together' });
  });
});


// --- Grades 2 and 3 -----------------------------------------------------------------------------

const k = (letter: string, accidental: number, mode: 'major' | 'minor') => ({ tonic: { letter, accidental }, mode });
const shown = (payload: unknown) => (payload as { targets: Pitch[] }).targets.map((p) => pitch.displayPitchClass(p) + p.octave);
const range = (payload: unknown) => {
  const p = payload as { low: Pitch; high: Pitch };
  return `${pitch.displayPitchClass(p.low)}${p.low.octave}-${pitch.displayPitchClass(p.high)}${p.high.octave}`;
};
const play = (params: object, picks: number[]) => playScaleOrTriad.generate(parse(params), recordingRng(picks).rng, 'uk');

describe('play-scale-or-triad: Grades 2 and 3', () => {
  it.each([
    [k('B', -1, 'major'), 'A4-B5'],
    [k('E', -1, 'major'), 'D4-E5'],
    [k('A', -1, 'major'), 'G4-A5'],
    [k('F', 1, 'minor'), 'F4-G5'],
    [k('C', 1, 'minor'), 'C4-D5'],
    [k('A', 0, 'minor'), 'A4-A5'],
    [k('E', 0, 'major'), 'E4-E5'],
  ])('%j: the keyboard runs %s', (key, expected) => {
    expect(range(play({ ask: 'scale', keys: [key] }, [0]).payload)).toBe(expected);
  });

  it('every target is on the keyboard, in every Grade 2 and 3 key, form, direction and ask, and the keyboard is at most 9 white keys', () => {
    const keys = [...GRADE_3_MAJOR, ...GRADE_3_MINOR].filter((_, i) => i !== 0);
    for (let seed = 0; seed < 150; seed += 1) {
      for (const ask of ['scale', 'degree', 'triad'] as const) {
        const out = playScaleOrTriad.generate(parse({ ask, keys, forms: ['natural', 'harmonic', 'melodic'], ...(ask === 'scale' && seed % 2 ? { direction: 'down' } : {}) }), createRng(seed), 'uk');
        const p = out.payload as { low: Pitch; high: Pitch; targets: Pitch[] };
        const lo = pitch.toMidi(p.low);
        const hi = pitch.toMidi(p.high);
        for (const t of p.targets) expect(pitch.toMidi(t)).toBeGreaterThanOrEqual(lo);
        for (const t of p.targets) expect(pitch.toMidi(t)).toBeLessThanOrEqual(hi);
        const whites = Array.from({ length: hi - lo + 1 }, (_, i) => (lo + i) % 12).filter((c) => [0, 2, 4, 5, 7, 9, 11].includes(c)).length;
        expect(whites).toBeLessThanOrEqual(9);
      }
    }
  });

  it('engine-checked scales: B flat major up, G melodic minor down, A harmonic minor, C sharp harmonic minor', () => {
    expect(shown(play({ ask: 'scale', keys: [k('B', -1, 'major')] }, [0]).payload)).toEqual(['B♭4', 'C5', 'D5', 'E♭5', 'F5', 'G5', 'A5', 'B♭5']);
    const down = play({ ask: 'scale', keys: [k('G', 0, 'minor')], forms: ['melodic'], direction: 'down' }, [0, 0]);
    expect(down.prompt).toBe('Play the scale of G [[melodic-minor-scale|melodic minor]], going down.');
    expect(shown(down.payload)).toEqual(['G5', 'F5', 'E♭5', 'D5', 'C5', 'B♭4', 'A4', 'G4']);
    expect(shown(play({ ask: 'scale', keys: [k('A', 0, 'minor')] }, [0, 0]).payload)).toEqual(['A4', 'B4', 'C5', 'D5', 'E5', 'F5', 'G♯5', 'A5']);
    expect(shown(play({ ask: 'scale', keys: [k('C', 1, 'minor')] }, [0, 0]).payload)).toEqual(['C♯4', 'D♯4', 'E4', 'F♯4', 'G♯4', 'A4', 'B♯4', 'C♯5']);
  });

  it('C sharp minor: B sharp is the key C (MIDI 72), inside the C4 to D5 keyboard', () => {
    const out = play({ ask: 'scale', keys: [k('C', 1, 'minor')] }, [0, 0]);
    const targets = (out.payload as { targets: Pitch[] }).targets;
    expect(pitch.toMidi(targets[6]!)).toBe(72);
    expect(pitch.toMidi(targets[7]!)).toBe(73);
  });

  it('triads: A minor A C E, B flat major, C sharp minor', () => {
    const a = play({ ask: 'triad', keys: [k('A', 0, 'minor')] }, [0]);
    expect(a.prompt).toBe('Play the tonic [[triad|triad]] of A minor.');
    expect(shown(a.payload)).toEqual(['A4', 'C5', 'E5']);
    expect(shown(play({ ask: 'triad', keys: [k('B', -1, 'major')] }, [0]).payload)).toEqual(['B♭4', 'D5', 'F5']);
    expect(shown(play({ ask: 'triad', keys: [k('C', 1, 'minor')] }, [0]).payload)).toEqual(['C♯4', 'E4', 'G♯4']);
  });

  it('degree: the named form decides the 6th and 7th notes (D minor)', () => {
    // picks: key, form, degree index (degrees [6, 7])
    const f = (form: string, degreeIndex: number) => shown(play({ ask: 'degree', keys: [k('D', 0, 'minor')], forms: [form], degrees: [6, 7] }, [0, 0, degreeIndex]).payload);
    expect(f('natural', 0)).toEqual(['B♭4']);
    expect(f('natural', 1)).toEqual(['C5']);
    expect(f('harmonic', 1)).toEqual(['C♯5']);
    expect(f('melodic', 0)).toEqual(['B4']);
    expect(f('melodic', 1)).toEqual(['C♯5']);
  });

  it('rng calls: key, then form only for a minor key (scale, degree), then the degree', () => {
    const minorScale = recordingRng([0, 0]);
    playScaleOrTriad.generate(parse({ ask: 'scale', keys: [k('A', 0, 'minor')] }), minorScale.rng, 'uk');
    expect(minorScale.calls).toEqual(['pick', 'pick']);
    const majorScale = recordingRng([0]);
    playScaleOrTriad.generate(parse({ ask: 'scale', keys: [k('B', -1, 'major')] }), majorScale.rng, 'uk');
    expect(majorScale.calls).toEqual(['pick']);
    const minorDegree = recordingRng([0, 0, 0]);
    playScaleOrTriad.generate(parse({ ask: 'degree', keys: [k('A', 0, 'minor')] }), minorDegree.rng, 'uk');
    expect(minorDegree.calls).toEqual(['pick', 'pick', 'pick']);
    const minorTriad = recordingRng([0]);
    playScaleOrTriad.generate(parse({ ask: 'triad', keys: [k('A', 0, 'minor')] }), minorTriad.rng, 'uk');
    expect(minorTriad.calls).toEqual(['pick']);
  });

  it('validation: direction down only with scale; no repeats of forms or keys', () => {
    expect(paramsSchema.safeParse({ ask: 'degree', direction: 'down' }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'scale', direction: 'down' }).success).toBe(true);
    expect(paramsSchema.safeParse({ ask: 'scale', forms: ['natural', 'natural'] }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'scale', keys: ['A', k('A', 0, 'major')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'scale', keys: [k('G', 1, 'major')] }).success).toBe(false);
    expect(GRADE_2_MINOR).toHaveLength(3);
  });

  it('US text: the same prompts', () => {
    for (let seed = 0; seed < 40; seed += 1) {
      const out = playScaleOrTriad.generate(parse({ ask: 'scale', keys: GRADE_3_MINOR, forms: ['natural', 'harmonic', 'melodic'], direction: 'down' }), createRng(seed), 'us');
      expect(collectTexts(out).join(' ')).not.toMatch(/semitone|\btones?\b/);
    }
  });
});
