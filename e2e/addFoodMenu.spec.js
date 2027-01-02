import { test, expect } from './fixtures.js';
import { openAdd, openNutrition, openWay, stubReader, todayCol } from './nutritionBoardHelpers.js';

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

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const photo = { name: 'barcode.png', mimeType: 'image/png', buffer: PNG };
// A scan from Find food closes the sheet and comes back to it with the product picked; the list is out of the way only while that pick is on screen.
test('after a scanned product is handed back, the recent list returns once the pick is gone', async ({ page }) => {
  await stubReader(page);
  await page.route('**/api/foods/barcode/*', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, hit: { id: 2, name: 'Almond milk', brand: 'Silk', kcal: 30, p: 1, c: 1, f: 2.5, serving: 240 } }) }));
  await page.reload();
  await openNutrition(page);
  await seed(page, [chili]);
  await openNutrition(page);
  const sheet = await openAdd(page, 'Find food');
  const recent = sheet.getByRole('list', { name: 'Recent and favorites' });
  await expect(recent).toBeVisible();
  await page.locator('#dt-scan-barcode').click();
  await page.getByLabel('Barcode photo').setInputFiles(photo);
  await expect(sheet.locator('#dt-find-log')).toBeVisible();
  await expect(recent).toHaveCount(0);
  await sheet.locator('#dt-find-log').click();
  await expect(sheet.getByRole('status').last()).toContainText('Logged');
  await expect(recent).toBeVisible();
  // The handed-back product is used once: opening Find food again does not bring it back.
  await sheet.getByRole('button', { name: 'Back to ways of adding' }).click();
  await openWay(sheet, 'Find food');
  await expect(recent).toBeVisible();
  await expect(sheet.locator('#dt-find-log')).toHaveCount(0);
});

test('back from a scan miss to photo the label, the recent list is under that button', async ({ page }) => {
  await stubReader(page);
  await page.route('**/api/foods/barcode/*', route => route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'no product has that barcode', why: 'not-found' }) }));
  await page.addInitScript(() => localStorage.setItem('ironlog:session/admin', 'true'));
  await page.reload();
  await openNutrition(page);
  await seed(page, [chili]);
  await openNutrition(page);
  const sheet = await openAdd(page, 'Find food');
  await page.locator('#dt-scan-barcode').click();
  await page.getByLabel('Barcode photo').setInputFiles(photo);
  await page.getByRole('button', { name: 'Photo the label' }).click();
  const button = sheet.locator('#dt-label-photo');
  await expect(button).toBeVisible();
  const recent = sheet.getByRole('list', { name: 'Recent and favorites' });
  await expect(recent).toBeVisible();
  expect((await recent.boundingBox()).y).toBeGreaterThan((await button.boundingBox()).y);
});
