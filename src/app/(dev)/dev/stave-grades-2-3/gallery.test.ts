// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from 'vitest';
import { validateExpression } from '@/engine/expression/validate';
import { rhythm } from '@/engine/rhythm';
import { engines } from '@/components/stave/fixtures';
import { draw } from '@/components/stave/render/draw';
import { installStaveStubs } from '@/components/stave/test-utils';
import { loadVexFlow } from '@/components/stave/vexflow-loader';
import { GALLERY } from './gallery';
import { PLACE_NOTES_EXAMPLES } from './place-notes-fixtures';

beforeAll(() => installStaveStubs());

describe('Grades 2-3 stave harness passages', () => {
  it('has unique ids; every passage has whole bars and passes validateExpression', () => {
    expect(new Set(GALLERY.map((g) => g.id)).size).toBe(GALLERY.length);
    for (const g of GALLERY) {
      expect(validateExpression(g.passage), g.id).toEqual([]);
      g.passage.bars.forEach((b, i) => expect(rhythm.checkBarLength(b, g.passage.time).status, `${g.id} bar ${i + 1}`).toBe('complete'));
    }
  });

  it('draws every expected mark, by class', async () => {
    const vf = await loadVexFlow();
    for (const g of GALLERY) {
      const host = document.createElement('div');
      document.body.appendChild(host);
      draw({
        vf, host, engines, passage: g.passage, uid: `g${g.id}`, scale: 1.25, availablePx: g.narrow ? 330 : 700, edit: false,
        editableBars: g.passage.bars.map(() => false), range: { min: -6, max: 14 },
        show: { clef: true, keySignature: true, timeSignature: true, finalBarline: true },
      });
      for (const [cls, n] of Object.entries(g.expect ?? {})) expect(host.querySelectorAll(`.${cls}`).length, `${g.id}: .${cls}`).toBe(n);
    }
  });

  it('place-notes examples: ids are unique and every blank points at a note', () => {
    expect(new Set(PLACE_NOTES_EXAMPLES.map((e) => e.id)).size).toBe(PLACE_NOTES_EXAMPLES.length);
    for (const ex of PLACE_NOTES_EXAMPLES) {
      for (const b of ex.blanks) {
        const ev = ex.passage.bars[b.bar].events[b.event];
        expect(ev.kind, ex.id).toBe('note');
        if (b.head !== undefined && ev.kind === 'note') expect(b.head).toBeLessThan(ev.pitches.length);
      }
    }
  });
});
