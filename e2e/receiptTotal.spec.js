import { test, expect } from './fixtures.js';
import { photo } from './receiptHelpers.js';

// Brief receipt-total-and-lines: what the month shows is what was paid. The money rules are node tests (receiptTotal.test.ts); this covers the sheet's wiring: a receipt whose
// store the scan could not read asks before Apply leaves the tax and discount out, and items added before the store is picked follow it. Lines 5.00 + 3.00, tax 1.00, discount 2.00.
const setup = async page => {
  await page.addInitScript(() => localStorage.setItem('ironlog:session/admin', 'true'));
  await page.reload();
  await page.click('#tab-daily'); await page.click('#daily-grocery');
  await page.click('#groc-edit');
  await page.getByLabel('New store').fill("BJ's"); await page.getByRole('button', { name: 'Add store' }).click();
  await page.click('#groc-done');
  await page.click('#groc-view-shopping');
  await page.route('**/api/scan/receipt', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, result: { kind: 'ok', receipt: {
    date: '2026-09-24', taxCents: 100, totalCents: 900, rewardsCents: 200, lines: [
      { text: 'WINGS', qty: 1, grossCents: 500, discountCents: 0, matchId: null },
      { text: 'LIMES', qty: 1, grossCents: 300, discountCents: 0, matchId: null },
    ] } } }) }));
  await page.getByLabel('Receipt photo').setInputFiles(photo);
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Receipt' })).toBeVisible();
  return page.getByRole('dialog');
};

test('with no store picked, Apply says what will not be counted and asks twice', async ({ page }) => {
  const sheet = await setup(page);
  await sheet.getByRole('button', { name: /Add all/ }).click();
  await expect(sheet.locator('.rcsum')).toContainText('tax $1.00 and discounts $2.00 will not be counted');
  await expect(sheet.locator('#rc-apply')).toHaveText('Apply anyway');
});

test('items added before the store is picked follow it, so the month shows what was paid', async ({ page }) => {
  const sheet = await setup(page);
  await sheet.getByRole('button', { name: /Add all/ }).click();
  await sheet.locator('#rc-store').selectOption("BJ's");
  await expect(sheet.locator('.rcsum')).not.toContainText('will not be counted');
  await sheet.locator('#rc-apply').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.click('#groc-view-bought');
  await expect(page.locator('#groc-summary')).toContainText('$7.00'); // 8.00 + 1.00 - 2.00
});
