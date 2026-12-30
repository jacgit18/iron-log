import { test, expect } from './fixtures.js';
import { photo } from './receiptHelpers.js';

// Brief receipt-tidy-names. The rules (what counts as untidy, the plan, the store action with its Foods and Undo) are node tests (src/lib/tidyNames.test.ts,
// src/store/tidyGroceryNames.test.ts). This covers what they cannot: the live count on Groceries, the sheet, Save names through the real store, the one Undo, Looks fine
// surviving a reload on this device, the leave prompt, and the row still being there after leaving the screen.
const item = (id, n, alias, over = {}) => ({ id, n, store: 'Anywhere', qty: 1, cents: null, every: true, out: false, aliases: [alias], tidy: 'receipt', ...over });
const food = (id, n, home) => ({ id, n, cat: 'ready', home, fromGroc: true, ing: [], steps: [] });
const seed = async page => {
  await page.evaluate(([items, foods]) => {
    localStorage.setItem('ironlog:grocery/main', JSON.stringify({ stores: ['Anywhere'], items }));
    localStorage.setItem('ironlog:recipes/main', JSON.stringify({ schema: 1, items: foods }));
  }, [
    [item('soda', 'Zevia soda 12pk', 'ZEVIA SODA 12PK'), item('oil', 'Ks extra virgin ol 2l', 'KS EXTRA VIRGIN OL 2L'), item('egg', 'Eggs lrg 5 dz', 'EGGS LRG 5 DZ'), item('milk', 'Milk', 'MILK GAL', { tidy: undefined }), { id: 'rice', n: 'Rice', store: 'Anywhere', qty: 1, cents: null, every: true, out: false }],
    [food('g-soda', 'Zevia soda 12pk', 'soda'), food('g-oil', 'Ks extra virgin ol 2l', 'oil'), food('g-egg', 'Eggs lrg 5 dz', 'egg')],
  ]);
  await page.reload();
  await page.click('#tab-daily'); await page.click('#daily-grocery'); await page.click('#groc-view-shopping');
};
const foods = page => page.evaluate(() => JSON.parse(localStorage.getItem('ironlog:recipes/main') || '{}').items.map(r => r.n));

test('the row counts untidy items, Save names renames them and their Foods, and one Undo puts it all back', async ({ page }) => {
  await seed(page);
  await expect(page.locator('#groc-tidy')).toContainText('Tidy names (3)'); // Milk was named by the person, Rice has none
  await page.click('#groc-tidy-open');
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('heading', { name: 'Tidy names' })).toBeVisible();
  await expect(sheet.getByText('From the receipt: ZEVIA SODA 12PK')).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Save 0 names' })).toBeDisabled();
  await sheet.getByLabel('Name for Zevia soda 12pk').fill('Zevia Soda');
  await sheet.getByLabel('Name for Ks extra virgin ol 2l').fill('Olive oil');
  await sheet.getByRole('button', { name: 'Save 2 names' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('#groc-tidy')).toContainText('Tidy names (1)');
  await expect(page.locator('.removednote')).toContainText('Renamed 2 items.');
  await expect.poll(() => foods(page)).toEqual(['Zevia Soda', 'Olive oil', 'Eggs lrg 5 dz']);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('#groc-tidy')).toContainText('Tidy names (3)');
  await expect.poll(() => foods(page)).toEqual(['Zevia soda 12pk', 'Ks extra virgin ol 2l', 'Eggs lrg 5 dz']);
});

test('a clashing name is refused for its row and the count of names to save leaves it out', async ({ page }) => {
  await seed(page);
  await page.click('#groc-tidy-open');
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Name for Zevia soda 12pk').fill('rice');
  await sheet.getByLabel('Name for Eggs lrg 5 dz').fill('Eggs');
  await expect(sheet.getByText('That item is already in this store’s list.')).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Save 1 name' })).toBeEnabled();
  await sheet.getByRole('button', { name: 'Save 1 name' }).click();
  await expect(sheet.getByText('Renamed 1 item. 1 name could not be saved.')).toBeVisible();
  await expect(sheet.getByLabel('Name for Zevia soda 12pk')).toHaveValue('rice');
});

test('Looks fine drops a row without renaming it, and stays dropped after a reload', async ({ page }) => {
  await seed(page);
  await page.click('#groc-tidy-open');
  await page.getByRole('dialog').getByRole('button', { name: 'Looks fine: Eggs lrg 5 dz' }).click();
  await expect(page.getByRole('dialog').getByLabel('Name for Eggs lrg 5 dz')).toHaveCount(0);
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('#groc-tidy')).toContainText('Tidy names (2)');
  await page.reload();
  await page.click('#tab-daily'); await page.click('#daily-grocery'); await page.click('#groc-view-shopping');
  await expect(page.locator('#groc-tidy')).toContainText('Tidy names (2)');
  await expect.poll(() => foods(page)).toContain('Eggs lrg 5 dz');
});

test('closing with typed names asks first; leaving the screen keeps the row', async ({ page }) => {
  await seed(page);
  await page.click('#groc-tidy-open');
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Name for Zevia soda 12pk').fill('Zevia Soda');
  await page.keyboard.press('Escape');
  await expect(sheet.getByText('Leave Tidy names?')).toBeVisible();
  await sheet.getByRole('button', { name: 'Keep editing' }).click();
  await expect(sheet.getByLabel('Name for Zevia soda 12pk')).toHaveValue('Zevia Soda');
  await sheet.getByRole('button', { name: 'Close' }).click();
  await sheet.getByRole('button', { name: 'Discard' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('#groc-tidy')).toContainText('Tidy names (3)'); // nothing was saved
  await page.click('#tab-progress'); await page.click('#tab-daily');
  await expect(page.locator('#groc-tidy')).toContainText('Tidy names (3)');
});

test('an item a receipt makes is listed after Apply, from the notice button; an item the person named is not', async ({ page }) => {
  await page.click('#tab-daily'); await page.click('#daily-grocery'); await page.click('#groc-view-shopping');
  await page.route('**/api/scan/receipt', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, result: { kind: 'ok', receipt: { store: "BJ'S", date: '2026-09-24', taxCents: 0, totalCents: 1700, lines: [
    { text: 'ZEVIA SODA 12PK', qty: 1, grossCents: 800, discountCents: 0, matchId: null },
    { text: 'BANANAS', qty: 1, grossCents: 900, discountCents: 0, matchId: null },
  ] } } }) }));
  await page.getByLabel('Receipt photo').setInputFiles(photo);
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Add this store to your stores').uncheck();
  await sheet.getByRole('button', { name: 'Add to list: ZEVIA SODA 12PK' }).click();
  await sheet.locator('#rc-new-add').click();
  await sheet.getByRole('button', { name: 'Add to list: BANANAS' }).click();
  await sheet.locator('#rc-new-name').fill('My bananas'); // the person names this one
  await sheet.locator('#rc-new-add').click();
  await sheet.getByRole('button', { name: 'Apply 2 items' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('#groc-tidy')).toContainText('Tidy names (1)');
  await page.locator('.notice').getByRole('button', { name: 'Tidy names' }).click();
  await expect(page.getByRole('dialog').getByLabel('Name for Zevia soda 12pk')).toBeVisible();
  await expect(page.getByRole('dialog').getByLabel('Name for My bananas')).toHaveCount(0);
});
