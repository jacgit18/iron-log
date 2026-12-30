import { test, expect } from './fixtures.js';
import { openNutrition, todayCol } from './nutritionBoardHelpers.js';

// Brief meal-composer: Combine foods from a meal's Add button. The maths, the name rule and the entry shape are node tests (src/lib/plateTotals.test.ts); this covers the wiring:
// open from Add food, pick foods, Less and More, one live total, Log, the row, Edit reopening the sheet, no Less and More on the row, Save as a meal, and a plate with no protein. The fixed clock is Thursday 2026-09-24.
const RECIPES = [
  { id: 'bread', n: 'Bread', cat: 'ready', type: 'ingredient', ing: [], steps: [], kcal: 80, p: 3, c: 15, f: 1, unit: 'slice', usual: 2 },
  { id: 'turkey', n: 'Turkey', cat: 'ready', type: 'ingredient', ing: [], steps: [], kcal: 60, p: 12, c: 0, f: 1 },
  { id: 'mayo', n: 'Mayo', cat: 'sauces', ing: [], steps: [], kcal: 90, p: 0, c: 0, f: 10 },
  { id: 'jam', n: 'Jam', cat: 'ready', type: 'ingredient', ing: [], steps: [], kcal: 50, p: 0, c: 13, f: 0 },
  { id: 'plain', n: 'Plain', cat: 'ready', type: 'ingredient', ing: [], steps: [] },
];
const seed = async (page, recipes = RECIPES) => { await page.evaluate(r => localStorage.setItem('ironlog:recipes/main', JSON.stringify({ schema: 1, items: r })), recipes); await page.reload(); };
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('ironlog:diet/main') || '{}').items || []);
const sheet = page => page.getByRole('dialog');
const openCombine = async (page, meal = 'Lunch') => {
  await openNutrition(page);
  await todayCol(page).getByRole('button', { name: `Add to ${meal}` }).click();
  await sheet(page).getByRole('button', { name: /^Combine foods/ }).click();
  await expect(sheet(page).getByRole('heading', { name: 'Combine foods' })).toBeVisible();
};
const addFood = (page, n) => sheet(page).getByRole('button', { name: `Add ${n}`, exact: true }).click();

test('combine foods, set amounts, one live total, Log to Lunch writes one entry that keeps its parts', async ({ page }) => {
  await page.goto('/');
  await seed(page);
  await openCombine(page);
  await expect(sheet(page).getByText('Needs numbers')).toBeVisible(); // Plain has none
  await addFood(page, 'Bread');
  await addFood(page, 'Turkey');
  await expect(sheet(page).getByRole('status', { name: 'Total' })).toContainText('220 kcal'); // bread at its usual 2 slices + 1 turkey
  await sheet(page).getByRole('button', { name: 'More Turkey' }).click();
  await expect(sheet(page).getByRole('status', { name: 'Total' })).toContainText('250 kcal');
  await sheet(page).getByRole('button', { name: 'Less Turkey' }).click();
  await expect(sheet(page).getByLabel('Name')).toHaveValue('Bread with Turkey');
  await sheet(page).getByRole('button', { name: 'Log to Lunch' }).click();
  await expect(sheet(page)).toHaveCount(0);
  const all = await stored(page);
  expect(all).toHaveLength(1);
  expect(all[0]).toMatchObject({ d: '2026-09-24', n: 'Bread with Turkey', s: 'lunch', kcal: 220, p: 18 });
  expect(all[0].parts.map(x => [x.n, x.q, x.kcal])).toEqual([['Bread', 2, 160], ['Turkey', 1, 60]]);
  const row = todayCol(page).locator('.nb-eatrow', { hasText: 'Bread with Turkey' });
  await expect(row).toContainText('2 foods');
  await expect(todayCol(page).getByRole('button', { name: 'Less Bread with Turkey' })).toHaveCount(0); // no Less and More on a combined row
  await page.getByRole('button', { name: 'Undo' }).click();
  expect(await stored(page)).toHaveLength(0);
});

test('Edit on a combined row reopens Combine foods with its foods; saving rewrites the totals and parts', async ({ page }) => {
  await page.goto('/');
  await seed(page);
  await openCombine(page);
  await addFood(page, 'Bread');
  await addFood(page, 'Turkey');
  await sheet(page).getByRole('button', { name: 'Log to Lunch' }).click();
  await todayCol(page).locator('.nb-eatrow', { hasText: 'Bread with Turkey' }).click();
  await expect(sheet(page).getByRole('list', { name: 'Foods, as you ate them' })).toContainText('Bread');
  await sheet(page).getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(sheet(page).getByRole('heading', { name: 'Edit Bread with Turkey' })).toBeVisible();
  await sheet(page).getByRole('button', { name: 'Remove Turkey' }).click();
  await sheet(page).getByRole('button', { name: 'Save changes' }).click();
  await expect(sheet(page)).toHaveCount(0);
  const e = (await stored(page))[0];
  expect(e).toMatchObject({ kcal: 160, p: 6 });
  expect(e.parts).toHaveLength(1);
});

test('Save as a meal adds a Recipes meal that links its foods; a plate with no protein logs fine', async ({ page }) => {
  await page.goto('/');
  await seed(page);
  await openCombine(page);
  await addFood(page, 'Jam');
  await expect(sheet(page).getByRole('button', { name: 'Log to Lunch' })).toBeEnabled(); // 0 protein, no carb or veg rule
  await addFood(page, 'Bread');
  await sheet(page).getByRole('button', { name: 'Save as a meal' }).click();
  await expect(sheet(page).getByRole('status').filter({ hasText: 'as a meal in Recipes' })).toBeVisible();
  const recipes = await page.evaluate(() => JSON.parse(localStorage.getItem('ironlog:recipes/main') || '{}').items);
  const made = recipes.find(r => r.n === 'Jam with Bread');
  expect(made.ing.map(i => [i.rid, i.q])).toEqual([['jam', 1], ['bread', 2]]);
  await sheet(page).getByRole('button', { name: 'Log to Lunch' }).click();
  expect((await stored(page))[0]).toMatchObject({ n: 'Jam with Bread', p: 6 });
});

test('with no saved foods the sheet says so and points to Foods', async ({ page }) => {
  await page.goto('/');
  await seed(page, []);
  await openCombine(page);
  await expect(sheet(page).getByText('You have no saved foods yet.')).toBeVisible();
  await expect(sheet(page).getByRole('button', { name: 'Add a food in Foods' })).toBeVisible();
  await expect(sheet(page).getByRole('button', { name: /^Log/ })).toBeDisabled();
});
