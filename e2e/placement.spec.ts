import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, expectNoProblems as expectNoProblemsRaw, seedSettings, test, waitReady, watchProblems } from './helpers/app';
import { THEMES } from './helpers/a11y';
import { expectNoAxeViolations } from './helpers/axe';
import { byEarCorrectly, readQuestion, tapRhythmCorrectly, type QuestionInfo } from './helpers/play';
import { plan } from './helpers/questions';

/**
 * The placement test (task M10): the offer cards, the first screen, a real test answered in the browser (saved after
 * each answer, resumes after a reload, "Place me now", the writes), and the whole flow with an imaginary learner
 * (/dev/placement). Set PLACEMENT_SHOTS=<folder> to save a screenshot of each state there.
 */

function expectNoProblems(p: ReturnType<typeof watchProblems>): void {
  p.consoleErrors = p.consoleErrors.filter((e) => !/favicon\.ico/.test(e));
  p.failedRequests = p.failedRequests.filter((e) => !/favicon\.ico/.test(e));
  expectNoProblemsRaw(p);
}

const SHOTS = process.env.PLACEMENT_SHOTS;
async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: join(SHOTS, `${test.info().project.name}-${name}.png`) });
}

const stage = (page: Page) => page.getByTestId('question-stage');
const position = (page: Page) => page.getByTestId('placement-position');
/** Answers right without looking for feedback: the test shows none. */
async function answerQuietly(page: Page, info: QuestionInfo): Promise<boolean> {
  const root = stage(page);
  if (info.type === 'tap-rhythm') await tapRhythmCorrectly(page, root, info.payload.listenFirst === true);
  else if (info.type === 'by-ear') await byEarCorrectly(root, info.payload.options!.findIndex((o) => o.id === info.payload.correct));
  else {
    const p = plan(info.type, info.payload, 'correct');
    if (!p) return false;
    await p.perform(page, root);
  }
  return true;
}
const store = (page: Page, key: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key);

for (const theme of THEMES) {
  test.describe(`offer cards and first screen, ${theme}`, () => {
    test('welcome and /learn offer it, "No thanks" stops it for good', async ({ page }) => {
      const problems = watchProblems(page);
      await seedSettings(page, { theme });
      await page.goto('/');
      await waitReady(page);
      const card = page.getByTestId('placement-card');
      await expect(card).toBeVisible();
      await card.scrollIntoViewIfNeeded();
      await shot(page, `${theme}-welcome-card`);
      await expectNoAxeViolations(page, `welcome with placement card (${theme})`);
      await page.goto('/learn');
      await waitReady(page);
      await expect(page.getByTestId('placement-card')).toBeVisible();
      await shot(page, `${theme}-learn-card`);
      await expectNoAxeViolations(page, `learn with placement card (${theme})`);
      await page.getByRole('button', { name: 'No thanks' }).click();
      await expect(page.getByTestId('placement-card')).toHaveCount(0);
      await page.goto('/');
      await waitReady(page);
      await expect(page.getByTestId('placement-card')).toHaveCount(0);
      expectNoProblems(problems);
    });

    test('first screen, and "I\'m new" goes to lesson 1 without a test', async ({ page }) => {
      const problems = watchProblems(page);
      await seedSettings(page, { theme });
      await page.goto('/placement');
      await waitReady(page);
      await expect(page.getByTestId('placement-intro')).toBeVisible();
      await shot(page, `${theme}-intro`);
      await expectNoAxeViolations(page, `placement intro (${theme})`);
      await page.getByTestId('choice-new').click();
      await expect(page).toHaveURL(/\/lessons\//);
      expect(await store(page, 'mtn:v1:placement')).toBeNull();
      expectNoProblems(problems);
    });
  });
}

test.describe('a real test in the browser', () => {
  test('answers are saved, a reload resumes, "Place me now" writes the result', async ({ page }) => {
    test.setTimeout(240_000);
    const problems = watchProblems(page);
    await seedSettings(page, { theme: 'dark' });
    await page.goto('/placement');
    await waitReady(page);
    await page.getByTestId('choice-some').click();
    await expect(stage(page)).toBeVisible();
    await expect(position(page)).toHaveText('Question 1');
    await expectNoAxeViolations(page, 'placement question');
    await shot(page, 'dark-question');

    // Answer two questions the way a learner would. Nothing says right or wrong; there is a neutral Next.
    for (let n = 1; n <= 2; n++) {
      const info = await readQuestion(stage(page));
      expect(await answerQuietly(page, info), `a scripted answer for ${info.type}`).toBe(true);
      await expect(page.locator('[data-kind="correct"], [data-kind="wrong"]')).toHaveCount(0);
      if (n === 1) {
        await expect(page.getByRole('button', { name: 'Check' })).toHaveCount(0);
        await shot(page, 'dark-question-answered');
        await expectNoAxeViolations(page, 'placement question answered');
      }
      await page.getByRole('button', { name: 'Next' }).click();
      await expect(position(page)).toHaveText(`Question ${n + 1}`);
    }
    const saved = (await store(page, 'mtn:v1:placement')) as { answers: unknown[] };
    expect(saved.answers).toHaveLength(2);

    // Reload: the same next question, same number.
    const before = await stage(page).getAttribute('data-question-id');
    await page.reload();
    await waitReady(page);
    await expect(stage(page)).toBeVisible();
    await expect(position(page)).toHaveText('Question 3');
    expect(await stage(page).getAttribute('data-question-id')).toBe(before);

    // Place me now.
    await page.getByTestId('place-now').click();
    await expect(page.getByTestId('placement-result')).toBeVisible();
    await expect(page.getByTestId('placement-start')).not.toHaveAttribute('aria-disabled', 'true');
    await shot(page, 'dark-result');
    await expectNoAxeViolations(page, 'placement result');
    expect(await store(page, 'mtn:v1:placement')).toBeNull();
    const checkpoint = (await store(page, 'mtn:v1:mastery')) as { totals: { placementAt: number | null } };
    expect(checkpoint.totals.placementAt).not.toBeNull();
    const attempts = (await store(page, 'mtn:v1:attempts')) as { step: string }[];
    expect(attempts.length).toBeGreaterThanOrEqual(2);
    expect(attempts.every((a) => a.step === 'challenge')).toBe(true);
    expectNoProblems(problems);
  });
});

test.describe('an imaginary learner through the whole flow', () => {
  async function through(page: Page, query: string) {
    await seedSettings(page, { theme: 'dark' });
    await page.goto(`/dev/placement?${query}`);
    await expect(page.getByTestId('placement-result')).toBeVisible({ timeout: 90_000 });
    await expect(page.getByTestId('placement-start').or(page.getByRole('link', { name: 'Back home' })).first()).toBeVisible();
    await page.waitForFunction(() => localStorage.getItem('mtn:v1:placement') === null);
  }
  const progress = (page: Page) =>
    page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('mtn:v1:progress') ?? '{}')) as { lessonId: string; state: string; bestScore: number | null }[]);

  test('knows three lessons of each strand: those are marked complete, with no score; skills seeded', async ({ page }) => {
    const problems = watchProblems(page);
    await through(page, 'known=3');
    const rows = await progress(page);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThanOrEqual(3 * 8);
    expect(rows.every((r) => r.state === 'complete' && r.bestScore === null)).toBe(true);
    const cp = (await store(page, 'mtn:v1:mastery')) as { skills: Record<string, { source: string }>; totals: { placementAt: number } };
    expect(Object.values(cp.skills).length).toBeGreaterThan(0);
    expect(Object.values(cp.skills).every((s) => s.source === 'placement')).toBe(true);
    await expect(page.getByTestId('placement-strands').getByRole('listitem').first()).toContainText(/\d+ of \d+ done/);
    // The lessons show as done on /learn, and the offer is gone.
    await page.getByRole('link', { name: 'Back home' }).click();
    await page.goto('/learn');
    await waitReady(page);
    await expect(page.getByTestId('placement-card')).toHaveCount(0);
    expectNoProblems(problems);
  });

  test('a learner who knows nothing places nothing; one who knows everything places every strand', async ({ page }) => {
    await through(page, 'known=0');
    expect(await progress(page)).toHaveLength(0);
    await expect(page.getByTestId('placement-marked')).toContainText('No lessons are marked as done');
    await through(page, 'known=99');
    const rows = await progress(page);
    expect(rows.length).toBeGreaterThan(30);
    await expect(page.getByTestId('placement-start')).toHaveCount(0);
    await expect(page.getByTestId('placement-strands')).toContainText('All');
  });

  test('a retake only adds', async ({ page }) => {
    await through(page, 'known=3');
    const first = (await progress(page)).map((r) => r.lessonId).sort();
    await page.goto('/placement');
    await waitReady(page);
    await page.getByTestId('choice-some').click();
    await expect(stage(page)).toBeVisible();
    await page.getByTestId('place-now').click();
    await expect(page.getByTestId('placement-result')).toBeVisible();
    const after = (await progress(page)).map((r) => r.lessonId).sort();
    expect(after).toEqual(expect.arrayContaining(first));
  });

  test('stopped part way, a reload of the real page picks up at the next question', async ({ page }) => {
    await seedSettings(page, { theme: 'dark' });
    await page.goto('/dev/placement?known=3&until=6');
    await expect(stage(page)).toBeVisible({ timeout: 60_000 });
    await expect(position(page)).toHaveText('Question 7');
    const id = await stage(page).getAttribute('data-question-id');
    await page.goto('/placement');
    await waitReady(page);
    await expect(stage(page)).toBeVisible();
    await expect(position(page)).toHaveText('Question 7');
    expect(await stage(page).getAttribute('data-question-id')).toBe(id);
  });
});
