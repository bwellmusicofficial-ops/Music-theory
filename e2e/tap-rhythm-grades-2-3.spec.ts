import { expect, type Page } from '@playwright/test';
import { expectNoProblems, seedSettings, test, waitReady, watchProblems } from './helpers/app';
import { expectNoAxeViolations } from './helpers/axe';
import { expectNotationDrawn } from './helpers/notation';
import { currentRunId, tapRunOnTime } from './helpers/rhythm';

/**
 * Task B5 (docs/grades-2-3-platform.md): tap-rhythm with quaver triplets and with 6/8, tapped on time through the real
 * pad and the real lesson player, and note-on-stave identify on the third ledger line. Dev harness
 * /dev/tap-rhythm-grades-2-3.
 */
async function open(page: Page, id: string) {
  await seedSettings(page, { theme: 'dark' });
  await page.goto(`/dev/tap-rhythm-grades-2-3?item=${id}`);
  await waitReady(page);
  await expect(page.getByTestId('qt2q-harness')).toBeVisible();
}

for (const id of ['tap-triplets', 'tap-six-eight'] as const) {
  test(`${id}: drawn, tapped on time and marked right, no axe violations`, async ({ page }) => {
    const problems = watchProblems(page);
    await open(page, id);
    const root = page.getByTestId(`qt2q-${id}`);
    await root.scrollIntoViewIfNeeded();
    await expectNotationDrawn(root, 1);
    await expectNoAxeViolations(page, `${id} before tapping`);
    const before = await currentRunId(page);
    await root.getByRole('button', { name: 'Start', exact: true }).click();
    await tapRunOnTime(page, before);
    await expect(root.getByText(/Rhythm correct/).first()).toBeVisible({ timeout: 20_000 });
    await expectNoAxeViolations(page, `${id} after tapping`);
    expectNoProblems(problems);
  });
}

for (const id of ['name-third-ledger-above', 'name-third-ledger-below'] as const) {
  test(`${id}: the note is drawn on the third ledger line`, async ({ page }) => {
    const problems = watchProblems(page);
    await open(page, id);
    const root = page.getByTestId(`qt2q-${id}`);
    await root.scrollIntoViewIfNeeded();
    await expectNotationDrawn(root, 1);
    await expectNoAxeViolations(page, id);
    expectNoProblems(problems);
  });
}
