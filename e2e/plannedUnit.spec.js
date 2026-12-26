import { test, expect } from './fixtures.js';
import { closeSheet, openAdd, openNutrition } from './nutritionBoardHelpers.js';

// Brief planned-card-unit-and-usual: a food added from the Add food sheet is planned at its usual amount, and a planned card reads in the food's unit ("Rice cube · 2 cubes").
// The text and the start amount are node tests (src/lib/plannedAmount.test.ts, dietSlice.test.ts); this covers the wiring. The fixed clock is Thursday 2026-09-24.
const TODAY = '2026-09-24', TOMORROW = '2026-09-25', DAY3 = '2026-09-26';
const mk = (id, n, extra = {}) => ({ id, n, cat: 'ready', ing: [], steps: [], kcal: 200, p: 8, ...extra });
const FOODS = [mk('rice', 'Rice cube', { usual: 2, unit: 'cube' }), mk('beef', 'Beef cube', { usual: 1, unit: 'cube' }), mk('plain', 'Plain bar', {}), mk('egg', 'Egg two', { usual: 2 })];
const seed = async (page, plan) => {
  await page.evaluate(([r, p]) => {
    localStorage.setItem('ironlog:recipes/main', JSON.stringify({ schema: 1, items: r }));
    if (p) { const c = JSON.parse(localStorage.getItem('ironlog:config/main') || '{}'); localStorage.setItem('ironlog:config/main', JSON.stringify({ ...c, diet: { plan: p } })); }
  }, [FOODS, plan]);
  await page.reload();
  await openNutrition(page);
};
const col = (page, day) => page.locator(`.nb-col[data-day="${day}"]`);
const planned = async (page, day, name, scope) => {
  await col(page, day).locator('.nb-dayname').click();
  const s = await openAdd(page, 'Recipes');
  await s.getByRole('group', { name: 'Which meal' }).getByRole('button', { name: 'Dinner', exact: true }).click();
  if (scope) await s.getByRole('group', { name: 'Add to' }).getByRole('button', { name: scope }).click();
  await s.getByLabel('Find a recipe').fill(name);
  return s;
};
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('ironlog:config/main') || '{}').diet?.plan || {});

test('Add food plans a unit food at its usual amount and the card reads in the unit', async ({ page }) => {
  await seed(page);
  const s = await planned(page, TOMORROW, 'Rice cube');
  await s.getByRole('button', { name: 'Plan Rice cube for Dinner' }).click();
  await closeSheet(page);
  await expect(col(page, TOMORROW).locator('.wb-card', { hasText: 'Rice cube' }).locator('.wb-ct')).toContainText('Rice cube · 2 cubes');
  expect((await stored(page))[TOMORROW][0]).toMatchObject({ id: 'rice', x: 2 });
});

test('a usual of 1 reads "1 cube"; no usual reads as before (nothing at 1)', async ({ page }) => {
  await seed(page);
  let s = await planned(page, TOMORROW, 'Beef cube');
  await s.getByRole('button', { name: 'Plan Beef cube for Dinner' }).click();
  await s.getByLabel('Find a recipe').fill('Plain bar');
  await s.getByRole('button', { name: 'Plan Plain bar for Dinner' }).click();
  await closeSheet(page);
  await expect(col(page, TOMORROW).locator('.wb-card', { hasText: 'Beef cube' }).locator('.wb-ct')).toContainText('Beef cube · 1 cube');
  const plain = col(page, TOMORROW).locator('.wb-card', { hasText: 'Plain bar' }).locator('.wb-ct');
  await expect(plain).toContainText('Plain bar');
  await expect(plain).not.toContainText(/[·×]/);
  expect((await stored(page))[TOMORROW].find(i => i.id === 'plain')).not.toHaveProperty('x');
});

test('a usual with no unit plans at the usual and reads "× 2" as before', async ({ page }) => {
  await seed(page);
  const s = await planned(page, TOMORROW, 'Egg two');
  await s.getByRole('button', { name: 'Plan Egg two for Dinner' }).click();
  await closeSheet(page);
  await expect(col(page, TOMORROW).locator('.wb-card', { hasText: 'Egg two' }).locator('.wb-ct')).toContainText('Egg two × 2');
});

test('This day on and Pick days plan at the usual amount on every day', async ({ page }) => {
  await seed(page);
  let s = await planned(page, TOMORROW, 'Rice cube', 'This day on');
  await s.getByRole('button', { name: 'Plan Rice cube for Dinner' }).click();
  await expect(col(page, DAY3).locator('.wb-card', { hasText: 'Rice cube' }).locator('.wb-ct')).toContainText('Rice cube · 2 cubes');
  await s.getByRole('group', { name: 'Add to' }).getByRole('button', { name: 'Pick days' }).click();
  await s.getByLabel('Find a recipe').fill('Beef cube');
  const g = s.getByRole('group', { name: 'Pick days' });
  await g.getByRole('button', { name: 'Fri 25', exact: true }).click();
  await g.getByRole('button', { name: 'Sat 26', exact: true }).click();
  await s.getByRole('button', { name: 'Plan Beef cube for Dinner' }).click();
  await closeSheet(page);
  await expect(col(page, TOMORROW).locator('.wb-card', { hasText: 'Beef cube' }).locator('.wb-ct')).toContainText('Beef cube · 1 cube');
  await expect(col(page, DAY3).locator('.wb-card', { hasText: 'Beef cube' }).locator('.wb-ct')).toContainText('Beef cube · 1 cube');
});

test('Less and More step in halves and the words follow; a plan saved before this change reads back', async ({ page }) => {
  await seed(page, { [TOMORROW]: [{ k: 'r', id: 'rice', s: 'dinner', p: true }, { k: 'r', id: 'egg', s: 'lunch', x: 3, p: true }] });
  const card = col(page, TOMORROW).locator('.wb-card', { hasText: 'Rice cube' });
  await expect(card.locator('.wb-ct')).toContainText('Rice cube · 1 cube'); // no x stored: one cube
  await expect(col(page, TOMORROW).locator('.wb-card', { hasText: 'Egg two' }).locator('.wb-ct')).toContainText('Egg two × 3');
  await card.click();
  await col(page, TOMORROW).getByRole('button', { name: 'More Rice cube', exact: true }).click();
  await expect(card.locator('.wb-ct')).toContainText('Rice cube · 1.5 cubes');
  await col(page, TOMORROW).getByRole('button', { name: 'More Rice cube', exact: true }).click();
  await expect(card.locator('.wb-ct')).toContainText('Rice cube · 2 cubes');
  await col(page, TOMORROW).getByRole('button', { name: 'Less Rice cube', exact: true }).click();
  await col(page, TOMORROW).getByRole('button', { name: 'Less Rice cube', exact: true }).click();
  await col(page, TOMORROW).getByRole('button', { name: 'Less Rice cube', exact: true }).click();
  await expect(card.locator('.wb-ct')).toContainText('Rice cube · 0.5 cubes');
});

test('ticking a planned card logs the count it showed and the ticked card reads the same words', async ({ page }) => {
  await seed(page, { [TODAY]: [{ k: 'r', id: 'rice', s: 'dinner', x: 2, p: true }] });
  const card = col(page, TODAY).locator('.wb-card', { hasText: 'Rice cube' });
  await expect(card.locator('.wb-ct')).toContainText('Rice cube · 2 cubes');
  await page.getByRole('checkbox', { name: 'Check Rice cube as eaten' }).click();
  await expect(col(page, TODAY).getByText('2 cubes', { exact: false }).first()).toBeVisible();
  const entries = await page.evaluate(() => JSON.parse(localStorage.getItem('ironlog:diet/main') || '{}').items || []);
  expect(entries).toHaveLength(1);
  expect(entries[0]).toMatchObject({ from: 'rice', x: 2, kcal: 400 });
});
