import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createRng } from '@/engine/rng';
import { GENERATOR_SKILLS } from './coverage';
import { generators } from './index';
import { checkQuestion } from './shared/test-kit';

interface DocRow {
  id: string;
  type: string;
  skills: string[];
  example: { id: string; params: unknown };
  /** The last cell starts "(planned": the generator or param does not exist yet, so the row is not generated. */
  planned: boolean;
  doc: string;
}

/**
 * Rows of an author's quick reference. The Grade 1 table has four cells (generator, question type,
 * skills, example); the Grade 2-3 table has a fifth, "The learner sees", which is ignored here.
 * A row with no generator id in its first cell continues the row above.
 */
function readRows(doc: string): DocRow[] {
  const text = readFileSync(join(process.cwd(), doc), 'utf8');
  const section = text.split("## Author's quick reference")[1]!.split('## 0. Conventions')[0]!;
  const rows: DocRow[] = [];
  let current: { id: string; type: string; skills: string[] } | null = null;
  for (const line of section.split('\n')) {
    if (!line.startsWith('| ') || line.startsWith('| Generator') || line.startsWith('| ---')) continue;
    const cells = line.split(/ \| /).map((c) => c.replace(/^\| /, '').replace(/ \|$/, '').trim());
    const [id, type, skills, example, seen = ''] = cells as [string, string, string, string, string?];
    if (id) current = { id: id.replace(/`/g, ''), type: type.replace(/`/g, ''), skills: [...skills.matchAll(/`([^`]+)`/g)].map((m) => m[1]!) };
    const json = /^`(.*)`$/.exec(example)?.[1];
    if (!current || !json) throw new Error(`Bad quick reference row in ${doc}: ${line}`);
    rows.push({ ...current, example: JSON.parse(json), planned: seen.startsWith('(planned'), doc });
  }
  return rows;
}

const GRADE_1_DOC = 'docs/generators-grade-1.md';
const GRADES_2_3_DOC = 'docs/generators-grades-2-3.md';
const allRows = [...readRows(GRADE_1_DOC), ...readRows(GRADES_2_3_DOC)];
/** Rows that are generated and checked. Planned rows are skipped until their builder removes the marker. */
const rows = allRows.filter((r) => !r.planned);

/** Written before P1-04 under the older conventions (no prompt, an unlinked "stave"): parsed and generated, not held to the new text rules. */
const EXISTING = new Set(['name-note-on-stave', 'tap-note-values']);

/**
 * Generators with no built Grade 2-3 row yet: every row of theirs in docs/generators-grades-2-3.md
 * is still marked planned. Remove an id once one of its rows is not planned.
 */
const GRADES_2_3_ONLY = new Set(['needs-accidental', 'major-or-minor-by-ear', 'choose-clef', 'rewrite-values']);

describe('author quick references (Grade 1 and Grades 2-3)', () => {
  it('has a built example for every registered generator', () => {
    const expected = Object.keys(generators).filter((id) => !GRADES_2_3_ONLY.has(id));
    expect([...new Set(rows.map((r) => r.id))].sort()).toEqual(expected.sort());
  });

  it('lists the coverage map skills: each row is a subset, and the rows together give the whole list', () => {
    const ids = new Set(allRows.map((r) => r.id));
    for (const id of ids) {
      const coverage = [...(GENERATOR_SKILLS[id] ?? [])].sort();
      const union = [...new Set(allRows.filter((r) => r.id === id).flatMap((r) => r.skills))].sort();
      expect(union, id).toEqual(coverage);
      for (const r of allRows.filter((x) => x.id === id)) {
        expect(r.skills.every((s) => coverage.includes(s)), `${r.doc}: ${id}`).toBe(true);
      }
    }
  });

  it("covers every `ask` of the generators that have one", () => {
    const asks: Record<string, string[]> = {
      'count-beats': ['dotted', 'tie', 'exchange', 'fits', 'meaning'],
      'keyboard-find': ['find-every', 'black-keys', 'next-note', 'previous-note', 'step'],
      'play-scale-or-triad': ['scale', 'degree', 'triad'],
      'key-facts': ['name-key', 'accidentals', 'from-triad', 'degree-note', 'note-degree'],
      'contrast-by-ear': ['higher', 'lower', 'direction', 'step-or-jump', 'bigger-jump', 'longer', 'shorter'],
    };
    for (const [id, list] of Object.entries(asks)) {
      const used = rows.filter((r) => r.id === id).map((r) => (r.example.params as { ask?: string }).ask ?? (id === 'count-beats' ? 'dotted' : ''));
      expect(used.sort(), id).toEqual(expect.arrayContaining([...list].sort()));
    }
  });

  rows.forEach((row, index) => {
    it(`example ${index + 1} from ${row.doc} (${row.example.id} ${JSON.stringify(row.example.params).slice(0, 60)}) parses and generates valid questions`, () => {
      const generator = generators[row.example.id];
      expect(generator, row.example.id).toBeDefined();
      const parsed = generator!.paramsSchema.safeParse(row.example.params);
      if (!parsed.success) throw new Error(parsed.error.message);
      for (let seed = 0; seed < 25; seed += 1) {
        for (const terminology of ['uk', 'us'] as const) {
          const out = generator!.generate(parsed.data, createRng(seed), terminology);
          expect(out.type, row.id).toBe(row.type);
          if (!EXISTING.has(row.id)) checkQuestion(out, terminology, `${row.id}#${seed}/${terminology}`);
        }
      }
    });
  });
});
