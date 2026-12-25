import { test, expect } from './fixtures.js';
import { photo } from './receiptHelpers.js';

// Not a food (brief grocery-not-food). The rules (the flag, the Food skip, the sweep memory, Undo, the word list) are node tests (foodFromItem.test.ts, newFromGroceries.test.ts,
// groceryFoodSlice.test.ts, nonFoodGuess.test.ts, groceryReceipt.test.ts). This covers the wiring a node test cannot: the button on a waiting row and its Undo, the Edit row box
// leaving the sweep, and the receipt form's tick arriving pre-ticked and keeping the soap out of Foods. The scan route is stubbed: no photo leaves the test.
const foods = page => page.click('#daily-recipes');
const addItem = async (page, name) => {
  await page.click('#tab-daily'); await page.click('#daily-grocery');
  await page.click('#groc-view-inventory');
  await page.click('#groc-tile-add');
  await page.fill('#groc-name', name); await page.click('#groc-add');
  await page.click('#groc-done');
};

test('Not a food on a waiting row takes the Food back, and Undo brings it back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await addItem(page, 'Dish soap');
  await foods(page);
  await page.click('#recipes-group-store');
  await page.locator('#nfg-pill').click();
  await page.getByLabel('Not a food: Dish soap').click();
  await expect(page.getByText('Dish soap is not a food now. Its Food is gone.')).toBeVisible();
  await expect(page.locator('#nfg-pill')).toHaveCount(0);
  await page.click('#nfg-undo');
  await expect(page.locator('#nfg-pill')).toContainText('1 new from groceries');
  await expect(page.getByText('is not a food now')).toHaveCount(0);
});

test('the Not a food box in the Edit row also takes back a Food that still waits', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await addItem(page, 'Dish soap');
  await page.click('#daily-grocery');
  await page.click('#groc-view-inventory');
  await page.click('#groc-edit');
  await page.getByRole('button', { name: 'Expand Dish soap' }).click();
  await page.getByRole('checkbox', { name: /^Not a food/ }).check();
  await page.click('#tab-daily'); await foods(page);
  await page.click('#recipes-group-store');
  await expect(page.locator('#nfg-pill')).toHaveCount(0);
});

test('the Not a food box in the Edit row takes the item out of the sweep', async ({ page }) => {
  await page.addInitScript(() => { if (localStorage.getItem('ironlog:grocery/main') === null) localStorage.setItem('ironlog:grocery/main', JSON.stringify({ stores: [''], items: [{ id: 'old-1', n: 'Batteries', store: '', qty: 1, cents: null, every: true, out: false }] })); });
  await page.reload();
  await page.click('#tab-daily'); await foods(page);
  await page.click('#recipes-group-store');
  await expect(page.locator('#nfg-pill')).toContainText('1 list item has no Food');
  await page.click('#daily-grocery');
  await page.click('#groc-view-inventory');
  await page.click('#groc-edit');
  await page.getByRole('button', { name: 'Expand Batteries' }).click();
  const box = page.getByRole('checkbox', { name: /^Not a food/ });
  await expect(box).not.toBeChecked();
  await box.check();
  await expect(box).toBeChecked();
  await page.click('#groc-edit');
  await foods(page);
  await page.click('#recipes-group-store');
  await expect(page.locator('#nfg-pill')).toHaveCount(0);
});

test('a receipt line that looks like soap opens its Add to list form with Not a food ticked, and Apply makes no Food for it', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ironlog:session/admin', 'true'));
  await page.reload();
  await page.click('#tab-daily'); await page.click('#daily-grocery');
  await page.click('#groc-edit'); // the scan button needs a list: one item is enough
  await page.fill('#groc-name', 'Eggs'); await page.click('#groc-add'); await expect(page.locator('#groc-name')).toHaveValue('');
  await page.click('#groc-done');
  await page.click('#groc-view-shopping');
  await page.route('**/api/scan/receipt', async route => {
    const receipt = { store: "BJ'S", date: '2026-09-24', totalCents: 1198, taxCents: 0, lines: [
      { text: 'DAWN DISH SOAP', qty: 1, grossCents: 399, discountCents: 0, matchId: null },
      { text: 'ZEVIA SODA 12PK', qty: 1, grossCents: 899, discountCents: 100, matchId: null },
    ] };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, result: { kind: 'ok', receipt } }) });
  });
  await page.getByLabel('Receipt photo').setInputFiles(photo);
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('heading', { name: 'Receipt' })).toBeVisible();
  await sheet.getByLabel('Add this store to your stores').uncheck();
  await sheet.getByRole('button', { name: 'Add to list: DAWN DISH SOAP' }).click();
  await expect(sheet.locator('#rc-new-notfood')).toBeChecked();
  await sheet.locator('#rc-new-add').click();
  await sheet.getByRole('button', { name: 'Add to list: ZEVIA SODA 12PK' }).click();
  await expect(sheet.locator('#rc-new-notfood')).not.toBeChecked();
  await sheet.locator('#rc-new-add').click();
  await sheet.getByRole('button', { name: /^Apply \d+ items?/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await foods(page);
  await page.click('#recipes-group-store');
  await page.locator('#nfg-pill').click();
  await expect(page.locator('.nfg-row .nfg-name')).toHaveText(['Eggs', 'Zevia soda 12pk']); // Eggs was added to open the scan; the soap is on the list and the receipt but made no Food
});
