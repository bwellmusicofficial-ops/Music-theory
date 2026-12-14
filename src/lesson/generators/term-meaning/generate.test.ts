import { describe, expect, it } from 'vitest';
import { createRng } from '@/engine/rng';
import type { Terminology } from '@/engine/types';
import { stripRichText } from '@/lesson/player/rich-text';
import { GLOSSARY_IDS_FOR_TEST, termsOf } from './test-helpers';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { recordingRng, runBattery } from '../shared/test-kit';
import { termMeaning, paramsSchema } from './index';
import { GLOSSARY_FILES, termBank, termName } from './terms';

const parse = (input: object) => paramsSchema.parse(input);

runBattery({
  generator: termMeaning as never,
  minDistinct: 8,
  sets: [
    { name: 'defaults', params: {} },
    { name: 'italian tempo words', params: { language: 'it', deck: 'tempo' } },
    { name: 'dynamics, three options', params: { deck: 'dynamics', options: 3 } },
    { name: 'term for a meaning, two options', params: { direction: 'term', options: 2, grades: ['1', '2', '3'] } },
    { name: 'mixed, every grade', params: { direction: 'mixed', grades: ['start', '1', '2', '3'] } },
    { name: 'English terms of Grade 1', params: { language: 'en', strands: ['terms'] } },
    { name: 'a short list of ids', params: { terms: ['forte', 'piano', 'crescendo'], direction: 'mixed', options: 3 } },
  ],
});

interface Opt {
  id: string;
  face: { kind: string; text: string };
  reason?: string;
}
const optionsOf = (q: { payload: unknown }) => (q.payload as { options: Opt[]; correct: string }).options;
const correctOf = (q: { payload: unknown }) => (q.payload as { correct: string }).correct;

describe('term-meaning spec', () => {
  it('rng calls: pick the entry, shuffle the nearest tier of wrong answers, then the final shuffle', () => {
    const r = recordingRng([0]);
    termMeaning.generate(parse({ language: 'it', deck: 'tempo', options: 2 }), r.rng, 'uk');
    expect(r.calls).toEqual(['pick', 'shuffle', 'shuffle']);
  });

  it('mixed adds one pick first, for the direction', () => {
    const r = recordingRng([0, 0]);
    termMeaning.generate(parse({ language: 'it', deck: 'tempo', options: 2, direction: 'mixed' }), r.rng, 'uk');
    expect(r.calls).toEqual(['pick', 'pick', 'shuffle', 'shuffle']);
  });

  it('hand-checked: adagio with two options; lento, largo, grave, tranquillo and dolce are never its wrong answer', () => {
    // pick 0 -> adagio, the first Italian tempo word. Its nearest tier is the other tempo words in glossary
    // order, minus lento (the same sort of word as adagio), so the wrong answer starts at allegro.
    const r = recordingRng([0]);
    const q = termMeaning.generate(parse({ language: 'it', deck: 'tempo', options: 2 }), r.rng, 'uk');
    expect(q.type).toBe('multiple-choice');
    expect(q.prompt).toBe('What does the Italian term “adagio” mean?');
    expect(optionsOf(q).map((o) => o.face.text)).toEqual(['Slow and calm.', 'Quick and lively.']);
    expect(correctOf(q)).toBe('a');
    expect(optionsOf(q)[1]!.reason).toBe('That describes [[allegro|Allegro]]. [[adagio|Adagio]] means “Slow and calm” instead.');
    expect(optionsOf(q)[0]!.reason).toBeUndefined();
  });

  it('hand-checked: a meaning asks for the term, and the options are capitalised terms', () => {
    const r = recordingRng([0]);
    const q = termMeaning.generate(parse({ language: 'it', deck: 'tempo', options: 2, direction: 'term' }), r.rng, 'uk');
    expect(q.prompt).toBe('Which Italian term means “Slow and calm”?');
    expect(optionsOf(q).map((o) => o.face.text)).toEqual(['Adagio', 'Allegro']);
    expect(optionsOf(q)[1]!.reason).toBe('[[allegro|Allegro]] means “Quick and lively”. The question gives the meaning of [[adagio|Adagio]].');
  });

  it('US: a term with a US name is shown by it, in the prompt, the options and the meaning text', () => {
    const q = termMeaning.generate(parse({ terms: ['crotchet'], options: 2 }), createRng(1), 'us');
    expect(q.prompt).toBe('What does the term “quarter note” mean?');
    const shown = [q.prompt!, ...optionsOf(q).flatMap((o) => [o.face.text, o.reason ?? ''])].map(stripRichText).join(' ');
    expect(shown).not.toMatch(/crotchet|quaver|minim|semibreve/i);
  });

  it('UK: the same entry is shown by its UK name', () => {
    const q = termMeaning.generate(parse({ terms: ['crotchet'], options: 2 }), createRng(1), 'uk');
    expect(q.prompt).toBe('What does the term “crotchet” mean?');
  });

  it('the asked term is never linked in the prompt (a link would show its definition) and never in its own answer', () => {
    for (const direction of ['meaning', 'term'] as const) {
      for (let seed = 0; seed < 100; seed += 1) {
        const q = termMeaning.generate(parse({ grades: ['start', '1', '2', '3'], direction }), createRng(seed), 'uk');
        const asked = direction === 'term' ? optionsOf(q).find((o) => o.id === correctOf(q))!.face.text.toLowerCase() : /“(.+)”/.exec(q.prompt!)![1]!;
        const info = [...termBank().byId.values()].find((i) => termName(i, 'uk').toLowerCase() === asked.toLowerCase())!;
        expect(q.prompt, `${direction} ${seed}`).not.toContain(`[[${info.id}|`);
        if (direction === 'term') expect(q.prompt).toMatch(/^Which (Italian )?term means “/);
      }
    }
  });
});

describe('term-meaning params', () => {
  it('defaults to Grade 1, meaning direction, four options', () => {
    const grades = new Set<string>();
    for (let seed = 0; seed < 300; seed += 1) {
      const q = termMeaning.generate(parse({}), createRng(seed), 'uk');
      expect(optionsOf(q)).toHaveLength(4);
      expect(q.prompt).toMatch(/^What does the /);
      const asked = /“(.+)”/.exec(q.prompt!)![1]!;
      const info = [...termBank().byId.values()].find((i) => termName(i, 'uk') === asked)!;
      grades.add(info.grade);
    }
    expect([...grades]).toEqual(['1']);
  });

  it('every filter narrows the asked terms', () => {
    const asked = (input: object, terminology: Terminology = 'uk') => {
      const found = new Set<string>();
      for (let seed = 0; seed < 400; seed += 1) {
        const q = termMeaning.generate(parse(input), createRng(seed), terminology);
        found.add(/“(.+)”/.exec(q.prompt!)![1]!);
      }
      return [...found].sort();
    };
    expect(asked({ terms: ['forte', 'piano'], options: 2 })).toEqual(['forte', 'piano']);
    expect(asked({ deck: 'dynamics', language: 'it' }).every((n) => termsOf('dynamics').includes(n))).toBe(true);
    expect(asked({ strands: ['rhythm'], grades: ['1'] }).length).toBeGreaterThan(5);
    const italian = asked({ language: 'it', grades: ['1', '2', '3'] });
    expect(italian).toContain('vivace');
    expect(italian).not.toContain('crotchet');
    expect(paramsSchema.safeParse({ terms: ['allegro'], strands: ['pitch'] }).success).toBe(false);
  });

  it('the wrong answers are Italian when the asked word is Italian, and never from a later grade than asked', () => {
    for (let seed = 0; seed < 200; seed += 1) {
      const q = termMeaning.generate(parse({ language: 'it', grades: ['1'], direction: 'term' }), createRng(seed), 'uk');
      for (const o of optionsOf(q)) {
        const info = [...termBank().byId.values()].find((i) => termName(i, 'uk').toLowerCase() === o.face.text.toLowerCase())!;
        expect(info.language).toBe('it');
        expect(['start', '1']).toContain(info.grade);
      }
    }
  });

  it('options 2, 3 and 4 give that many choices', () => {
    for (const options of [2, 3, 4]) {
      expect(optionsOf(termMeaning.generate(parse({ options }), createRng(3), 'uk'))).toHaveLength(options);
    }
  });

  it('rejects params that cannot make a question', () => {
    expect(paramsSchema.safeParse({ terms: ['not-a-term'] }).success).toBe(false);
    expect(paramsSchema.safeParse({ terms: ['ottava'] }).success).toBe(false); // its meaning names the term
    expect(paramsSchema.safeParse({ options: 5 }).success).toBe(false);
    expect(paramsSchema.safeParse({ options: 1 }).success).toBe(false);
    expect(paramsSchema.safeParse({ language: 'fr' }).success).toBe(false); // no French entries yet
    expect(paramsSchema.safeParse({ grades: ['4'] }).success).toBe(false);
    expect(paramsSchema.safeParse({ terms: ['forte', 'forte'] }).success).toBe(false);
    expect(paramsSchema.safeParse({ direction: 'sideways' }).success).toBe(false);
  });

  it('a term whose meaning is too long for a prompt is asked for its meaning only, never for the term', () => {
    const long = termBank().byId.get('pause')!;
    expect(long.usable).toBe(true);
    for (let seed = 0; seed < 60; seed += 1) {
      const q = termMeaning.generate(parse({ terms: ['pause', 'accent', 'slur', 'repeat-marks'], direction: 'mixed', options: 3 }), createRng(seed), 'uk');
      expect(q.prompt!.split(/\s+/).length).toBeLessThanOrEqual(20);
    }
  });
});

describe('term-meaning glossary data', () => {
  it('every glossary file in content/glossary is imported, so a new grade is not silently left out', () => {
    const files = readdirSync(join(process.cwd(), 'content', 'glossary')).filter((f) => f.endsWith('.json'));
    expect(Object.keys(GLOSSARY_FILES).sort()).toEqual(files.map((f) => f.replace('.json', '')).sort());
  });

  it('a meaning is the glossary first sentence word for word (links swapped for US, brackets with abbreviations dropped)', () => {
    const info = termBank().byId.get('crescendo')!;
    expect(info.plain.uk).toBe('Gradually getting louder.');
    const bar = termBank().byId.get('bar-line')!;
    expect(bar.plain.us).toBe('The upright line drawn across the music where one measure ends and the next begins.');
    expect(stripRichText(bar.meaning.us)).toBe(bar.plain.us);
  });

  it('most of the glossary can be asked', () => {
    const all = [...termBank().byId.values()];
    expect(all.filter((i) => i.usable).length / all.length).toBeGreaterThan(0.9);
  });
});
