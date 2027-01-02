import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';
import { openAdd, openNutrition } from './nutritionBoardHelpers.js';

// Brief quiet-past-days. The summary line is a node test (pastSummary, src/lib/nutritionBoard.test.ts); this covers what only a browser shows: which columns fold at which width,
// Open day and Close day keeping focus, and the food flows on an opened day. The fixed clock is Thursday 2026-09-24.
const TUE = '2026-09-22', WED = '2026-09-23';
const col = (page, day) => page.locator(`.nb-col[data-day="${day}"]`);
const seed = async page => {
  await page.evaluate(d => localStorage.setItem('ironlog:diet/main', JSON.stringify({ schema: 1, items: [{ id: 'a', d, n: 'Pasta', kcal: 540, p: 42 }] })), TUE);
  await page.reload();
  await openNutrition(page);
};

test('a past day is its name, one summary line and Open day; today and the days ahead are whole', async ({ page }) => {
  await seed(page);
  await expect(col(page, TUE).locator('.nb-pastsum')).toHaveText('540 kcal · 42 g protein');
  await expect(col(page, WED).locator('.nb-pastsum')).toHaveText('No food logged');
  await expect(page.locator('.nb-openday')).toHaveCount(4); // Sunday to Wednesday
  for (const day of [TUE, WED]) await expect(col(page, day).locator('.nb-meters, .nb-eat, .nb-supps, .nb-hydration')).toHaveCount(0);
  for (const day of ['2026-09-24', '2026-09-25']) {
    await expect(col(page, day).locator('.nb-meters')).toBeVisible();
    await expect(col(page, day).locator('.nb-openday')).toHaveCount(0);
  }
});

test('Open day shows the whole column and Close day folds it, with focus staying on the button', async ({ page }) => {
  await seed(page);
  const button = col(page, TUE).locator('.nb-openday');
  await button.focus();
  const at = await button.boundingBox();
  await page.keyboard.press('Enter');
  await expect(button).toHaveText('Close day');
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(button).toBeFocused();
  for (const part of ['.nb-meters', '.nb-eat', '.nb-supps', '.nb-hydration']) await expect(col(page, TUE).locator(part)).toBeVisible();
  const { x, y } = await button.boundingBox();
  expect({ x, y }).toEqual({ x: at.x, y: at.y }); // it does not move out from under the pointer (the two labels differ in width)
  await expect(col(page, WED).locator('.nb-meters')).toHaveCount(0); // only that day
  await page.keyboard.press('Enter');
  await expect(button).toHaveText('Open day');
  await expect(button).toBeFocused();
  await expect(col(page, TUE).locator('.nb-meters')).toHaveCount(0);
});

test('the folded and opened board has no axe violations, light and dark', async ({ page }) => {
  test.slow(); // four axe passes over seven columns
  await seed(page);
  const axe = async () => (await new AxeBuilder({ page }).include('.nb-board').analyze()).violations;
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme });
    expect(await axe()).toEqual([]);
    await col(page, TUE).locator('.nb-openday').click();
    expect(await axe()).toEqual([]);
    await col(page, TUE).locator('.nb-openday').click();
  }
});

test('a tap on the name opens a past day, and so does adding food to it; a past week starts as seven summaries', async ({ page }) => {
  await seed(page);
  await col(page, WED).getByRole('button', { name: /^Wed 23/ }).click();
  await expect(col(page, WED).locator('.nb-meters')).toBeVisible();

  await page.getByRole('button', { name: 'Previous week', exact: true }).click();
  await expect(page.locator('.nb-pastsum')).toHaveCount(7);
  const sunday = col(page, '2026-09-13'); // the day picked on arrival, still folded
  await expect(sunday.locator('.nb-openday')).toHaveText('Open day');
  const sheet = await openAdd(page, 'One-off food');
  await sheet.getByLabel('Food', { exact: true }).fill('Toast');
  await sheet.getByLabel('Calories').fill('200');
  await sheet.getByLabel('Protein (g)').fill('8');
  await sheet.getByRole('button', { name: 'Add', exact: true }).click();
  await sheet.getByRole('button', { name: 'Done' }).click();
  await expect(sunday.locator('.nb-eat')).toContainText('Toast');
});

test('editing and deleting food on an opened past day work', async ({ page }) => {
  await seed(page);
  await col(page, TUE).getByRole('button', { name: 'Open day, Tue 22' }).click();
  await col(page, TUE).locator('.nb-eatrow').click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: 'Edit', exact: true }).click();
  await sheet.getByLabel('Calories').fill('600');
  await sheet.getByRole('button', { name: 'Save', exact: true }).click();
  await sheet.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(col(page, TUE).locator('.nb-eat')).toContainText('600');
  await col(page, TUE).locator('.nb-eatrow').click();
  const del = sheet.getByRole('button', { name: /Delete Pasta$/ });
  await del.click(); await del.click();
  await expect(col(page, TUE).locator('.nb-eat')).toHaveCount(0);
  await expect(col(page, TUE).locator('.nb-openday')).toHaveText('Close day'); // it stays open
});

for (const width of [390, 768, 1000, 1439]) {
  test(`at ${width}px a past day is not folded`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await seed(page);
    await page.locator('#nbdaytab-2026-09-22').click();
    await expect(col(page, TUE).locator('.nb-meters')).toBeVisible();
    await expect(page.locator('.nb-openday, .nb-pastsum')).toHaveCount(0);
  });
}
