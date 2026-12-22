import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, expectNoProblems, seedSettings, test, waitReady, watchProblems } from './helpers/app';
import { THEMES, type Theme } from './helpers/a11y';
import { expectNoAxeViolations } from './helpers/axe';

/**
 * Task M11: the "mastered" lesson upgrade on the course map and unit page, and the unit page's skill list, with axe.
 * /dev/home?scenario=mastered leaves two lessons saved as complete with every skill mastered. Set UNIT_SHOTS=<folder>
 * to save screenshots.
 */

const SHOTS = process.env.UNIT_SHOTS;
async function shot(page: Page, name: string, fullPage = true): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: join(SHOTS, `${test.info().project.name}-${name}.png`), fullPage });
}

async function seeded(page: Page, scenario: string, theme: Theme): Promise<void> {
  await seedSettings(page, { theme });
  await page.goto(`/dev/home?scenario=${scenario}`);
  await expect(page.getByTestId('home-seeded')).toHaveText(`seeded ${scenario}`);
}

const storedStates = (page: Page) =>
  page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('mtn:v1:progress') ?? '{}') as Record<string, { state: string }>).map((p) => p.state));

for (const theme of THEMES) {
  test.describe(`mastered lessons and unit skills, ${theme}`, () => {
    test('the course map upgrades and shows mastered lessons, and the unit page lists its skills', async ({ page }) => {
      const problems = watchProblems(page);
      await seeded(page, 'mastered', theme);
      expect(await storedStates(page)).not.toContain('mastered');

      await page.goto('/learn');
      await waitReady(page);
      const node = page.getByRole('link', { name: /, mastered, / }).first();
      await expect(node).toBeVisible();
      await expect(node).toContainText('Mastered');
      await expect(node.locator('[data-state="mastered"] svg')).toBeVisible();
      expect((await storedStates(page)).filter((s) => s === 'mastered').length).toBeGreaterThanOrEqual(2);
      await node.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await shot(page, `learn-mastered-${theme}`, false);
      await expectNoAxeViolations(page, `learn with mastered lessons (${theme})`);

      // The unit page of the first mastered lesson, from the map's unit header.
      await page.locator('section[aria-labelledby^="unit-"]').filter({ has: page.locator('[data-state="mastered"]') }).first().getByRole('link', { name: /Open unit page/ }).click();
      const list = page.getByTestId('unit-skills');
      await expect(list).toBeVisible();
      await expect(list.locator('[data-status="mastered"]').first()).toContainText('Mastered');
      await expect(page.locator('#main-content [data-state="mastered"]').first()).toBeVisible();
      await expect(page.getByRole('link', { name: 'See all your progress' })).toHaveAttribute('href', '/progress');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await shot(page, `unit-mastered-${theme}`);
      await expectNoAxeViolations(page, `unit page with mastered skills (${theme})`);
      expectNoProblems(problems);
    });

    for (const scenario of ['new', 'due'] as const) {
      test(`unit page skill list, ${scenario} learner`, async ({ page }) => {
        await seeded(page, scenario, theme);
        await page.goto('/learn');
        await waitReady(page);
        await page.getByRole('link', { name: /Open unit page/ }).first().click();
        await expect(page.getByTestId('unit-skills')).toBeVisible();
        await shot(page, `unit-${scenario}-${theme}`);
        await expectNoAxeViolations(page, `unit page, ${scenario} (${theme})`);
      });
    }
  });
}
