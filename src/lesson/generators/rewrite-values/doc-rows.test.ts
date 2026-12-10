/**
 * The rows of docs/generators-grades-2-3.md for the C1b generators (count-beats, fix-beaming, choose-note-value,
 * match-note-values, order-note-values and rewrite-values): every example must be accepted and generate valid
 * questions. Task C5 extends the shared doc-examples test to this document; until then this keeps these rows honest.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createRng } from '@/engine/rng';
import { generators } from '../index';
import { checkQuestion } from '../shared/test-kit';

const IDS = new Set(['count-beats', 'fix-beaming', 'choose-note-value', 'match-note-values', 'order-note-values', 'rewrite-values']);

function rows(): { id: string; params: unknown; planned: boolean }[] {
  const doc = readFileSync(join(process.cwd(), 'docs/generators-grades-2-3.md'), 'utf8');
  const section = doc.split("## Author's quick reference")[1]!.split('## 0. Conventions')[0]!;
  const out: { id: string; params: unknown; planned: boolean }[] = [];
  let current = '';
  for (const line of section.split('\n')) {
    if (!line.startsWith('| ') || line.startsWith('| Generator') || line.startsWith('| ---')) continue;
    const cells = line.split(/ \| /).map((c) => c.replace(/^\| /, '').replace(/ \|$/, '').trim());
    if (cells[0]) current = cells[0].replace(/`/g, '');
    const json = /^`(.*)`$/.exec(cells[3] ?? '')?.[1];
    if (IDS.has(current) && json) out.push({ id: current, params: (JSON.parse(json) as { params: unknown }).params, planned: (cells[4] ?? '').includes('(planned, C1b)') });
  }
  return out;
}

describe('docs/generators-grades-2-3.md: the C1b quick-reference rows', () => {
  const found = rows();
  it('finds the rows of all six generators', () => {
    expect(new Set(found.map((r) => r.id))).toEqual(IDS);
  });
  found.forEach((row, index) => {
    it(`${index + 1}. ${row.id} ${JSON.stringify(row.params).slice(0, 70)} parses and generates valid questions`, () => {
      const generator = generators[row.id]!;
      const parsed = generator.paramsSchema.safeParse(row.params);
      if (!parsed.success) throw new Error(parsed.error.message);
      for (let seed = 0; seed < 40; seed += 1) {
        for (const t of ['uk', 'us'] as const) checkQuestion(generator.generate(parsed.data, createRng(seed), t), t, `${row.id} seed ${seed} ${t}`);
      }
    });
  });
});
