import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';

// Brief tips-library: Program → Exercises → Tips (a side of Exercises since ADR 192). The rules (order, search, tag, clean-up, cap, Undo) are unit tests (src/lib/tips.test.ts,
// src/store/tipListSlice.test.ts, src/shared/config.test.ts); this checks the wiring: the Exercises side switch and address, New and Edit, reload,
// two-tap Delete with Undo, Pinned, search with the count, the Tag filter, links, the phone's two Program views, and that Programs is unchanged. A Library search survives a visit to Tips.
const panel = page => page.locator('.tips');
const open = async page => { await page.goto('/#/program/tips'); await panel(page).waitFor(); };
const add = async (page, t, body, extra = {}) => {
  await panel(page).getByRole('button', { name: 'New tip' }).click();
  await page.getByLabel('Title', { exact: true }).fill(t);
  await page.getByLabel('Tip', { exact: true }).fill(body);
  if (extra.tag) await page.getByLabel('Tag (optional)').selectOption(extra.tag);
  if (extra.pin) await page.getByLabel('Pin to the top').check();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
};
const titles = page => panel(page).locator('.tip-row .tip-title');

const tipsSide = page => page.getByRole('group', { name: 'Exercises side' }).getByRole('button', { name: /^Tips/ });
test('the Tips side of Exercises is #/program/tips, Library swaps back, a reload reopens it, Programs leaves it', async ({ page }) => {
  await page.goto('/#/program/exercises');
  await tipsSide(page).click();
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#/program/tips');
  await expect(panel(page)).toBeVisible();
  await page.reload();
  await expect(tipsSide(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(panel(page)).toBeVisible();
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#/program/exercises');
  await expect(panel(page)).toHaveCount(0);
  await tipsSide(page).click();
  await page.getByRole('button', { name: 'Programs', exact: true }).click();
  await expect(panel(page)).toHaveCount(0);
});

test('empty state, then New tip needs a title and text; the tip survives a reload and Edit changes it', async ({ page }) => {
  await open(page);
  await expect(panel(page)).toContainText("belongs in that exercise's note");
  await panel(page).getByRole('button', { name: 'New tip' }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('title');
  await page.getByLabel('Title', { exact: true }).fill('Rest between sets');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('text');
  await page.getByLabel('Tip', { exact: true }).fill('About 1 minute, see https://example.com/rest.');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(titles(page)).toHaveText(['Rest between sets']);
  await page.reload(); await panel(page).waitFor();
  await expect(titles(page)).toHaveText(['Rest between sets']);
  await expect(panel(page).locator('.tip-preview')).toContainText('About 1 minute');
  await panel(page).getByRole('button', { name: 'Rest between sets' }).click();
  await expect(panel(page).getByRole('link', { name: 'https://example.com/rest' })).toHaveAttribute('href', 'https://example.com/rest');
  await panel(page).getByRole('button', { name: 'Edit: Rest between sets' }).click();
  await page.getByLabel('Title', { exact: true }).fill('Rest 60 to 90 s');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(titles(page)).toHaveText(['Rest 60 to 90 s']);
});

test('Delete takes two taps and offers Undo', async ({ page }) => {
  await open(page); await add(page, 'Fist', 'Steadies you.');
  await panel(page).getByRole('button', { name: 'Fist' }).click();
  await panel(page).getByRole('button', { name: 'Edit: Fist' }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Tap again to delete' }).click();
  await expect(panel(page).locator('.tip-row')).toHaveCount(0);
  await panel(page).getByRole('button', { name: 'Undo' }).click();
  await expect(titles(page)).toHaveText(['Fist']);
});

test('pinned tips show first under Pinned; pin and unpin persist', async ({ page }) => {
  await open(page); await add(page, 'One', 'a'); await add(page, 'Two', 'b'); await add(page, 'Three', 'c', { pin: true });
  await expect(panel(page).locator('.tips-sec')).toHaveText(['Pinned', 'All tips']);
  await expect(titles(page)).toHaveText(['Three', 'Two', 'One']);
  await panel(page).getByRole('button', { name: 'One', exact: true }).click();
  await panel(page).getByRole('button', { name: 'Pin: One' }).click();
  await expect(titles(page)).toHaveText(['Three', 'One', 'Two']);
  await page.reload(); await panel(page).waitFor();
  await expect(titles(page)).toHaveText(['Three', 'One', 'Two']);
  await panel(page).getByRole('button', { name: 'One', exact: true }).click();
  await panel(page).getByRole('button', { name: 'Pin: One' }).click();
  await expect(panel(page).getByRole('button', { name: 'Pin: One' })).toHaveAttribute('aria-pressed', 'false');
  await panel(page).getByRole('button', { name: 'Undo' }).click();
  await expect(titles(page)).toHaveText(['Three', 'One', 'Two']);
});

test('search narrows with an announced count and Clear; the Tag filter shows above six tips and combines', async ({ page }) => {
  await open(page);
  for (let i = 1; i <= 6; i++) await add(page, `Tip ${i}`, i === 2 ? 'mentions kettlebell' : 'plain', i === 3 ? { tag: 'gen' } : {});
  await expect(panel(page).getByLabel('Tag')).toHaveCount(0);
  await add(page, 'Tip 7', 'plain', { tag: 'hyp' });
  await expect(panel(page).getByLabel('Tag')).toBeVisible();
  await panel(page).getByLabel('Search').fill('kettlebell');
  await expect(panel(page).getByRole('status').first()).toHaveText('1 of 7 tips');
  await expect(titles(page)).toHaveText(['Tip 2']);
  await panel(page).getByLabel('Tag').selectOption('hyp');
  await expect(panel(page)).toContainText('No tips match');
  await panel(page).getByRole('button', { name: 'Clear filters' }).click();
  await expect(titles(page)).toHaveCount(7);
  await panel(page).getByLabel('Tag').selectOption('gen');
  await expect(titles(page)).toHaveText(['Tip 3']);
});

test('a Tag choice is dropped when the filter goes away, so no tip stays hidden', async ({ page }) => {
  await open(page);
  for (let i = 1; i <= 6; i++) await add(page, `Tip ${i}`, 'plain');
  await add(page, 'Tip 7', 'plain', { tag: 'hyp' });
  await panel(page).getByLabel('Tag').selectOption('hyp');
  await expect(titles(page)).toHaveText(['Tip 7']);
  await panel(page).getByRole('button', { name: 'Tip 7' }).click();
  await panel(page).getByRole('button', { name: 'Edit: Tip 7' }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Tap again to delete' }).click();
  await expect(panel(page).getByLabel('Tag')).toHaveCount(0);
  await expect(titles(page)).toHaveCount(6);
});

test('the Library search is kept while Tips is open', async ({ page }) => {
  await page.goto('/#/program/exercises');
  await page.getByRole('searchbox', { name: 'Search' }).fill('squat');
  await tipsSide(page).click();
  await panel(page).waitFor();
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(page.getByRole('searchbox', { name: 'Search' })).toHaveValue('squat');
});

test('on a phone the Program tab has two views, Tips is a side of Exercises and nothing overflows', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/#/program');
  const views = page.getByRole('group', { name: 'Program tab view' }).getByRole('button').locator('b');
  await expect(views).toHaveText(['Programs', 'Exercises']);
  await page.getByRole('button', { name: 'Exercises', exact: true }).click();
  const tips = tipsSide(page);
  await expect(tips).toBeVisible();
  const box = await tips.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(375);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await tips.click();
  await expect(panel(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Exercises', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

for (const scheme of ['light', 'dark']) {
  test(`Tips has no accessibility violations (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await open(page); await add(page, 'Breathing', 'Exhale on the lift.', { tag: 'gen', pin: true }); await add(page, 'Fist', 'Steadies you.');
    await panel(page).getByRole('button', { name: 'Fist' }).click();
    const r = await new AxeBuilder({ page }).include('.tips').analyze();
    expect(r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(' ')}`)).toEqual([]);
  });
}
