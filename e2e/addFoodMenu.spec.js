import { test, expect } from './fixtures.js';
import { openAdd, openNutrition, todayCol } from './nutritionBoardHelpers.js';

// Brief add-food-menu: three ways on today and earlier days, the rest under More, and Find food lists recent foods before any typing. Which way goes where and what the list holds are node tests
// (nutritionBoard.test.ts, dietRecent.test.ts); this covers the wiring: the fold, the list under the box and a tap logging. The fixed clock is Thursday 2026-09-24.
const ways = sheet => sheet.locator('.nb-menu .btn b');
const more = sheet => sheet.getByRole('button', { name: /^More/ });
const seed = async (page, items) => { await page.evaluate(l => localStorage.setItem('ironlog:recipes/main', JSON.stringify({ schema: 1, items: l })), items); await page.reload(); };
const chili = { id: 'chili', n: 'Chili', cat: 'other', ing: [{ n: 'x' }], steps: ['Cook.'], kcal: 300, p: 12, fav: true };

test('today and an earlier day show three ways and a closed More that holds the rest', async ({ page }) => {
  await openNutrition(page);
  for (const pick of [null, 'Wed 23']) {
    if (pick) await page.getByRole('button', { name: new RegExp(`^${pick}`) }).first().click();
    const sheet = await openAdd(page);
    await expect(ways(sheet)).toHaveText(['Find food', 'Scan and log', 'One-off food', 'More']);
    await expect(more(sheet)).toHaveAttribute('aria-expanded', 'false');
    await more(sheet).click();
    await expect(more(sheet)).toHaveAttribute('aria-expanded', 'true');
    await expect(ways(sheet)).toHaveText(['Find food', 'Scan and log', 'One-off food', 'More', 'Saved meals', 'Recipes', 'Combine foods', 'Copy yesterday']);
    await sheet.getByRole('button', { name: /^Recipes/ }).click();
    await sheet.getByRole('button', { name: 'Back to ways of adding' }).click();
    await expect(more(sheet)).toHaveAttribute('aria-expanded', 'false');
    await sheet.getByRole('button', { name: 'Done' }).click();
  }
});

test('a day ahead is as before: two groups and no More', async ({ page }) => {
  await openNutrition(page);
  await page.getByRole('button', { name: /^Fri 25/ }).first().click();
  const sheet = await openAdd(page);
  await expect(sheet.getByRole('heading', { level: 3 })).toHaveText(['From what you have', 'Whole days and meals']);
  await expect(ways(sheet)).toHaveText(['Recipes', 'Saved meals']);
});

test('Find food lists a favorite before any typing, a tap logs it, and typing replaces the list', async ({ page }) => {
  await openNutrition(page);
  await seed(page, [chili]);
  await openNutrition(page);
  const sheet = await openAdd(page, 'Find food');
  const recent = sheet.getByRole('list', { name: 'Recent and favorites' });
  await recent.getByRole('button', { name: 'Chili, favorite' }).click();
  await expect(sheet.getByRole('status').last()).toContainText('Logged Chili');
  await sheet.getByLabel('Search your past meals and recipes').fill('zzz');
  await expect(recent).toHaveCount(0);
  await sheet.getByRole('button', { name: 'Done' }).click();
  await expect(todayCol(page)).toContainText('Chili');
});

test('with no history Find food says nothing is there yet', async ({ page }) => {
  await openNutrition(page);
  await seed(page, []);
  await openNutrition(page);
  const sheet = await openAdd(page, 'Find food');
  await expect(sheet).toContainText('Nothing here yet.');
});
