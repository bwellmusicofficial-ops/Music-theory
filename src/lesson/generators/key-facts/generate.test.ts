import { describe, expect, it } from 'vitest';
import { pitch } from '@/engine/pitch';
import { createRng } from '@/engine/rng';
import type { Passage } from '@/engine/types';
import { GRADE_2_MAJOR, GRADE_2_MINOR, GRADE_3_MAJOR, GRADE_3_MINOR } from '../shared/params';
import { collectTexts, recordingRng, runBattery } from '../shared/test-kit';
import { keyFacts, paramsSchema } from './index';

const parse = (input: object) => paramsSchema.parse(input);
const wide = ['C', 'G', 'D', 'F', 'A', 'E', 'B'];
const k = (letter: string, accidental: number, mode: 'major' | 'minor') => ({ tonic: { letter, accidental }, mode });
const grade3 = [...GRADE_3_MAJOR, ...GRADE_3_MINOR];
const grade2 = [...GRADE_2_MAJOR, ...GRADE_2_MINOR];
const ALL_FORMS = ['natural', 'harmonic', 'melodic'];

runBattery({
  generator: keyFacts as never,
  sets: [
    { name: 'name-key', params: { ask: 'name-key' } },
    { name: 'name-key, bass, wide', params: { ask: 'name-key', clef: 'bass', keys: wide } },
    { name: 'accidentals', params: { ask: 'accidentals' } },
    { name: 'accidentals, three options', params: { ask: 'accidentals', options: 3, keys: wide } },
    { name: 'from-triad', params: { ask: 'from-triad' } },
    { name: 'from-triad, bass', params: { ask: 'from-triad', clef: 'bass', options: 3 } },
    { name: 'degree-note', params: { ask: 'degree-note' } },
    { name: 'degree-note, four options', params: { ask: 'degree-note', options: 4, keys: wide } },
    { name: 'note-degree', params: { ask: 'note-degree' } },
    { name: 'note-degree, four options', params: { ask: 'note-degree', options: 4 } },
    // Grades 2 and 3: key objects, minor keys, three new asks
    { name: 'name-key, grade 3 keys, mixed modes', params: { ask: 'name-key', keys: grade3 } },
    { name: 'name-key, minor only, bass', params: { ask: 'name-key', clef: 'bass', keys: GRADE_3_MINOR, options: 4 } },
    { name: 'accidentals, grade 3 keys', params: { ask: 'accidentals', keys: grade3, options: 4 } },
    { name: 'from-triad, grade 3 keys', params: { ask: 'from-triad', keys: grade3, options: 4 } },
    { name: 'from-triad, grade 2 keys, bass', params: { ask: 'from-triad', keys: grade2, clef: 'bass' } },
    { name: 'degree-note, minor, all forms', params: { ask: 'degree-note', keys: GRADE_3_MINOR, forms: ALL_FORMS, options: 4 } },
    { name: 'degree-note, grade 3 major', params: { ask: 'degree-note', keys: GRADE_3_MAJOR, options: 4 } },
    { name: 'note-degree, minor, all forms', params: { ask: 'note-degree', keys: GRADE_3_MINOR, forms: ALL_FORMS, options: 4 } },
    { name: 'relative, grade 3 keys', params: { ask: 'relative', keys: grade3, options: 4 } },
    { name: 'relative, three options', params: { ask: 'relative', keys: ['C', 'G', 'D', 'F', 'A'] } },
    { name: 'melody-key, grade 3 keys', params: { ask: 'melody-key', keys: grade3, options: 3 } },
    { name: 'melody-key, bass', params: { ask: 'melody-key', keys: grade3, clef: 'bass' } },
    { name: 'is-tonic-triad, grade 3 keys', params: { ask: 'is-tonic-triad', keys: grade3 } },
    { name: 'is-tonic-triad, bass, some faults', params: { ask: 'is-tonic-triad', keys: grade2, clef: 'bass', triadFaults: ['dominant', 'wrong-note'] } },
  ],
});

const options = (out: { payload: unknown }) =>
  (out.payload as { options: { face: { text: string }; reason?: string }[] }).options;

describe('key-facts spec', () => {
  it('rejects bad params', () => {
    expect(paramsSchema.safeParse({ ask: 'name-key', keys: ['C'] }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'degree-note', keys: ['C'] }).success).toBe(true);
  });

  it('name-key: pick key, shuffle others, final shuffle; example with reasons from the engine', () => {
    const { rng, calls } = recordingRng([2]);
    const out = keyFacts.generate(parse({ ask: 'name-key', options: 3 }), rng, 'uk');
    expect(calls).toEqual(['pick', 'shuffle', 'shuffle']);
    expect(out.prompt).toBe('Which key has this [[key-signature|key signature]]?');
    expect(options(out).map((o) => o.face.text)).toEqual(['D major', 'C major', 'G major']);
    expect(options(out)[1]!.reason).toBe('C major has no sharps or flats. This signature has two sharps, F♯ and C♯, so the key is D major.');
    expect(options(out)[2]!.reason).toBe('G major has one sharp, F♯. This signature has two sharps, F♯ and C♯, so the key is D major.');
  });

  it('name-key: C major says its empty signature has no sharps or flats; other keys do not', () => {
    const c = keyFacts.generate(parse({ ask: 'name-key' }), recordingRng([0]).rng, 'uk');
    expect(c.prompt).toBe('Which key has this [[key-signature|key signature]]? It has no sharps or flats.');
    const g = keyFacts.generate(parse({ ask: 'name-key' }), recordingRng([1]).rng, 'uk');
    expect(g.prompt).toBe('Which key has this [[key-signature|key signature]]?');
  });

  it('name-key: C major is asked, and no more often than each other Grade 1 key', () => {
    const counts: Record<string, number> = { C: 0, G: 0, D: 0, F: 0 };
    for (let seed = 1; seed <= 800; seed++) {
      const out = keyFacts.generate(parse({ ask: 'name-key' }), createRng(seed), 'uk');
      const passage = (out.payload as { exhibit: { passage: { key: { tonic: { letter: string } } } } }).exhibit.passage;
      counts[passage.key.tonic.letter]!++;
    }
    expect(counts.C).toBeGreaterThan(100);
    const others = [counts.G!, counts.D!, counts.F!];
    expect(counts.C!).toBeLessThanOrEqual(Math.min(...others) * 1.4);
  });

  it('accidentals: the options are the signatures', () => {
    const { rng } = recordingRng([3]);
    const out = keyFacts.generate(parse({ ask: 'accidentals' }), rng, 'uk');
    expect(out.prompt).toBe('Which notes are sharp or flat in F major?');
    expect(options(out).map((o) => o.face.text)).toEqual(['B♭', 'No sharps or flats', 'F♯', 'F♯ and C♯']);
    expect(options(out)[1]!.reason).toBe('That is the signature of C major: no sharps or flats. F major has one flat, B♭.');
  });

  it('from-triad: the exhibit chord is the tonic triad and the reasons list the other triads', () => {
    const { rng } = recordingRng([2]);
    const out = keyFacts.generate(parse({ ask: 'from-triad', options: 3 }), rng, 'uk');
    const payload = out.payload as { exhibit: { passage: { key: { tonic: { letter: string } }; bars: { events: { pitches: { letter: string; accidental: number }[] }[] }[] } } };
    expect(payload.exhibit.passage.key.tonic.letter).toBe('C');
    expect(payload.exhibit.passage.bars[0]!.events[0]!.pitches.map((p) => `${p.letter}${p.accidental}`)).toEqual(['D0', 'F1', 'A0']);
    expect(options(out)[1]!.reason).toBe('The tonic [[triad|triad]] of C major is C, E and G. These notes are D, F♯ and A, so the key is D major.');
  });

  it('degree-note: pick key, pick degree, final shuffle; F sharp loses its sign as a wrong option', () => {
    const { rng, calls } = recordingRng([1, 5]);
    const out = keyFacts.generate(parse({ ask: 'degree-note', options: 4 }), rng, 'uk');
    expect(calls).toEqual(['pick', 'pick', 'shuffle']);
    // G major, degree 7 is F sharp.
    expect(out.prompt).toBe('In G major, which note is note 7 of the scale?');
    expect(options(out).map((o) => o.face.text)).toEqual(['F♯', 'E', 'D', 'F']);
    expect(options(out)[1]!.reason).toBe('E is note 6 of G major, not note 7.');
    expect(options(out)[3]!.reason).toBe('F is not in G major: the key signature makes it F♯.');
  });

  it('note-degree: ordinals, and the reason names the note on the wrong degree', () => {
    const { rng } = recordingRng([2, 2]);
    const out = keyFacts.generate(parse({ ask: 'note-degree' }), rng, 'uk');
    // D major, n = 4: G.
    expect(out.prompt).toBe('In D major, which number is the note G?');
    expect(options(out).map((o) => o.face.text)).toEqual(['4th', '3rd', '5th']);
    expect(options(out)[1]!.reason).toBe('G is note 4 of D major. Note 3 is F♯.');
  });
});


// --- Grades 2 and 3 -----------------------------------------------------------------------------

const texts = (out: { payload: unknown }) => options(out).map((o) => o.face.text);
const passageOf = (out: { payload: unknown }) => (out.payload as { exhibit: { passage: Passage } }).exhibit.passage;
const noteNames = (passage: Passage) => passage.bars.flatMap((b) => b.events.flatMap((e) => (e.kind === 'note' ? e.pitches.map((p) => pitch.displayPitchClass(p) + p.octave) : [])));
const chord = (passage: Passage) => passage.bars[0]!.events[0]!.kind === 'note' ? (passage.bars[0]!.events[0] as { pitches: { letter: string; accidental: number; octave: number }[] }).pitches.map((p) => pitch.displayPitchClass(p as never) + p.octave) : [];

describe('key-facts validation (Grades 2 and 3)', () => {
  it('accepts key objects and letters, and refuses repeats across the two forms', () => {
    expect(paramsSchema.safeParse({ ask: 'relative', keys: ['C', k('A', 0, 'minor')] }).success).toBe(true);
    expect(paramsSchema.safeParse({ ask: 'relative', keys: ['A', k('A', 0, 'major')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'relative', keys: [k('G', 1, 'minor')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'relative', keys: ['B'] }).success).toBe(true);
  });

  it('name-key and accidentals with a minor key: each mode that occurs needs two keys, and options fit the smaller group', () => {
    expect(paramsSchema.safeParse({ ask: 'name-key', keys: ['C', 'G', k('A', 0, 'minor')] }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'name-key', keys: ['C', 'G', k('A', 0, 'minor'), k('E', 0, 'minor')] }).success).toBe(true);
    expect(paramsSchema.safeParse({ ask: 'name-key', keys: ['C', 'G', 'D', k('A', 0, 'minor'), k('E', 0, 'minor')], options: 3 }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'accidentals', keys: ['C', 'G', 'D', k('A', 0, 'minor'), k('E', 0, 'minor')], options: 2 }).success).toBe(true);
    // from-triad needs no same-mode groups
    expect(paramsSchema.safeParse({ ask: 'from-triad', keys: ['C', k('A', 0, 'minor')] }).success).toBe(true);
  });

  it('is-tonic-triad takes no options; relative and melody-key take 2 to 4; forms and faults do not repeat', () => {
    expect(paramsSchema.safeParse({ ask: 'is-tonic-triad', options: 2 }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'relative', options: 5 }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'melody-key', keys: ['C'], options: 4 }).success).toBe(true);
    expect(paramsSchema.safeParse({ ask: 'degree-note', forms: ['harmonic', 'harmonic'] }).success).toBe(false);
    expect(paramsSchema.safeParse({ ask: 'is-tonic-triad', triadFaults: ['mode', 'mode'] }).success).toBe(false);
  });
});

describe('key-facts: key objects in the Grade 1 asks', () => {
  it('name-key names the mode, never offers a key with its relative, and says when the signature is empty', () => {
    const params = parse({ ask: 'name-key', keys: ['C', 'G', 'D', k('A', 0, 'minor'), k('E', 0, 'minor'), k('D', 0, 'minor')], options: 3 });
    for (let seed = 0; seed < 200; seed++) {
      const out = keyFacts.generate(params, createRng(seed), 'uk');
      const shown = passageOf(out).key;
      const names = texts(out);
      expect(out.prompt).toContain(`Which ${shown.mode} key has this`);
      expect(names.every((n) => n.endsWith(shown.mode))).toBe(true);
      if (pitch.keySignature(shown) === 0) expect(out.prompt).toContain('It has no sharps or flats.');
      else expect(out.prompt).not.toContain('It has no sharps or flats.');
    }
  });

  it('accidentals for a minor key asks for the signature (E harmonic minor also has D sharp)', () => {
    const out = keyFacts.generate(parse({ ask: 'accidentals', keys: [k('E', 0, 'minor'), k('B', 0, 'minor')], options: 2 }), recordingRng([0]).rng, 'uk');
    expect(out.prompt).toBe('Which sharps or flats are in the [[key-signature|key signature]] of E minor?');
    expect(texts(out)).toEqual(['F♯', 'F♯ and C♯']);
  });

  it('from-triad builds the minor triad of a minor key (engine: C sharp minor C♯ E G♯, E major E G♯ B)', () => {
    const csharp = keyFacts.generate(parse({ ask: 'from-triad', keys: [k('C', 1, 'minor'), k('E', 0, 'major')], options: 2 }), recordingRng([0]).rng, 'uk');
    expect(chord(passageOf(csharp))).toEqual(['C♯4', 'E4', 'G♯4']);
    expect(options(csharp)[1]!.reason).toBe('The tonic [[triad|triad]] of E major is E, G♯ and B. These notes are C♯, E and G♯, so the key is C♯ minor.');
    const e = keyFacts.generate(parse({ ask: 'from-triad', keys: [k('C', 1, 'minor'), k('E', 0, 'major')], options: 2 }), recordingRng([1]).rng, 'uk');
    expect(chord(passageOf(e))).toEqual(['E4', 'G♯4', 'B4']);
  });
});

describe('key-facts: minor degrees', () => {
  it('draws the key, the degree, then the form (minor only), then the final shuffle', () => {
    const minor = recordingRng([0, 5, 0]);
    keyFacts.generate(parse({ ask: 'degree-note', keys: [k('A', 0, 'minor'), k('E', 0, 'minor')], forms: ['harmonic', 'natural'] }), minor.rng, 'uk');
    expect(minor.calls).toEqual(['pick', 'pick', 'pick', 'shuffle']);
    const major = recordingRng([0, 5]);
    keyFacts.generate(parse({ ask: 'degree-note', keys: [k('B', -1, 'major')] }), major.rng, 'uk');
    expect(major.calls).toEqual(['pick', 'pick', 'shuffle']);
  });

  it('note 7 of A harmonic minor is G sharp; the natural G comes first among the wrong options with its reason', () => {
    const out = keyFacts.generate(parse({ ask: 'degree-note', keys: [k('A', 0, 'minor'), k('E', 0, 'minor')], options: 4 }), recordingRng([0, 5]).rng, 'uk');
    expect(out.prompt).toBe('In A [[harmonic-minor-scale|harmonic minor]], which note is note 7 of the scale?');
    expect(texts(out)).toEqual(['G♯', 'G', 'F', 'E']);
    expect(options(out)[1]!.reason).toBe('G is note 7 of A [[natural-minor-scale|natural minor]]. A [[harmonic-minor-scale|harmonic minor]] has G♯ as note 7.');
    expect(options(out)[2]!.reason).toBe('F is note 6 of A [[harmonic-minor-scale|harmonic minor]], not note 7.');
  });

  it('note 6 of A melodic minor going up is F sharp; the other forms give F', () => {
    const out = keyFacts.generate(parse({ ask: 'degree-note', keys: [k('A', 0, 'minor')], forms: ['melodic'], options: 3 }), recordingRng([0, 4, 0]).rng, 'uk');
    expect(out.prompt).toBe('In A [[melodic-minor-scale|melodic minor]] going up, which note is note 6 of the scale?');
    expect(texts(out)).toEqual(['F♯', 'F', 'E']);
    expect(options(out)[1]!.reason).toBe('F is note 6 of A [[natural-minor-scale|natural minor]]. A [[melodic-minor-scale|melodic minor]] has F♯ as note 6.');
  });

  it('every minor degree matches the engine tables of docs/generators-grades-2-3.md 2.1.1 (written out by hand)', () => {
    const tables: Record<string, Record<string, string[]>> = {
      'A minor': { natural: ['A', 'B', 'C', 'D', 'E', 'F', 'G'], harmonic: ['A', 'B', 'C', 'D', 'E', 'F', 'G♯'], melodic: ['A', 'B', 'C', 'D', 'E', 'F♯', 'G♯'] },
      'D minor': { harmonic: ['D', 'E', 'F', 'G', 'A', 'B♭', 'C♯'], melodic: ['D', 'E', 'F', 'G', 'A', 'B', 'C♯'] },
      'F minor': { harmonic: ['F', 'G', 'A♭', 'B♭', 'C', 'D♭', 'E'], melodic: ['F', 'G', 'A♭', 'B♭', 'C', 'D', 'E'] },
    };
    const keyOf: Record<string, ReturnType<typeof k>> = { 'A minor': k('A', 0, 'minor'), 'D minor': k('D', 0, 'minor'), 'F minor': k('F', 0, 'minor') };
    const seen = new Set<string>();
    for (const [keyName, forms] of Object.entries(tables)) {
      for (const [form, notes] of Object.entries(forms)) {
        for (let n = 2; n <= 7; n++) {
          const out = keyFacts.generate(parse({ ask: 'degree-note', keys: [keyOf[keyName]!], forms: [form] }), recordingRng([0, n - 2, 0]).rng, 'uk');
          expect(texts(out)[0], `${keyName} ${form} note ${n}`).toBe(notes[n - 1]);
          seen.add(`${keyName} ${form} ${n}`);
        }
      }
    }
    expect(seen.size).toBe(42);
  });

  it('note-degree does not name the form, and writes note 6 or 7 as both forms', () => {
    // E minor, n = 7 (index 5 of 2..7), harmonic: D sharp
    const out = keyFacts.generate(parse({ ask: 'note-degree', keys: [k('E', 0, 'minor')], options: 4 }), recordingRng([0, 5]).rng, 'uk');
    expect(out.prompt).toBe('In E minor, which number is the note D♯?');
    expect(texts(out)).toEqual(['7th', '6th', '8th', '5th']);
    expect(options(out)[1]!.reason).toBe('D♯ is note 7 of E minor. Note 6 is C or C♯.');
    const g = keyFacts.generate(parse({ ask: 'note-degree', keys: [k('A', 0, 'minor')], options: 4 }), recordingRng([0, 4]).rng, 'uk');
    // A minor, n = 6 (F in the natural form, F sharp going up): the right note shown is the harmonic one, F
    expect(g.prompt).toBe('In A minor, which number is the note F?');
    expect(options(g)[1]!.reason).toBe('F is note 6 of A minor. Note 5 is E.');
    expect(options(g)[2]!.reason).toBe('F is note 6 of A minor. Note 7 is G or G♯.');
  });
});

describe('key-facts: relative', () => {
  const asked = (key: ReturnType<typeof k> | string, picks = [0]) =>
    keyFacts.generate(parse({ ask: 'relative', keys: [key], options: 4 }), recordingRng(picks).rng, 'uk');

  it('draws the key, then the final shuffle', () => {
    const { rng, calls } = recordingRng([0]);
    keyFacts.generate(parse({ ask: 'relative', keys: ['C'] }), rng, 'uk');
    expect(calls).toEqual(['pick', 'shuffle']);
  });

  it.each([
    ['C', 'What is the [[relative-minor|relative minor]] of C major?', ['A minor', 'C minor', 'E♭ minor', 'E minor', 'D minor']],
    ['A', 'What is the [[relative-minor|relative minor]] of A major?', ['F♯ minor', 'A minor', 'C minor', 'C♯ minor', 'B minor']],
    [k('B', -1, 'major'), 'What is the [[relative-minor|relative minor]] of B♭ major?', ['G minor', 'B♭ minor', 'D minor', 'C minor']],
    [k('A', 0, 'minor'), 'What is the [[relative-major|relative major]] of A minor?', ['C major', 'A major', 'F♯ major', 'G major', 'F major']],
    [k('C', 1, 'minor'), 'What is the [[relative-major|relative major]] of C♯ minor?', ['E major', 'C♯ major', 'B major', 'A major']],
  ] as const)('%j: the engine-checked answer and wrong options in order', (key, prompt, expected) => {
    const out = asked(key as never);
    expect(out.prompt).toBe(prompt);
    expect(texts(out)).toEqual(expected.slice(0, 4));
  });

  it('every Grade 2 and 3 key has three wrong options, all real keys, and the answer is the relative', () => {
    for (const key of grade3) {
      const out = asked(key as never);
      const names = texts(out);
      expect(new Set(names).size).toBe(4);
      expect(names[0]).toBe(pitch.keyName(pitch.relativeKey(key)));
      for (const n of names) expect(pitch.allKeys().map(pitch.keyName)).toContain(n);
    }
  });

  it('the parallel key has its own reason; the others name the two signatures', () => {
    const out = asked(k('A', 0, 'minor'));
    expect(options(out)[1]!.reason).toBe('A major starts on the same note but has three sharps, F♯, C♯ and G♯. The relative major shares the key signature of A minor: it is C major.');
    expect(options(out)[2]!.reason).toBe('F♯ major has six sharps, F♯, C♯, G♯, D♯, A♯ and E♯, but A minor has no sharps or flats. Its relative major shares that key signature: C major.');
  });
});

describe('key-facts: melody-key', () => {
  const melody = (key: ReturnType<typeof k> | string, contour = 0, extra: object = {}) =>
    keyFacts.generate(parse({ ask: 'melody-key', keys: [key], ...extra }), recordingRng([0, contour]).rng, 'uk');

  it('draws the key, the contour, then the final shuffle', () => {
    const { rng, calls } = recordingRng([0, 1]);
    keyFacts.generate(parse({ ask: 'melody-key', keys: ['C'] }), rng, 'uk');
    expect(calls).toEqual(['pick', 'pick', 'shuffle']);
  });

  it('writes the engine-checked melodies, with the key signature (contour 1, treble)', () => {
    expect(noteNames(passageOf(melody(k('A', 0, 'minor'))))).toEqual(['A4', 'C5', 'E5', 'C5', 'B4', 'G♯4', 'A4']);
    expect(noteNames(passageOf(melody(k('G', 0, 'minor'))))).toEqual(['G4', 'B♭4', 'D5', 'B♭4', 'A4', 'F♯4', 'G4']);
    expect(noteNames(passageOf(melody('C')))).toEqual(['C4', 'E4', 'G4', 'E4', 'D4', 'B3', 'C4']);
    expect(passageOf(melody(k('G', 0, 'minor'))).key).toEqual(k('G', 0, 'minor'));
  });

  it('the rhythm is four crotchets, then two crotchets and a minim', () => {
    const p = passageOf(melody('F'));
    expect(p.bars.map((b) => b.events.map((e) => (e.kind === 'note' ? e.duration.value : 'rest')))).toEqual([
      ['crotchet', 'crotchet', 'crotchet', 'crotchet'],
      ['crotchet', 'crotchet', 'minim'],
    ]);
  });

  it('every melody stays within two ledger lines, in both clefs, and ends on the tonic', () => {
    for (const clef of ['treble', 'bass'] as const) {
      for (const key of grade3) {
        for (let contour = 0; contour < 4; contour++) {
          const p = passageOf(melody(key as never, contour, { clef }));
          for (const e of p.bars.flatMap((b) => b.events)) {
            if (e.kind !== 'note') continue;
            const position = pitch.stavePosition(e.pitches[0]!, clef);
            expect(position, `${pitch.keyName(key)} ${clef} contour ${contour}`).toBeGreaterThanOrEqual(-3);
            expect(position).toBeLessThanOrEqual(11);
          }
          const last = p.bars[1]!.events[2] as { pitches: { letter: string; accidental: number }[] };
          expect({ letter: last.pitches[0]!.letter, accidental: last.pitches[0]!.accidental }).toEqual(key.tonic);
        }
      }
    }
  });

  it('a minor melody always shows its raised 7th as an accidental, and the reasons say which note', () => {
    for (const key of GRADE_3_MINOR) {
      for (let contour = 0; contour < 4; contour++) {
        const p = passageOf(melody(key as never, contour));
        const raised = pitch.degree(key, 7);
        const notes = p.bars.flatMap((b) => b.events).flatMap((e) => (e.kind === 'note' ? e.pitches : []));
        expect(notes.some((n) => n.letter === raised.letter && n.accidental === raised.accidental)).toBe(true);
      }
    }
    const out = melody(k('A', 0, 'minor'));
    expect(texts(out)).toEqual(['A minor', 'C major']);
    expect(options(out)[1]!.reason).toBe('The G♯ is the raised 7th note of A minor, and the melody ends on A. Both point to A minor, not C major.');
    const major = melody('C');
    expect(options(major)[1]!.reason).toBe('The melody ends on C and has no G♯, the raised 7th of A minor. It is in C major.');
  });

  it('more options add the parallel key, then one more sharp or flat', () => {
    const out = melody(k('A', 0, 'minor'), 0, { options: 4 });
    expect(texts(out)).toEqual(['A minor', 'C major', 'A major', 'E minor']);
    expect(options(out)[2]!.reason).toBe('A major has three sharps, F♯, C♯ and G♯, but this [[key-signature|key signature]] has no sharps or flats.');
  });
});

describe('key-facts: is-tonic-triad', () => {
  const triad = (key: ReturnType<typeof k> | string, picks: number[], clef = 'treble') =>
    keyFacts.generate(parse({ ask: 'is-tonic-triad', keys: [key], clef }), recordingRng(picks).rng, 'uk');

  it('draws the key, then yes or no, then (no only) the fault, with no final shuffle', () => {
    const yes = recordingRng([0, 0]);
    keyFacts.generate(parse({ ask: 'is-tonic-triad', keys: ['C'] }), yes.rng, 'uk');
    expect(yes.calls).toEqual(['pick', 'pick']);
    const no = recordingRng([0, 1, 2]);
    keyFacts.generate(parse({ ask: 'is-tonic-triad', keys: ['C'] }), no.rng, 'uk');
    expect(no.calls).toEqual(['pick', 'pick', 'pick']);
  });

  it('the yes case shows the tonic triad; options are always Yes then No', () => {
    const out = triad('C', [0, 0]);
    expect(out.prompt).toBe('Is this the tonic [[triad|triad]] of C major?');
    expect(chord(passageOf(out))).toEqual(['C4', 'E4', 'G4']);
    expect(texts(out)).toEqual(['Yes', 'No']);
    expect((out.payload as { correct: string }).correct).toBe('a');
    expect(options(out)[1]!.reason).toBe('These notes, C, E and G, are notes 1, 3 and 5 of C major, so this is its tonic [[major-triad|major triad]].');
  });

  it.each([
    ['mode', 0, ['C4', 'E♭4', 'G4'], ['D4', 'F♯4', 'A4']],
    ['relative', 1, ['A4', 'C5', 'E5'], ['F4', 'A4', 'C5']],
    ['dominant', 2, ['G4', 'B4', 'D5'], ['A4', 'C♯5', 'E5']],
    ['wrong-note', 3, ['C4', 'E4', 'A4'], ['D4', 'F4', 'B♭4']],
  ] as const)('fault %s: the engine-checked chord in C major and D minor', (_fault, index, c, d) => {
    const inC = triad('C', [0, 1, index]);
    expect(chord(passageOf(inC))).toEqual(c);
    expect((inC.payload as { correct: string }).correct).toBe('b');
    const inD = triad(k('D', 0, 'minor'), [0, 1, index]);
    expect(chord(passageOf(inD))).toEqual(d);
  });

  it('the reasons for each fault', () => {
    expect(options(triad('C', [0, 1, 0]))[0]!.reason).toBe('The tonic [[major-triad|major triad]] of C major is C, E and G. These notes are C, E♭ and G, the tonic [[minor-triad|minor triad]] of C minor.');
    expect(options(triad('C', [0, 1, 1]))[0]!.reason).toBe('The tonic [[major-triad|major triad]] of C major is C, E and G. These notes are A, C and E, the tonic [[minor-triad|minor triad]] of A minor.');
    expect(options(triad('C', [0, 1, 2]))[0]!.reason).toBe('The tonic [[major-triad|major triad]] of C major is C, E and G. These notes are G, B and D, built on note 5 of C major, not note 1.');
    expect(options(triad('C', [0, 1, 3]))[0]!.reason).toBe('The tonic [[major-triad|major triad]] of C major is C, E and G. This chord has A instead of G.');
  });
});

describe('key-facts: US text', () => {
  it('shows no UK term outside a link for the new asks', () => {
    for (const ask of ['relative', 'melody-key', 'is-tonic-triad', 'degree-note']) {
      for (let seed = 0; seed < 30; seed++) {
        const out = keyFacts.generate(parse({ ask, keys: grade3, forms: ALL_FORMS }), createRng(seed), 'us');
        expect(collectTexts(out).join(' ')).not.toMatch(/semitone|crotchet|minim|\\btones?\\b/);
      }
    }
  });
});
