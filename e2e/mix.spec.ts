import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, expectNoProblems as expectNoProblemsRaw, seedSettings, test, waitReady, watchProblems } from './helpers/app';
import { THEMES, type Theme } from './helpers/a11y';
import { expectNoAxeViolations } from './helpers/axe';
import { answerCorrectly, readQuestion } from './helpers/play';
import { plan as answerPlan } from './helpers/questions';

/**
 * The Daily Mix (task M7): the home card in each of its states, then a whole mix played in a real browser with a
 * made-up learner (the /dev/mix harness seeds one on the device). Checks that every answer is recorded the way a
 * lesson's practice answers are (so the model and the mistake bank see them), that a half-done mix resumes, that
 * the end screen says what improved, and axe on every screen, dark and light.
 *
 * Set MIX_SHOTS=<folder> to save a screenshot of each state there.
 */

/** The browser asks for /favicon.ico once per profile (the site ships icon.svg); that 404 is not a mix problem. */
function expectNoProblems(p: ReturnType<typeof watchProblems>): void {
  p.consoleErrors = p.consoleErrors.filter((e) => !/favicon\.ico/.test(e));
  p.failedRequests = p.failedRequests.filter((e) => !/favicon\.ico/.test(e));
  expectNoProblemsRaw(p);
}

const SHOTS = process.env.MIX_SHOTS;
async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: join(SHOTS, `${test.info().project.name}-${name}.png`), fullPage: false });
}

const SCENARIOS = ['due', 'caught-up', 'new-learner', 'nothing-available', 'in-progress', 'done'] as const;

async function seeded(page: Page, scenario: string, theme: Theme, extra = ''): Promise<void> {
  await seedSettings(page, { theme });
  await page.goto(`/dev/mix?scenario=${scenario}${extra}`);
  await waitReady(page);
  await expect(page.getByTestId('today-card')).toBeVisible();
}

const next = (page: Page) => page.getByRole('button', { name: /^(Continue|See how it went)/ });
const stage = (page: Page) => page.getByTestId('question-stage');
const end = (page: Page) => page.getByTestId('mix-end');

async function attempts(page: Page): Promise<Record<string, unknown>[]> {
  return page.evaluate(() => JSON.parse(localStorage.getItem('mtn:v1:attempts') ?? '[]'));
}

/** Answers the question on screen the way a learner would: right first time. */
async function answerRight(page: Page): Promise<string> {
  const info = await readQuestion(stage(page));
  expect(await answerCorrectly(page, stage(page), info), `a scripted right answer for ${info.type}`).toBe(true);
  await expect(page.locator('[role="status"][data-kind="correct"]')).toBeVisible();
  return info.type;
}

/** Plays until the end screen shows. Returns how many questions were answered. */
async function playToEnd(page: Page, opts: { axeAt?: number; where?: string; wrongFirst?: boolean } = {}): Promise<number> {
  let answered = 0;
  for (let guard = 0; guard < 40; guard++) {
    await expect(stage(page).or(end(page)).first()).toBeVisible();
    if (await end(page).isVisible()) break;
    if (answered === 0 && opts.wrongFirst) {
      const info = await readQuestion(stage(page));
      // Listening and tapping questions need real time before an answer is possible; a wrong first try is shown on the others.
      const wrong = info.type === 'by-ear' || info.type === 'tap-rhythm' ? null : answerPlan(info.type, info.payload, 'wrong');
      if (wrong) {
        await wrong.perform(page, stage(page));
        await expect(page.locator('[role="status"][data-kind="wrong"]')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
        await page.getByRole('button', { name: 'Try again' }).click();
        await expect(page.getByTestId('hint')).toBeVisible();
      }
    }
    await answerRight(page);
    if (opts.axeAt === answered) await expectNoAxeViolations(page, `${opts.where} question feedback`);
    answered += 1;
    const position = await page.getByTestId('mix-position').textContent();
    await next(page).click();
    await expect(page.getByTestId('mix-position')).not.toHaveText(position ?? '');
  }
  await expect(end(page)).toBeVisible();
  return answered;
}

for (const theme of THEMES) {
  test.describe(`today's mix card, ${theme}`, () => {
    for (const scenario of SCENARIOS) {
      test(`state: ${scenario}`, async ({ page }) => {
        const problems = watchProblems(page);
        await seeded(page, scenario, theme);
        const want: string = scenario === 'due' ? 'ready' : scenario === 'caught-up' ? 'all-caught-up' : scenario;
        await expect(page.getByTestId('today-card')).toHaveAttribute('data-state', want);
        const card = page.getByTestId('today-card');
        if (want === 'ready') {
          await expect(card.getByRole('heading', { name: /^About \d+ minutes?$/ })).toBeVisible();
          await expect(card.getByRole('link', { name: 'Start mix' })).toBeVisible();
          // Chips are words, not just numbers or colours.
          await expect(card.getByRole('listitem').first()).toContainText(/\d+ (reviews?|fix-ups?|to firm up|warm-ups?)/);
          await expect(card.getByText(/overdue|behind/i)).toHaveCount(0);
        }
        if (want === 'in-progress') await expect(card).toContainText('3 of');
        if (want === 'all-caught-up') {
          await expect(card).toContainText('Nothing to review today.');
          await expect(card.getByRole('link', { name: 'Quick warm-up (2 minutes)' })).toBeVisible();
        }
        if (want === 'done') await expect(card).toContainText('A new mix tomorrow.');
        await shot(page, `${theme}-card-${scenario}`);
        await expectNoAxeViolations(page, `today card ${scenario} (${theme})`);
        expectNoProblems(problems);
      });
    }
  });

  test.describe(`playing a mix, ${theme}`, () => {
    test('a whole mix: recorded like practice, saved, end screen, resume after reload', async ({ page }, info) => {
      test.skip(theme === 'light' && info.project.name === 'desktop', 'the desktop project plays the dark mix only');
      test.setTimeout(420_000);
      const problems = watchProblems(page);
      await seeded(page, 'due', theme);
      const before = (await attempts(page)).length;
      await page.getByRole('link', { name: 'Start mix' }).click();
      await expect(page).toHaveURL(/\/mix$/);
      await expect(page.getByTestId('mix-player')).toBeVisible();
      await expect(stage(page)).toBeVisible();

      // The first screen: a tag in words, "1 of N", no site navigation.
      await expect(page.getByTestId('eyebrow')).toContainText(/^(Fix-up|Review|Firm up|Warm-up)/);
      await expect(page.getByTestId('mix-position')).toHaveText(/^1 of \d+$/);
      await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuetext', /^Question 1 of \d+$/);
      await expect(page.getByRole('navigation')).toHaveCount(0);
      await shot(page, `${theme}-question`);
      await expectNoAxeViolations(page, `mix question (${theme})`);

      const count = await playToEnd(page, { wrongFirst: true, axeAt: 0, where: `mix (${theme})` });
      expect(count).toBeGreaterThanOrEqual(3);

      // End screen.
      await expect(page.getByRole('heading', { level: 1, name: 'Done for today' })).toBeVisible();
      await expect(page.getByTestId('mix-count')).toContainText(new RegExp(`^${count} questions\\.`));
      await expect(page.getByTestId('mix-xp')).toHaveText(/^\+[1-9]\d* XP$/);
      await expect(page.getByTestId('mix-stronger').getByRole('listitem').first()).toBeVisible();
      await expect(page.getByTestId('mix-end')).not.toContainText(/%|score/i);
      await shot(page, `${theme}-end`);
      await expectNoAxeViolations(page, `mix end screen (${theme})`);

      // Every answer was recorded as a practice answer under a real lesson, with the seed of a generated question.
      const all = (await attempts(page)).slice(before);
      expect(all.length).toBeGreaterThanOrEqual(count);
      for (const a of all) {
        expect(a.step).toBe('practice');
        expect(String(a.lessonId)).toMatch(/^(start|g\d)-/);
        expect(typeof a.skill).toBe('string');
        expect(typeof a.at).toBe('string');
      }
      // When the first question could be got wrong on purpose, both tries are there, on the same question.
      if (all[0]!.correct === false) {
        expect(all[1]!.correct).toBe(true);
        expect(all[1]!.questionId).toBe(all[0]!.questionId);
      }

      // Finishing it earned the First mix badge, kept with the learner's totals.
      const badges = await page.evaluate(() => JSON.parse(localStorage.getItem('mtn:v1:mastery') ?? '{}').totals?.badges ?? []);
      expect(badges).toContain('first-mix');

      // A reload does not start another mix: it shows how this one went.
      await page.reload();
      await waitReady(page);
      await expect(end(page)).toBeVisible();
      await expect(page.getByTestId('mix-count')).toContainText(new RegExp(`^${count} questions\\.`));
      expect((await attempts(page)).length).toBe(before + all.length);

      // The home card now says done for today.
      await page.goto('/dev/mix?scenario=due&keep=1');
      await waitReady(page);
      await expect(page.getByTestId('today-card')).toHaveAttribute('data-state', 'done');
      expectNoProblems(problems);
    });

    test('stopping half way keeps the answers, and the card offers to pick up where it stopped', async ({ page }) => {
      test.setTimeout(240_000);
      const problems = watchProblems(page);
      await seeded(page, 'due', theme);
      await page.getByRole('link', { name: 'Start mix' }).click();
      await expect(stage(page)).toBeVisible();
      const total = Number((await page.getByTestId('mix-position').textContent())!.split(' of ')[1]);
      for (let i = 0; i < 2; i++) {
        await answerRight(page);
        await next(page).click();
        await expect(page.getByTestId('mix-position')).toHaveText(`${i + 2} of ${total}`);
      }
      await page.getByRole('button', { name: 'Stop for now' }).click();
      await expect(page).toHaveURL('/');
      expect((await attempts(page)).length).toBeGreaterThanOrEqual(2);

      await page.goto('/dev/mix?scenario=due&keep=1');
      await waitReady(page);
      const card = page.getByTestId('today-card');
      await expect(card).toHaveAttribute('data-state', 'in-progress');
      await expect(card).toContainText(`2 of ${total} questions done`);
      await shot(page, `${theme}-card-resume`);
      await card.getByRole('link', { name: 'Continue mix' }).click();
      await expect(page.getByTestId('mix-position')).toHaveText(`3 of ${total}`);
      const done = (await attempts(page)).length;
      // The same questions come back in the same order: nothing already answered is asked again.
      await answerRight(page);
      expect((await attempts(page)).length).toBe(done + 1);
      expectNoProblems(problems);
    });
  });
}

test.describe('other ways in', () => {
  test('a quick warm-up from the all-caught-up card, then another one', async ({ page }) => {
    test.setTimeout(300_000);
    const problems = watchProblems(page);
    await seeded(page, 'caught-up', 'dark');
    await page.getByRole('link', { name: 'Quick warm-up (2 minutes)' }).click();
    await expect(stage(page)).toBeVisible();
    await expect(page.getByTestId('eyebrow')).toContainText(/^Warm-up/);
    // The address is tidied, so a reload resumes this warm-up instead of planning another.
    await expect(page).toHaveURL(/\/mix$/);
    const count = await playToEnd(page);
    await expect(page.getByRole('heading', { level: 1, name: 'Nice work' })).toBeVisible();
    await expect(page.getByTestId('mix-count')).toContainText(`${count} questions`);
    await shot(page, 'dark-end-warmup');
    const again = page.getByRole('button', { name: 'Another quick warm-up' });
    await expect(again).toBeVisible();
    await again.click();
    await expect(stage(page)).toBeVisible();
    await expect(page.getByTestId('mix-position')).toHaveText(/^1 of \d+$/);
    expectNoProblems(problems);
  });

  test('a new learner who opens /mix is told it starts soon, and can go home', async ({ page }) => {
    const problems = watchProblems(page);
    await seeded(page, 'new-learner', 'dark');
    await page.goto('/mix');
    await waitReady(page);
    await expect(page.getByTestId('mix-none')).toBeVisible();
    await expect(page.getByTestId('today-card')).toHaveAttribute('data-state', 'new-learner');
    await shot(page, 'dark-mix-new-learner');
    await expectNoAxeViolations(page, 'mix page, new learner');
    await page.getByRole('link', { name: 'Back to home' }).click();
    await expect(page).toHaveURL('/');
    expectNoProblems(problems);
  });

  test('nothing to ask yet (no reviewed lessons feed the mix) says so kindly', async ({ page }) => {
    await seeded(page, 'nothing-available', 'dark');
    await page.goto('/mix');
    await waitReady(page);
    await expect(page.getByTestId('today-card')).toHaveAttribute('data-state', 'nothing-available');
    await expectNoAxeViolations(page, 'mix page, nothing available');
  });
});
