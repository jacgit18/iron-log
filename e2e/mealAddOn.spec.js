import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';
import { openNutrition, todayCol } from './nutritionBoardHelpers.js';

// Brief meal-addon: Add a food on a logged row or a ticked planned card opens Combine foods on that entry; Save writes it in place with its parts; Undo puts the single entry back.
// The seed line, the name rule and the stale check are node tests (src/lib/addOn.test.ts, dietSlice.test.ts); this covers the wiring. The fixed clock is Thursday 2026-09-24.
const mk = (id, n, kcal, p, extra = {}) => ({ id, n, cat: 'carbs', ing: [{ n: 'x' }], steps: ['Cook.'], kcal, p, unit: 'cup', ...extra });
const RECIPES = [mk('cereal', 'Cereal', 150, 3), mk('milk', 'Milk', 100, 8)];
const seed = async (page, { entries = [], plan, recipes = RECIPES } = {}) => {
  await page.evaluate(({ r, e, p }) => {
    localStorage.setItem('ironlog:recipes/main', JSON.stringify({ schema: 1, items: r }));
    localStorage.setItem('ironlog:diet/main', JSON.stringify({ schema: 1, items: e }));
    if (p) { const c = JSON.parse(localStorage.getItem('ironlog:config/main') || '{}'); localStorage.setItem('ironlog:config/main', JSON.stringify({ ...c, diet: { plan: p } })); }
  }, { r: recipes, e: entries, p: plan });
  await page.reload();
};
const ENTRY = { id: 'e1', d: '2026-09-24', n: 'Cereal', kcal: 150, p: 3, from: 'cereal', x: 1, s: 'breakfast' };
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('ironlog:diet/main') || '{}').items || []);
const dlg = page => page.getByRole('dialog');
const openRow = async (page, name) => { await openNutrition(page); await todayCol(page).locator('.nb-eatrow', { hasText: name }).click(); };

test('Add a food on a single row opens Combine foods on it; Save keeps one entry in place with two parts; Edit reopens both', async ({ page }) => {
  await page.goto('/');
  await seed(page, { entries: [{ ...ENTRY, id: 'a', n: 'Toast', from: undefined, s: 'breakfast' }, ENTRY] });
  await openRow(page, 'Cereal');
  await dlg(page).getByRole('button', { name: 'Add a food' }).click();
  await expect(dlg(page).getByRole('heading', { name: 'Add to Cereal' })).toBeVisible();
  await expect(dlg(page).getByLabel('Search your foods')).toBeFocused();
  await expect(dlg(page).getByRole('status', { name: 'Total' })).toContainText('150 kcal');
  await dlg(page).getByRole('button', { name: 'Add Milk' }).click();
  await expect(dlg(page).getByLabel('Name')).toHaveValue('Cereal with Milk');
  expect(await stored(page)).toHaveLength(2); // opening and picking wrote nothing
  await dlg(page).getByRole('button', { name: 'Save changes' }).click();
  await expect(dlg(page)).toHaveCount(0);
  const all = await stored(page);
  expect(all.map(e => e.id)).toEqual(['a', 'e1']); // same id, same place, same count
  expect(all[1]).toMatchObject({ n: 'Cereal with Milk', kcal: 250, p: 11, s: 'breakfast' });
  expect(all[1].parts.map(x => x.n)).toEqual(['Cereal', 'Milk']);
  await todayCol(page).locator('.nb-eatrow', { hasText: 'Cereal with Milk' }).click();
  await dlg(page).getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(dlg(page).getByRole('list', { name: 'Foods in this meal' })).toContainText('Milk');
});

test('Undo puts the single entry back; closing without Save changes nothing', async ({ page }) => {
  await page.goto('/');
  await seed(page, { entries: [ENTRY] });
  await openRow(page, 'Cereal');
  await dlg(page).getByRole('button', { name: 'Add a food' }).click();
  await dlg(page).getByRole('button', { name: 'Add Milk' }).click();
  await dlg(page).getByRole('button', { name: 'Cancel' }).click();
  expect((await stored(page))[0].parts).toBeUndefined();
  await openRow(page, 'Cereal');
  await dlg(page).getByRole('button', { name: 'Add a food' }).click();
  await dlg(page).getByRole('button', { name: 'Add Milk' }).click();
  await dlg(page).getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Added Milk to Cereal.')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  const all = await stored(page);
  expect(all).toHaveLength(1);
  expect(all[0]).toMatchObject({ id: 'e1', n: 'Cereal', kcal: 150, p: 3, x: 1, from: 'cereal' });
  expect(all[0].parts).toBeUndefined();
});

test('a combined row has Add a food too; one already at 10 foods has none', async ({ page }) => {
  await page.goto('/');
  const parts = [{ n: 'Cereal', from: 'cereal', q: 1, u: 'cup', kcal: 150, p: 3 }, { n: 'Honey', q: 1, kcal: 60, p: 0 }];
  await seed(page, { entries: [{ ...ENTRY, id: 'c', n: 'Cereal with Honey', kcal: 210, p: 3, from: undefined, x: undefined, parts }, { ...ENTRY, id: 'big', n: 'Big', from: undefined, x: undefined, kcal: 100, p: 0, parts: Array.from({ length: 10 }, (_, i) => ({ n: `F${i}`, q: 1, kcal: 10, p: 0 })) }] });
  await openRow(page, 'Cereal with Honey');
  await dlg(page).getByRole('button', { name: 'Add a food' }).click();
  await expect(dlg(page).getByRole('heading', { name: 'Edit Cereal with Honey' })).toBeVisible();
  await dlg(page).getByRole('button', { name: 'Add Milk' }).click();
  await dlg(page).getByRole('button', { name: 'Save changes' }).click();
  expect((await stored(page)).find(e => e.id === 'c').parts).toHaveLength(3);
  await openRow(page, 'Big');
  await expect(dlg(page).getByRole('button', { name: 'Add a food' })).toHaveCount(0);
});

test('a ticked planned card gets Add a food and stays ticked; an unticked one has none', async ({ page }) => {
  await page.goto('/');
  await seed(page, { plan: { '2026-09-24': [{ k: 'r', id: 'cereal', s: 'breakfast', p: true }] } });
  await openNutrition(page);
  const col = todayCol(page);
  await col.locator('.wb-card', { hasText: 'Cereal' }).click();
  await expect(col.getByRole('button', { name: 'Add a food to Cereal' })).toHaveCount(0);
  await col.locator('.wb-card', { hasText: 'Cereal' }).click(); // folds it again
  await col.getByRole('checkbox', { name: 'Check Cereal as eaten' }).click();
  await col.locator('.wb-card', { hasText: 'Cereal' }).click();
  await col.getByRole('button', { name: 'Add a food to Cereal' }).click();
  await dlg(page).getByRole('button', { name: 'Add Milk' }).click();
  await dlg(page).getByRole('button', { name: 'Save changes' }).click();
  await expect(col.getByRole('checkbox', { name: 'Uncheck Cereal as eaten' })).toBeVisible();
  expect((await stored(page))[0].parts).toHaveLength(2);
  await expect(col.locator('.wb-card', { hasText: 'Cereal' })).toContainText('250 kcal'); // the card follows its entry, not the recipe
  await expect(col.locator('.wb-card', { hasText: 'Cereal' })).toContainText('2 foods');
  await col.getByRole('checkbox', { name: 'Uncheck Cereal as eaten' }).click();
  expect(await stored(page)).toHaveLength(0); // unticking still removes the combined entry
});

test('the sheet has no accessibility violations and its buttons are 44 px on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await seed(page, { entries: [ENTRY] });
  await openRow(page, 'Cereal');
  expect((await dlg(page).getByRole('button', { name: 'Add a food' }).boundingBox()).height).toBeGreaterThanOrEqual(43.5);
  await dlg(page).getByRole('button', { name: 'Add a food' }).click();
  await expect(dlg(page).getByRole('heading', { name: 'Add to Cereal' })).toBeVisible();
  expect((await new AxeBuilder({ page }).include('[role="dialog"]').analyze()).violations).toEqual([]);
});
