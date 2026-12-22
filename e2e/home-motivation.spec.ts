import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, expectNoProblems as expectNoProblemsRaw, seedSettings, test, waitReady, watchProblems } from './helpers/app';
import { THEMES, type Theme } from './helpers/a11y';
import { expectNoAxeViolations } from './helpers/axe';

/**
 * Motivation UI (task M8): the home page for a new learner, a learner with a due mix and a caught-up learner with a
 * streak, the /progress page, and Settings "Goals", in both themes with axe. A made-up learner is put on the device
 * by /dev/home. Set HOME_SHOTS=<folder> to save a screenshot of each state there.
 */

function expectNoProblems(p: ReturnType<typeof watchProblems>): void {
  p.consoleErrors = p.consoleErrors.filter((e) => !/favicon\.ico/.test(e));
  p.failedRequests = p.failedRequests.filter((e) => !/favicon\.ico/.test(e));
  expectNoProblemsRaw(p);
}

const SHOTS = process.env.HOME_SHOTS;
async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: join(SHOTS, `${test.info().project.name}-${name}.png`), fullPage: true });
}

async function seeded(page: Page, scenario: string, theme: Theme, settings: Record<string, unknown> = {}): Promise<void> {
  // A Thursday, so "yesterday and the day before" are both in this week. On the real clock this failed every Monday and Tuesday.
  await page.clock.setFixedTime(new Date(2026, 11, 17, 12));
  await seedSettings(page, { theme, ...settings });
  await page.goto(`/dev/home?scenario=${scenario}`);
  await expect(page.getByTestId('home-seeded')).toHaveText(`seeded ${scenario}`);
}

for (const theme of THEMES) {
  test.describe(`home motivation, ${theme}`, () => {
    test('a new learner sees the welcome and none of the dashboard', async ({ page }) => {
      const problems = watchProblems(page);
      await seeded(page, 'new', theme);
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1, name: /Music theory that clicks/ })).toBeVisible();
      await expect(page.getByRole('region', { name: 'This week' })).toHaveCount(0);
      await expect(page.getByTestId('today-card')).toHaveCount(0);
      await shot(page, `home-new-${theme}`);
      await expectNoAxeViolations(page, `home new (${theme})`);
      expectNoProblems(problems);
    });

    test('a learner with reviews due sees the mix above the next lesson, then the week and the strands', async ({ page }) => {
      const problems = watchProblems(page);
      await seeded(page, 'due', theme);
      await page.goto('/');
      await waitReady(page);
      const mix = page.getByTestId('today-card');
      await expect(mix).toBeVisible();
      const lesson = page.getByRole('region', { name: /Five lines|.+/ }).filter({ hasText: /After your mix|Up next|Continue/ }).first();
      await expect(lesson).toBeVisible();
      const [mixBox, lessonBox] = [await mix.boundingBox(), await lesson.boundingBox()];
      expect(mixBox!.y).toBeLessThan(lessonBox!.y);
      const week = page.getByRole('region', { name: 'This week' });
      // The seed practised yesterday and the day before; only those since Monday count towards this week.
      const thisWeek = await page.evaluate(() => Math.min(2, (new Date().getDay() + 6) % 7));
      await expect(week.getByTestId('week-goal')).toContainText(`${thisWeek} of 3 days`);
      await expect(week.getByRole('list', { name: /Practice days this week/ }).getByRole('listitem')).toHaveCount(7);
      await expect(week.getByTestId('streak')).toBeVisible();
      await expect(page.getByRole('region', { name: 'Strands' })).toContainText('ready for review');
      // Reduced to the one-column phone layout: nothing wider than the screen.
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await shot(page, `home-due-${theme}`);
      await expectNoAxeViolations(page, `home due (${theme})`);
      expectNoProblems(problems);
    });

    test('a caught-up learner with a streak keeps the lesson first and sees level, badges and goal weeks', async ({ page }) => {
      const problems = watchProblems(page);
      await seeded(page, 'streak', theme);
      await page.goto('/');
      await waitReady(page);
      await expect(page.getByTestId('today-card')).toHaveAttribute('data-state', 'all-caught-up');
      const week = page.getByRole('region', { name: 'This week' });
      await expect(week.getByTestId('streak')).toContainText('days in a row');
      await expect(week.getByTestId('level')).toContainText('Level 6');
      await expect(week.getByTestId('weeks-in-a-row')).toContainText(/[2-9] weeks in a row/);
      // The day marks differ in shape as well as colour, and say so in words (which shapes show depends on the weekday
      // the test runs on, so the kinds are checked by the unit tests in motivation-view.test.ts).
      await expect(week).toContainText('Tick: practised. Moon: rest day. Ring: not practised yet.');
      await expect(week.locator('li[data-kind]')).toHaveCount(7);
      await expect(week.locator('li[data-today="true"]')).toHaveCount(1);
      await shot(page, `home-streak-${theme}`);
      await expectNoAxeViolations(page, `home streak (${theme})`);
      expectNoProblems(problems);
    });

    test('the streak can be hidden in Settings and is then hidden on the home page and /progress', async ({ page }) => {
      await seeded(page, 'streak', theme, { showStreak: false });
      await page.goto('/');
      await expect(page.getByRole('region', { name: 'This week' })).toBeVisible();
      await expect(page.getByTestId('streak')).toHaveCount(0);
      await page.goto('/progress');
      await expect(page.getByRole('heading', { level: 1, name: 'Your progress' })).toBeVisible();
      // (Badge descriptions such as "Practise 7 days in a row" stay: only the learner's own streak is hidden.)
      const summary = page.getByTestId('goal-summary');
      await expect(summary).toBeVisible();
      await expect(summary).not.toContainText('Start a new streak');
      await expect(summary).not.toContainText(/\d+ days? in a row/);
    });

    test('/progress shows the level, earned badges, ways to earn the rest and every skill by strand', async ({ page }) => {
      const problems = watchProblems(page);
      await seeded(page, 'streak', theme);
      await page.goto('/progress');
      await expect(page.getByRole('heading', { level: 1, name: 'Your progress' })).toBeVisible();
      await expect(page.getByTestId('level')).toBeVisible();
      const earned = page.getByTestId('earned-badges');
      await expect(earned.locator('[data-badge="first-steps"]')).toBeVisible();
      await expect(earned.locator('[data-badge="steady-7"]')).toContainText('Steady 7');
      const ways = page.getByTestId('ways-to-earn');
      await expect(ways).not.toHaveAttribute('open', '');
      await ways.locator('summary').click();
      await expect(ways).toContainText('Mock pass');
      await expect(ways).not.toContainText('First steps');
      const strand = page.locator('details[data-strand]').first();
      await strand.locator('summary').click();
      await expect(strand.locator('[data-status]').first()).toBeVisible();
      await expect(strand.getByRole('link').first()).toHaveAttribute('href', /^\/lessons\//);
      await shot(page, `progress-${theme}`);
      await expectNoAxeViolations(page, `progress (${theme})`);
      expectNoProblems(problems);
    });

    test('Settings Goals changes the weekly goal and it shows on the home page', async ({ page }) => {
      const problems = watchProblems(page);
      await seeded(page, 'due', theme);
      await page.goto('/settings');
      await waitReady(page);
      await expect(page.getByTestId('goal-current')).toContainText('3 days a week');
      const five = page.getByRole('button', { name: '5 days' });
      await five.click();
      await expect(five).toHaveAttribute('aria-pressed', 'true');
      const box = await five.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(box!.width).toBeGreaterThanOrEqual(44);
      await page.getByRole('heading', { name: 'Goals' }).scrollIntoViewIfNeeded();
      await shot(page, `settings-goals-${theme}`);
      await expectNoAxeViolations(page, `settings goals (${theme})`);
      await page.goto('/');
      await expect(page.getByTestId('week-goal')).toContainText('of 5 days');
      expectNoProblems(problems);
    });
  });
}

test('/progress awards Mock pass from a stored mock result and keeps it', async ({ page }) => {
  await seeded(page, 'streak', 'dark');
  await page.evaluate(() => {
    const row = {
      configId: 'grade-1', at: new Date().toISOString(), seed: 1, score: 0.7, correct: 7, total: 10, band: 'pass',
      timedOut: false, elapsedMs: 1000, sections: [], skills: [],
    };
    localStorage.setItem('mtn:v1:mock-results', JSON.stringify([row]));
  });
  const badge = page.getByTestId('earned-badges').locator('[data-badge="mock-pass"]');
  await page.goto('/progress');
  await expect(badge).toBeVisible();
  await page.evaluate(() => localStorage.removeItem('mtn:v1:mock-results'));
  await page.reload();
  await expect(badge).toBeVisible();
});

test('reduced motion: the level bar does not animate', async ({ page }) => {
  await seeded(page, 'streak', 'dark', { reducedMotion: true });
  await page.goto('/');
  await expect(page.getByTestId('level')).toBeVisible();
  const duration = await page.getByTestId('level').getByTestId('progress-fill').evaluate((el) => getComputedStyle(el).transitionDuration);
  expect(parseFloat(duration)).toBeLessThanOrEqual(0.01);
});
