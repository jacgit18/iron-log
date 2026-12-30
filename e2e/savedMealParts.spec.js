import { test, expect } from './fixtures.js';
import { openNutrition, todayCol } from './nutritionBoardHelpers.js';

// Brief saved-meal-parts: logging a saved meal (a Recipes meal made of linked foods) also keeps its parts. The maths (which lines, the portions, the totals check) are node tests
// (src/lib/mealParts.test.ts, dietSlice.test.ts); this covers the wiring a node test cannot: the Log button in Recipes, the row (no Less and More, "2 foods"), and Edit reopening Combine foods.
const FOODS = [
  { id: 'oats', n: 'Oat cereal', cat: 'ready', type: 'ingredient', ing: [], steps: [], kcal: 150, p: 5, c: 27, f: 3 },
  { id: 'milk', n: 'Whole milk', cat: 'ready', type: 'ingredient', ing: [], steps: [], kcal: 150, p: 8, c: 12, f: 8 },
];
const BOWL = { id: 'bowl', n: 'Cereal bowl', cat: 'breakfast', ing: [{ n: 'Oat cereal', rid: 'oats', q: 1 }, { n: 'Whole milk', rid: 'milk', q: 1 }], steps: [], kcal: 300, p: 13, c: 39, f: 11 };
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('ironlog:diet/main') || '{}').items || []);
const sheet = page => page.getByRole('dialog');
const seed = async (page, recipes) => { await page.evaluate(r => localStorage.setItem('ironlog:recipes/main', JSON.stringify({ schema: 1, items: r })), recipes); await page.reload(); };

test('a saved meal logged from Recipes keeps its parts; the row has no Less and More; Edit reopens Combine foods', async ({ page }) => {
  await page.goto('/');
  await seed(page, [...FOODS, BOWL]);
  await page.click('#tab-daily'); await page.click('#daily-recipes');
  await page.getByText('Cereal bowl', { exact: true }).first().click();
  await page.getByRole('button', { name: 'Log', exact: true }).click();
  await expect(page.getByText(/^Logged Cereal bowl/)).toBeVisible();
  const e = (await stored(page))[0];
  expect(e).toMatchObject({ n: 'Cereal bowl', kcal: 300, p: 13, from: 'bowl' });
  expect(e.parts.map(x => [x.n, x.q, x.kcal])).toEqual([['Oat cereal', 1, 150], ['Whole milk', 1, 150]]);
  await openNutrition(page);
  const row = todayCol(page).locator('.nb-eatrow', { hasText: 'Cereal bowl' });
  await expect(row).toContainText('2 foods');
  await expect(todayCol(page).getByRole('button', { name: 'Less Cereal bowl' })).toHaveCount(0);
  await row.click();
  await sheet(page).getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(sheet(page).getByRole('heading', { name: 'Edit Cereal bowl' })).toBeVisible();
  await sheet(page).getByRole('button', { name: 'Remove Whole milk' }).click();
  await sheet(page).getByRole('button', { name: 'Save changes' }).click();
  const after = (await stored(page))[0];
  expect(after).toMatchObject({ kcal: 150, p: 5 });
  expect(after.from).toBeUndefined(); // no longer the saved meal
  expect(after.parts).toHaveLength(1);
  expect(after.x).toBeUndefined();
});

test('a meal on its own numbers logs as before, with no parts', async ({ page }) => {
  await page.goto('/');
  await seed(page, [...FOODS, { ...BOWL, own: true, kcal: 280 }]);
  await page.click('#tab-daily'); await page.click('#daily-recipes');
  await page.getByText('Cereal bowl', { exact: true }).first().click();
  await page.getByRole('button', { name: 'Log', exact: true }).click();
  await expect(page.getByText(/^Logged Cereal bowl/)).toBeVisible();
  const e = (await stored(page))[0];
  expect(e).toMatchObject({ kcal: 280 });
  expect(e.parts).toBeUndefined();
});
