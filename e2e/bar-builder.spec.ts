import type { Page } from '@playwright/test';
import { expect, expectNoProblems, seedSettings, test, waitReady, watchProblems } from './helpers/app';
import { expectNoAxeViolations } from './helpers/axe';
import { THEMES } from './helpers/a11y';

/**
 * Bar Builder (task E3). Real browser: a round is played from the solution the dev routes put on the tile
 * group (`data-test-solution`), the personal best is kept and shown, a wrong bar says how far out it is, the
 * keys work, tiles are at least 44 px, and axe finds nothing on any screen in either theme. Games do not feed
 * the mastery model (owner ruling 26): the mastery and attempt stores must be untouched by a round.
 */
const BEST_KEY = 'mtn:v1:bar-builder-best';
const tiles = (page: Page) => page.getByTestId('bb-tiles');
const check = (page: Page) => page.getByRole('button', { name: /^Check (bar|measure)$/ });

async function solutionOf(page: Page): Promise<string[]> {
  return JSON.parse((await tiles(page).getAttribute('data-test-solution')) ?? '[]') as string[];
}
async function tap(page: Page, id: string) {
  await page.locator(`[data-tile="${id}"]`).click();
}
async function startRound(page: Page, family?: string, query = '') {
  await page.goto(`/games/bar-builder${query}`);
  await waitReady(page);
  if (family) await page.getByRole('radio', { name: new RegExp(family) }).check({ force: true });
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(tiles(page)).toBeVisible();
}
/** Solves the bar on screen from its stored solution and checks it. */
async function solveBar(page: Page) {
  for (const id of await solutionOf(page)) await tap(page, id);
  await check(page).click();
  await expect(page.getByTestId('bb-solved')).toBeVisible();
}

test('an untimed round of eight bars, each solved from the solution, reaches the results and keeps the personal best', async ({ page }) => {
  test.setTimeout(120_000);
  await seedSettings(page, { untimed: true });
  const problems = watchProblems(page);
  await startRound(page);
  for (let bar = 1; bar <= 8; bar++) {
    await expect(page.getByTestId('bb-progress')).toHaveText(`${bar}/8`);
    await solveBar(page);
    await expect(page.getByTestId('bb-tidy')).toBeVisible();
    await page.getByRole('button', { name: bar === 8 ? 'See results' : 'Next bar' }).click();
  }
  const score = Number(((await page.getByTestId('bb-final-score').textContent()) ?? '').replace(/\D/g, ''));
  // Eight tidy first-time bars: 120 each, times 1 for three, 2 for three, 3 for two.
  expect(score).toBe(120 * (3 * 1 + 3 * 2 + 2 * 3));
  const stored = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), BEST_KEY)) ?? '{}') as Record<string, number>;
  expect(stored['crotchet:untimed']).toBe(score);
  await expect(page.getByTestId('bb-slips')).toHaveCount(0);

  // Not recorded as skill evidence.
  const mastery = await page.evaluate(() => ['mtn:v1:mastery', 'mtn:v1:attempts', 'mtn:v1:progress'].map((k) => localStorage.getItem(k)));
  expect(mastery).toEqual([null, null, null]);

  await page.goto('/games');
  await waitReady(page);
  await expect(page.getByRole('link', { name: /Bar Builder/ })).toContainText(`Personal best`);
  await expect(page.getByRole('link', { name: /Bar Builder/ })).toContainText(score.toLocaleString('en-GB'));
  await page.goto('/');
  await waitReady(page);
  await expect(page.getByText(/Bar Builder: best/)).toContainText(score.toLocaleString('en-GB'));
  expectNoProblems(problems);
});

test('every family plays: a bar is solved in each', async ({ page }) => {
  test.setTimeout(120_000);
  await seedSettings(page, { untimed: true });
  for (const family of ['Crotchet beats', 'Minim and quaver beats', 'Triplets', 'Compound time']) {
    await startRound(page, family);
    await solveBar(page);
    await expect(page.getByTestId('bb-points')).toHaveText('+120');
  }
});

test('a wrong bar says how many beats over or short, in the right wording, and can be mended', async ({ page }) => {
  await seedSettings(page, { untimed: true });
  await startRound(page);
  const sol = await solutionOf(page);
  // Too much: the whole solution and then its first tile again.
  for (const id of [...sol, sol[0]!]) await tap(page, id);
  await check(page).click();
  const feedback = page.getByTestId('bb-feedback');
  await expect(feedback).toHaveText(/^The bar is (½|¼|¾|\d+½?|\d+ ?¼|\d+¾)? ?(beats?|minim beats?|quavers?) over\.$/);
  await expect(page.getByTestId('bb-wrong')).toContainText('Take away');
  await expect(page.getByTestId('bb-announce')).toContainText('Not quite. The bar is');
  // Mend it: undo the extra tile and check again. No first-try bonus, so (60 + 40).
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByTestId('bb-wrong')).toHaveCount(0);
  await check(page).click();
  await expect(page.getByTestId('bb-points')).toHaveText('+100');
});

test('compound time counts in quavers', async ({ page }) => {
  await seedSettings(page, { untimed: true });
  await startRound(page, 'Compound time');
  const sol = await solutionOf(page);
  for (const id of [...sol, 'note-quaver']) await tap(page, id);
  await check(page).click();
  await expect(page.getByTestId('bb-feedback')).toHaveText('The bar is 1 quaver over.');
});

test('keyboard: number keys add tiles, Backspace undoes, Enter checks and moves on, tiles take focus and Enter', async ({ page }) => {
  await seedSettings(page, { untimed: true });
  await startRound(page);
  const contents = page.getByTestId('bb-contents').locator('li');
  const before = await contents.count();
  await page.keyboard.press('1');
  await expect(contents).toHaveCount(before + 1);
  await page.keyboard.press('Backspace');
  await expect(contents).toHaveCount(before);
  // Play the bar by number keys from the solution.
  const sol = await solutionOf(page);
  const order = await tiles(page).locator('[data-tile]').evaluateAll((els) => els.map((e) => e.getAttribute('data-tile')));
  for (const id of sol) await page.keyboard.press(String(order.indexOf(id) + 1));
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('bb-solved')).toBeVisible();
  // The Next button has focus; Enter presses it.
  await expect(page.getByRole('button', { name: 'Next bar' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('bb-progress')).toHaveText('2/8');
  // A tile takes keyboard focus and Enter adds it.
  await page.locator('[data-tile]').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('bb-announce')).toContainText('The bar reads:');
});

test('tiles and buttons are at least 44 px and nothing overflows sideways', async ({ page }) => {
  await seedSettings(page, { untimed: true });
  await startRound(page, 'Compound time');
  for (const box of await page.locator('[data-tile], button:visible').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height, label: e.getAttribute('aria-label') ?? e.textContent }; }))) {
    expect(box.w, String(box.label)).toBeGreaterThanOrEqual(44);
    expect(box.h, String(box.label)).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('a timed round ends on the clock and the results say what slipped', async ({ page }) => {
  await seedSettings(page, {});
  await startRound(page, undefined, '?e2eSeconds=5');
  await expect(page.getByTestId('bb-time')).toBeVisible();
  const sol = await solutionOf(page);
  await tap(page, sol[0]!);
  await tap(page, sol[0]!);
  await tap(page, sol[0]!);
  await tap(page, sol[0]!);
  await check(page).click();
  await expect(page.getByTestId('bb-final-score')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('bb-slips')).toBeVisible();
});

test('reduced motion: no animation runs on the screens', async ({ page }) => {
  await seedSettings(page, { untimed: true, reducedMotion: true });
  await startRound(page);
  await solveBar(page);
  // Transitions are cut to almost nothing, so they may be mid-flight for a frame: poll until none is running.
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)).toBe(0);
});

for (const theme of THEMES) {
  test(`axe, ${theme}: start, play, wrong bar, solved bar, results`, async ({ page }) => {
    test.setTimeout(120_000);
    await seedSettings(page, { theme, untimed: true });
    await page.goto('/games/bar-builder?e2eSeconds=6');
    await waitReady(page);
    await expectNoAxeViolations(page, `Bar Builder start (${theme})`);
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await expect(tiles(page)).toBeVisible();
    await page.waitForTimeout(500);
    await expectNoAxeViolations(page, `Bar Builder play (${theme})`);
    const sol = await solutionOf(page);
    for (const id of [...sol, sol[0]!]) await tap(page, id);
    await check(page).click();
    await expect(page.getByTestId('bb-wrong')).toBeVisible();
    await expectNoAxeViolations(page, `Bar Builder wrong bar (${theme})`);
    await page.getByRole('button', { name: 'Undo' }).click();
    await check(page).click();
    await expect(page.getByTestId('bb-solved')).toBeVisible();
    await expectNoAxeViolations(page, `Bar Builder solved bar (${theme})`);
    // Reach the results by skipping the remaining bars.
    for (let i = 0; i < 8 && !(await page.getByTestId('bb-final-score').isVisible()); i++) {
      const next = page.getByRole('button', { name: /^(Next bar|See results)$/ });
      if (await next.isVisible()) await next.click();
      else await page.getByRole('button', { name: 'Skip bar' }).click();
    }
    await expect(page.getByTestId('bb-final-score')).toBeVisible();
    await expectNoAxeViolations(page, `Bar Builder results (${theme})`);
  });
}
