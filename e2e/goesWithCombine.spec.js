import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';

// Brief goes-with-combine: the suggestion after a log opens Combine foods with the logged food and its partner; Log there replaces the single entry with one entry that keeps its parts, and Undo puts the single one back.
// Which chip is offered and the replace rule are node tests (goesWithCombine.test.ts, dietSlice.test.ts); this covers the wiring. The fixed clock is Thursday 2026-09-24.
const mk = (id, n, cat, kcal, p, pairs) => ({ id, n, cat, ing: [{ n: 'x' }], steps: ['Cook.'], kcal, p, ...(pairs ? { pairs } : {}) });
const seed = async page => {
  const items = [mk('cereal', 'Cereal', 'carbs', 150, 3, ['milk']), mk('milk', 'Milk', 'other', 100, 8, ['cereal'])];
  await page.evaluate(list => localStorage.setItem('ironlog:recipes/main', JSON.stringify({ schema: 1, items: list })), items);
  await page.reload();
  await page.click('#tab-daily'); await page.click('#daily-recipes');
};
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('ironlog:diet/main') || '{}').items || []);
const logCereal = async page => {
  await page.locator('.rc-item', { hasText: 'Cereal' }).getByRole('button', { name: 'Log' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Log', exact: true }).click();
  await page.getByRole('group', { name: 'Goes with it' }).getByRole('button', { name: '+ Milk, combine' }).click();
};

test('the chip opens Combine foods with both foods; Log leaves one entry with its parts and the single one is gone', async ({ page }) => {
  await page.goto('/');
  await seed(page);
  await logCereal(page);
  const dlg = page.getByRole('dialog');
  await expect(dlg.getByRole('heading', { name: 'Combine foods' })).toBeVisible();
  await expect(dlg.getByText('Replaces Cereal')).toBeVisible();
  await expect(dlg.getByLabel('Name')).toHaveValue('Cereal with Milk');
  await expect(dlg.getByRole('status', { name: 'Total' })).toContainText('250 kcal');
  expect(await stored(page)).toHaveLength(1); // opening wrote nothing
  await dlg.getByRole('button', { name: 'Log', exact: true }).click();
  await expect(dlg.getByRole('status')).toContainText('Logged Cereal with Milk, 2 foods.');
  const all = await stored(page);
  expect(all).toHaveLength(1);
  expect(all[0]).toMatchObject({ n: 'Cereal with Milk', kcal: 250, p: 11 });
  expect(all[0].parts.map(x => x.n)).toEqual(['Cereal', 'Milk']);
});

test('closing the sheet without Log leaves the single entry alone', async ({ page }) => {
  await page.goto('/');
  await seed(page);
  await logCereal(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  const all = await stored(page);
  expect(all.map(e => e.n)).toEqual(['Cereal']);
  expect(all[0].parts).toBeUndefined();
});

test('Undo puts the single entry back and removes the combined one', async ({ page }) => {
  await page.goto('/');
  await seed(page);
  await logCereal(page);
  const dlg = page.getByRole('dialog');
  await dlg.getByRole('button', { name: 'More Milk' }).click();
  await dlg.getByRole('button', { name: 'Log', exact: true }).click();
  expect((await stored(page)).map(e => e.n)).toEqual(['Cereal with Milk']);
  await dlg.getByRole('button', { name: 'Undo' }).click();
  await expect(dlg.getByRole('status')).toContainText('Put back');
  const all = await stored(page);
  expect(all.map(e => e.n)).toEqual(['Cereal']);
  expect(all[0].parts).toBeUndefined();
});

test('the sheet after Log has no accessibility violations, focus lands on Done, and Undo and Done are 44 px on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await seed(page);
  await logCereal(page);
  const dlg = page.getByRole('dialog');
  await dlg.getByRole('button', { name: 'Log', exact: true }).click();
  await expect(dlg.getByRole('status')).toContainText('Logged Cereal with Milk');
  await expect(dlg.getByRole('button', { name: 'Done' })).toBeFocused();
  expect((await new AxeBuilder({ page }).include('[role="dialog"]').analyze()).violations).toEqual([]);
  for (const name of ['Undo', 'Done']) expect((await dlg.getByRole('button', { name }).boundingBox()).height).toBeGreaterThanOrEqual(43.5);
});
