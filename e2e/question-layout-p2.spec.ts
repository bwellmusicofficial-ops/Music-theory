import { expect, seedSettings, test, waitReady } from './helpers/app';
import { byEarCorrectly } from './helpers/play';

/**
 * Ordering items show their whole word (no clipping) beside 44px Up/Down buttons, and the "Correct answer" /
 * "Your answer" chip of a by-ear question with notation options never covers the notation. Real browser, 320 and 390 px.
 */
for (const width of [320, 390]) {
  test(`ordering: long words are shown in full, buttons stay 44px (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/dev/question?lesson=g3-terms-01-speed-and-stature&q=p2-speed-ladder&seed=1');
    await waitReady(page);
    const list = page.getByRole('list', { name: 'Items to put in order' });
    await expect(list).toBeVisible();
    const report = await list.evaluate((ol) => {
      const out: Record<string, unknown>[] = [];
      for (const li of ol.querySelectorAll('li')) {
        const text = li.querySelector('span.flex-1') as HTMLElement;
        const range = document.createRange();
        range.selectNodeContents(text);
        const t = range.getBoundingClientRect();
        const row = li.getBoundingClientRect();
        const btns = [...li.querySelectorAll('button')].map((b) => b.getBoundingClientRect());
        out.push({
          word: text.textContent,
          clipped: text.scrollWidth > text.clientWidth,
          textInRow: t.right <= row.right && t.left >= row.left,
          overlapsButton: btns.some((b) => t.left < b.right && t.right > b.left && t.top < b.bottom && t.bottom > b.top),
          minButton: Math.min(...btns.flatMap((b) => [b.width, b.height])),
        });
      }
      return out;
    });
    expect(report.length).toBeGreaterThanOrEqual(5);
    for (const r of report) {
      expect(r.clipped, `${r.word} clipped`).toBe(false);
      expect(r.textInRow, `${r.word} inside row`).toBe(true);
      expect(r.overlapsButton, `${r.word} under a button`).toBe(false);
      expect(r.minButton as number).toBeGreaterThanOrEqual(44);
    }
  });
}

for (const width of [320, 390]) {
  test(`by-ear with notation options: result chips never cover the stave (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await seedSettings(page, { theme: 'light' });
    await page.goto('/dev/question?lesson=g3-rhythm-03-compound-rhythms&q=p1-which-bar-did-you-hear&seed=1');
    await waitReady(page);
    const root = page.getByTestId('question-harness');
    const { payload } = JSON.parse((await root.getAttribute('data-question-json'))!);
    const correct = payload.options.findIndex((o: { id: string }) => o.id === payload.correct);
    await byEarCorrectly(root, correct === 0 ? 1 : 0); // a wrong option first, so both chips show
    const check = page.getByRole('button', { name: 'Check', exact: true });
    if (await check.isVisible().catch(() => false)) await check.click();
    const list = page.locator('ul[aria-label="Answer options"]');
    await expect(list.locator('[data-tone="right"]')).toBeVisible();
    await expect(list.locator('.mtn-stave .vf-stave')).not.toHaveCount(0, { timeout: 20_000 });
    const rows = await list.evaluate((ul) => {
      const box = (e: Element) => e.getBoundingClientRect();
      return [...ul.querySelectorAll('[data-tone]')].map((chip) => {
        const li = chip.closest('li')!;
        const c = box(chip);
        const parts = [...li.querySelectorAll('.mtn-stave__notation svg :is(path, line, rect, ellipse, circle, polygon, polyline)')]
          .map(box)
          .filter((x) => x.width > 0 && x.height > 0);
        const stave = box(li.querySelector('.mtn-stave__canvas')!);
        const hit = (x: DOMRect) => c.left < x.right && c.right > x.left && c.top < x.bottom && c.bottom > x.top;
        return { text: chip.textContent, parts: parts.length, onNotation: parts.some(hit), onStave: hit(stave), inside: c.bottom <= box(li).bottom && c.right <= box(li).right };
      });
    });
    expect(rows.map((r) => r.text).sort()).toEqual(['Correct answer', 'Your answer']);
    for (const r of rows) {
      expect(r.parts).toBeGreaterThanOrEqual(3);
      expect(r.onNotation, `${r.text} covers notation`).toBe(false);
      expect(r.onStave, `${r.text} overlaps stave area`).toBe(false);
      expect(r.inside).toBe(true);
    }
  });
}
