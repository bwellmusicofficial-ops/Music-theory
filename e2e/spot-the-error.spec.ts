import type { Page } from '@playwright/test';
import { expect, expectNoProblems, seedSettings, test, waitReady, watchProblems } from './helpers/app';
import { expectNoAxeViolations } from './helpers/axe';
import { THEMES } from './helpers/a11y';

/**
 * Spot the Error (task E4). Real browser: a round is played from the answer the dev routes put on the passage
 * (`data-test-answer`: the index of the stave button to press, or "keysig"), the personal best is kept per deck and
 * shown, a wrong tap does not give the answer away, the keyboard works, targets are at least 44 px, the clock runs
 * out, and axe finds nothing on any screen in either theme. Games do not feed the mastery model (owner ruling 26).
 */
const BEST_KEY = 'mtn:v1:spot-the-error-best';
const exhibit = (page: Page) => page.getByTestId('se-exhibit');
const next = (page: Page) => page.getByTestId('se-next');

async function startRound(page: Page, deck?: string, query = '') {
  await page.goto(`/games/spot-the-error${query}`);
  await waitReady(page);
  if (deck) await page.getByRole('radio', { name: new RegExp(deck) }).check({ force: true });
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(exhibit(page)).toBeVisible();
  await expect(page.locator('.mtn-stave__event-button').first()).toBeAttached();
}

/** Presses the target the dev attribute names ("keysig" or a button index) for `which`: the answer, or a place that is not. */
async function press(page: Page, which: 'answer' | 'wrong') {
  const value = await exhibit(page).getAttribute(which === 'answer' ? 'data-test-answer' : 'data-test-wrong');
  if (value === 'keysig') await page.getByTestId('se-keysig').click();
  else await page.locator('.mtn-stave__event-button').nth(Number(value)).click();
}
async function find(page: Page) {
  await press(page, 'answer');
  await expect(page.getByTestId('se-result')).toBeVisible();
}

test('an untimed round of ten passages answered from the answer reaches the results and keeps the personal best', async ({ page }) => {
  test.setTimeout(150_000);
  await seedSettings(page, { untimed: true });
  const problems = watchProblems(page);
  await startRound(page);
  for (let n = 1; n <= 10; n++) {
    await expect(page.getByTestId('se-progress')).toHaveText(`${n}/10`);
    await find(page);
    await expect(page.getByTestId('se-explain')).not.toBeEmpty();
    await next(page).click();
  }
  const score = Number(((await page.getByTestId('se-final-score').textContent()) ?? '').replace(/\D/g, ''));
  // Ten first-try finds: 15 each (no clock, no speed bonus), times 1 for three, 2 for three, 3 for four.
  expect(score).toBe(15 * (3 * 1 + 3 * 2 + 4 * 3));
  const stored = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), BEST_KEY)) ?? '{}') as Record<string, number>;
  expect(stored['grade-1:untimed']).toBe(score);
  await expect(page.getByTestId('se-slips')).toHaveCount(0);
  const mastery = await page.evaluate(() => ['mtn:v1:mastery', 'mtn:v1:attempts', 'mtn:v1:progress'].map((k) => localStorage.getItem(k)));
  expect(mastery).toEqual([null, null, null]);

  await page.goto('/games');
  await waitReady(page);
  await expect(page.getByRole('link', { name: /Spot the Error/ })).toContainText('Personal best');
  await expect(page.getByRole('link', { name: /Spot the Error/ })).toContainText(score.toLocaleString('en-GB'));
  await page.goto('/');
  await waitReady(page);
  await expect(page.getByText(/Spot the Error: best/)).toContainText(score.toLocaleString('en-GB'));
  expectNoProblems(problems);
});

for (const deck of ['Grade 1', 'Grade 2', 'Grade 3']) {
  test(`${deck}: ten passages can each be found, and the best is kept under the deck`, async ({ page }) => {
    test.setTimeout(150_000);
    await seedSettings(page, { untimed: true });
    await startRound(page, deck);
    for (let n = 1; n <= 10; n++) {
      await find(page);
      await next(page).click();
    }
    await expect(page.getByTestId('se-final-score')).toBeVisible();
    const stored = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), BEST_KEY)) ?? '{}') as Record<string, number>;
    expect(Object.keys(stored)).toEqual([`${deck.toLowerCase().replace(' ', '-')}:untimed`]);
  });
}

test('a wrong tap does not give the answer away; the second wrong tap shows it and explains it', async ({ page }) => {
  await seedSettings(page, { untimed: true });
  await startRound(page);
  await press(page, 'wrong');
  await expect(page.getByTestId('se-wrong')).toContainText('One more try');
  await expect(page.getByTestId('se-announce')).toContainText('Not that one. One more try.');
  await expect(page.getByTestId('se-result')).toHaveCount(0);
  await press(page, 'wrong');
  await expect(page.getByTestId('se-result')).toContainText('The mistake was in');
  await expect(page.getByTestId('se-explain')).not.toBeEmpty();
  await next(page).click();
  await expect(page.getByTestId('se-progress')).toHaveText('2/10');
});

test('Show me gives the passage up, and the round ends with the kinds that slipped', async ({ page }) => {
  await seedSettings(page, { untimed: true });
  await startRound(page);
  for (let n = 1; n <= 10; n++) {
    await page.getByRole('button', { name: 'Show me' }).click();
    await next(page).click();
  }
  await expect(page.getByTestId('se-final-score')).toHaveText('0');
  await expect(page.getByTestId('se-slips')).toBeVisible();
  expect(await page.evaluate((k) => localStorage.getItem(k), BEST_KEY)).toBeNull();
});

test('keyboard: the notes are focusable one by one, arrow keys move, Enter taps, and the answer says what it was', async ({ page }) => {
  await seedSettings(page, { untimed: true });
  await startRound(page);
  const buttons = page.locator('.mtn-stave__event-button');
  const answer = await exhibit(page).getAttribute('data-test-answer');
  // Every button has a spoken description.
  for (const label of await buttons.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))) expect((label ?? '').length).toBeGreaterThan(3);
  await buttons.first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(buttons.nth(1)).toBeFocused();
  if (answer === 'keysig') {
    await page.getByTestId('se-keysig').focus();
  } else {
    await buttons.nth(Number(answer)).focus();
  }
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('se-result')).toBeVisible();
  await expect(page.getByTestId('se-announce')).toContainText('Spotted it.');
  await expect(next(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('se-progress')).toHaveText('2/10');
});

test('the key signature can be tapped, and every button is at least 44 px', async ({ page }) => {
  await seedSettings(page, { untimed: true });
  await startRound(page, 'Grade 2');
  // Find a passage with a key signature to tap (a pitched one); Show me skips the others.
  for (let n = 0; n < 10 && (await page.getByTestId('se-keysig').count()) === 0; n++) {
    await page.getByRole('button', { name: 'Show me' }).click();
    await next(page).click();
  }
  const target = page.getByTestId('se-keysig');
  await expect(target).toBeVisible();
  const box = (await target.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await expect(target).toHaveAttribute('aria-label', /^Key signature: /);
  const sizes = await page.locator('main button:visible').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height, label: e.getAttribute('aria-label') ?? e.textContent }; }));
  for (const s of sizes.filter((x) => !String(x.label).match(/^(Bar|Measure) \d|note|rest|chord/i))) {
    expect(s.w, String(s.label)).toBeGreaterThanOrEqual(44);
    expect(s.h, String(s.label)).toBeGreaterThanOrEqual(44);
  }
  // Tapping it is a find only when it is the mistake; either way it gets an answer.
  await target.click();
  await expect(page.getByTestId('se-wrong').or(page.getByTestId('se-result'))).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('a timed passage runs out on the clock and explains the mistake', async ({ page }) => {
  await seedSettings(page, {});
  await startRound(page, undefined, '?e2eSeconds=2');
  await expect(page.getByTestId('se-time')).toBeVisible();
  await expect(page.getByTestId('se-result')).toContainText('Time is up', { timeout: 15_000 });
  await expect(page.getByTestId('se-explain')).not.toBeEmpty();
  await next(page).click();
  await expect(page.getByTestId('se-time')).toBeVisible();
});

test('a timed find earns a speed bonus', async ({ page }) => {
  await seedSettings(page, {});
  await startRound(page);
  await find(page);
  const points = Number(((await page.getByTestId('se-points').textContent()) ?? '').replace(/\D/g, ''));
  expect(points).toBeGreaterThanOrEqual(24);
  expect(points).toBeLessThanOrEqual(25);
});

test('reduced motion: no animation runs on the screens', async ({ page }) => {
  await seedSettings(page, { untimed: true, reducedMotion: true });
  await startRound(page);
  await find(page);
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)).toBe(0);
});

for (const theme of THEMES) {
  test(`axe, ${theme}: start, passage, wrong tap, found, results`, async ({ page }) => {
    test.setTimeout(150_000);
    await seedSettings(page, { theme, untimed: true });
    await page.goto('/games/spot-the-error');
    await waitReady(page);
    await expectNoAxeViolations(page, `Spot the Error start (${theme})`);
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await expect(exhibit(page)).toBeVisible();
    await expect(page.locator('.mtn-stave__event-button').first()).toBeAttached();
    await page.waitForTimeout(500);
    await expectNoAxeViolations(page, `Spot the Error passage (${theme})`);
    await press(page, 'wrong');
    await expect(page.getByTestId('se-wrong')).toBeVisible();
    await expectNoAxeViolations(page, `Spot the Error wrong tap (${theme})`);
    await press(page, 'answer');
    await expect(page.getByTestId('se-result')).toBeVisible();
    await expectNoAxeViolations(page, `Spot the Error found (${theme})`);
    for (let i = 0; i < 10 && !(await page.getByTestId('se-final-score').isVisible()); i++) {
      if (await next(page).isVisible()) await next(page).click();
      else await page.getByRole('button', { name: 'Show me' }).click();
    }
    await expect(page.getByTestId('se-final-score')).toBeVisible();
    await expectNoAxeViolations(page, `Spot the Error results (${theme})`);
  });
}
