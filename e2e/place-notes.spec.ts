import { expect, type Locator, type Page } from '@playwright/test';
import { pitch } from '@/engine/pitch';
import { ITEMS } from '../src/app/(dev)/dev/question-place-notes/fixtures';
import { expectNoProblems, seedSettings, test, waitReady, watchProblems } from './helpers/app';
import { THEMES, type Theme } from './helpers/a11y';
import { expectNoAxeViolations } from './helpers/axe';
import { expectNotationDrawn } from './helpers/notation';
import { feedback } from './helpers/questions';
import { model, referencePosition, writeAll, type Payload } from './helpers/place-notes';

/**
 * The place-notes question type (docs/question-payloads.md 2.14) on the dev harness /dev/question-place-notes:
 * every task drawn by the real stave, written with the keyboard, checked through the real lesson player (right and
 * wrong, with the reason read), and axe at zero before writing, after writing and after the result, in both themes
 * at 390x844 (phone) and 1280x800 (desktop).
 */
async function open(page: Page, theme: Theme) {
  await seedSettings(page, { theme });
  await page.goto('/dev/question-place-notes');
  await waitReady(page);
  await expect(page.getByTestId('qt2q-harness')).toBeVisible();
}

const check = (root: Locator) => root.getByRole('button', { name: 'Check', exact: true });
const written = (root: Locator) => root.getByTestId('place-notes-count');

async function payloadOf(root: Locator) {
  return JSON.parse((await root.getAttribute('data-question-json')) ?? 'null').payload as Payload;
}

for (const theme of THEMES) {
  test.describe(`place-notes, ${theme}`, () => {
    for (const item of ITEMS) {
      test(`${item.id}: drawn, written by keyboard, a right answer is accepted, a wrong one says why, no axe violations`, async ({ page }) => {
        const problems = watchProblems(page);
        await open(page, theme);
        const root = page.getByTestId(`qt2q-${item.id}`);
        await root.scrollIntoViewIfNeeded();
        const p = await payloadOf(root);
        await expectNotationDrawn(root, 1 + ((item.payload as { source?: unknown }).source ? 1 : 0));
        await expect(root.getByTestId('blank-column')).toHaveCount(new Set(p.blanks.map((b) => `${b.bar}:${b.event}`)).size);
        await expect(check(root)).toBeDisabled();
        await expect(written(root)).toHaveText(`0 of ${p.blanks.length} ${p.blanks.length === 1 ? 'note' : 'notes'} written.`);
        await expectNoAxeViolations(page, `${item.id} empty (${theme})`);

        await writeAll(page, root, p, 'right');
        await expect(written(root)).toHaveText(`${p.blanks.length} of ${p.blanks.length} ${p.blanks.length === 1 ? 'note' : 'notes'} written.`);
        await expect(check(root)).toBeEnabled();
        await expectNoAxeViolations(page, `${item.id} written (${theme})`);
        await check(root).click();
        await expect(feedback(root)).toHaveAttribute('data-kind', 'correct');
        await expect(root.locator('.mtn-ev--correct').first()).toBeVisible();
        await expect(root.locator('.mtn-ev--wrong')).toHaveCount(0);
        await expectNoAxeViolations(page, `${item.id} marked right (${theme})`);

        await page.getByTestId(`qt2q-${item.id}-reset`).click();
        await expect(feedback(root)).toHaveCount(0);
        await writeAll(page, root, p, 'wrong');
        await check(root).click();
        await expect(feedback(root)).toHaveAttribute('data-kind', 'wrong');
        await expect(root.locator('.mtn-ev--wrong').first()).toBeVisible();
        const feedbackText = (await feedback(root).innerText()).replace(/\s+/g, ' ');
        expect(feedbackText).toMatch(/Yours is|wrong octave|Right place/);
        await expectNoAxeViolations(page, `${item.id} marked wrong (${theme})`);
        expectNoProblems(problems);
      });
    }
  });
}

test.describe('place-notes: in detail', () => {
  test('writing every sign explicitly, even the ones the key signature already gives, is right (owner ruling)', async ({ page }) => {
    await open(page, 'dark');
    const root = page.getByTestId('qt2q-pn-scale-semibreves');
    await root.scrollIntoViewIfNeeded();
    const p = await payloadOf(root);
    await writeAll(page, root, p, 'explicit');
    await check(root).click();
    await expect(feedback(root)).toHaveAttribute('data-kind', 'correct');
  });

  test('the alsoAccept form of the minor 7th is right as well as the model', async ({ page }) => {
    await open(page, 'dark');
    const root = page.getByTestId('qt2q-pn-interval');
    await root.scrollIntoViewIfNeeded();
    const p = await payloadOf(root);
    // G natural: the model is G sharp, so write the letter at the model's position and then the natural sign.
    const surface = root.getByTestId('stave-surface');
    await surface.focus();
    await page.keyboard.press('Home');
    const target = pitch.stavePosition(model(p, p.blanks[0]!), p.passage.clef);
    let at = referencePosition(p, p.blanks[0]!);
    await page.keyboard.press('ArrowUp');
    while (at < target) {
      await page.keyboard.press('ArrowUp');
      at++;
    }
    while (at > target) {
      await page.keyboard.press('ArrowDown');
      at--;
    }
    await page.keyboard.press('n');
    await check(root).click();
    await expect(feedback(root)).toHaveAttribute('data-kind', 'correct');
  });

  test('the reason for a wrong note is the specified template, and what the learner wrote stays on the stave, marked and locked', async ({ page }) => {
    await open(page, 'dark');
    const root = page.getByTestId('qt2q-pn-scale');
    await root.scrollIntoViewIfNeeded();
    const p = await payloadOf(root);
    await writeAll(page, root, p, 'wrong');
    await check(root).click();
    const reason = (await feedback(root).innerText()).replace(/\s+/g, ' ');
    expect(reason).toContain('1 of 2 notes is right.');
    expect(reason).toContain('The 3rd note is C, in the third space. Yours is');
    // Locked: letters, Backspace and the note tools do nothing now, and the tools are gone.
    await expect(root.getByRole('toolbar', { name: /note tools/i })).toBeHidden();
    await root.getByTestId('stave-surface').focus();
    await page.keyboard.press('c');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('ArrowUp');
    await expect(written(root)).toHaveText('Your notes are marked on the stave.');
    // The mark class sits on the note group and its stem; only the one wrong note is marked, the other is marked right.
    expect(await root.locator('.mtn-ev--wrong').count()).toBeGreaterThan(0);
    expect(await root.locator('.mtn-ev--correct').count()).toBeGreaterThan(0);
    // The description a screen reader gets names each mark.
    const description = await root.locator('.mtn-stave__sr').first().innerText();
    expect(description).toMatch(/marked wrong/);
    expect(description).toMatch(/marked correct|correct/);
  });

  test('keyboard only: Tab to the stave, write with letters, Tab to the note tools and use a button, Tab to Check and press Enter', async ({ page }) => {
    await open(page, 'dark');
    const root = page.getByTestId('qt2q-pn-interval');
    await root.scrollIntoViewIfNeeded();
    const surface = root.getByTestId('stave-surface');
    await surface.focus();
    await expect(surface).toBeFocused();
    await page.keyboard.press('g');
    await expect(written(root)).toHaveText('1 of 1 note written.');
    // Whatever octave "g" chose, the Up and Down tools are real buttons reachable with Tab.
    await page.keyboard.press('Tab');
    const tools = root.getByRole('toolbar', { name: /note tools/i });
    await expect(tools.locator('button:focus')).toHaveCount(1);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await expect(check(root)).toBeEnabled();
    // Focus then Check with the keyboard; the answer may be right or wrong, the point is it is committed.
    await check(root).focus();
    await expect(check(root)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(feedback(root)).toBeVisible();
  });

  test('a tap in a blank writes a note there', async ({ page }) => {
    await open(page, 'dark');
    const root = page.getByTestId('qt2q-pn-scale');
    await root.scrollIntoViewIfNeeded();
    const column = root.getByTestId('blank-column').first();
    const box = (await column.locator('rect').first().boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(written(root)).toHaveText('1 of 2 notes written.');
  });
});
