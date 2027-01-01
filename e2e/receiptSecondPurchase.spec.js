import { test, expect } from './fixtures.js';
import { PNG, photo } from './receiptHelpers.js';

// Receipt: a later receipt is a second purchase (brief receipt-second-purchase). The rule, Apply, Undo and the words are node tests (receiptSecondPurchase.test.ts,
// groceryReceiptSecond.test.ts); this covers the wiring: the row's note and checkbox, what Apply writes with it on and off, the footer, and a receipt already recorded (left alone, or counted when the box is ticked).
// The route is stubbed: no photo leaves the test. The fixed date is September 2026 (2026-09).
const items = [{ id: 'eggs', n: 'Eggs', store: '', qty: 1, cents: null, every: true, out: false }];
const seed = async (page, lines) => {
  await page.evaluate(({ lines, items }) => {
    localStorage.setItem('ironlog:session/admin', 'true');
    localStorage.setItem('ironlog:grocery/main', JSON.stringify({ stores: ["BJ's"], items }));
    localStorage.setItem('ironlog:grocery/2026-09', JSON.stringify({ lines, pulled: [] }));
  }, { lines, items });
  await page.reload();
  await page.click('#tab-daily'); await page.click('#daily-grocery'); await page.click('#groc-view-shopping');
};
const scan = async (page, date, cents) => {
  await page.route('**/api/scan/receipt', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, result: { kind: 'ok', receipt: { date, lines: [{ text: 'ORG EGGS', qty: 1, grossCents: cents, discountCents: 0, matchId: 'eggs' }] } } }) }));
  await page.getByLabel('Receipt photo').setInputFiles(photo);
  return page.getByRole('dialog');
};
const eggs = page => page.evaluate(() => JSON.parse(localStorage.getItem('ironlog:grocery/2026-09')).lines.eggs);
const second = sheet => sheet.getByRole('checkbox', { name: 'Count as a second purchase: Eggs' });

test('a later receipt is counted as a second purchase, and an already recorded one is left alone', async ({ page }) => {
  await seed(page, {});
  await (await scan(page, '2026-09-03', 400)).getByRole('button', { name: 'Apply 1 item' }).click();
  const sheet = await scan(page, '2026-09-20', 450);
  await expect(second(sheet)).toBeChecked();
  await expect(sheet.locator('.rcrepeat')).toHaveText('Keeps 1 × $4.00 from 3 Sep, adds 1 × $4.50.');
  await expect(sheet.locator('.rcwas')).toHaveCount(0);
  await expect(sheet.getByText('A price already recorded for a ticked item is replaced, unless it is counted as a second purchase.')).toBeVisible();
  await sheet.getByRole('button', { name: 'Apply 1 item' }).click();
  expect(await eggs(page)).toMatchObject({ at: '2026-09-20', cents: 450, buys: [{ at: '2026-09-03', cents: 400 }] });
  const again = await scan(page, '2026-09-03', 400);
  await expect(again.locator('.rcrepeat')).toHaveText('Already recorded for 3 Sep, not changed.');
  await expect(second(again)).not.toBeChecked();
  await expect(again.getByRole('button', { name: /^Apply/ })).toBeDisabled();
});

test('a second shop on a day already recorded is added when the box is ticked, and Undo takes it back', async ({ page }) => {
  const ranOut = { buys: [{ at: '2026-09-03', rc: true, qty: 1, cents: 400 }] }; // bought by receipt, then Ran out
  await seed(page, { eggs: ranOut });
  const sheet = await scan(page, '2026-09-03', 450);
  await second(sheet).check();
  await expect(sheet.locator('.rcrepeat')).toHaveText('Adds another purchase for 3 Sep.');
  await sheet.getByRole('button', { name: 'Apply 1 item' }).click();
  await expect(page.getByText('Applied 1 item for September 2026.')).toBeVisible();
  expect(await eggs(page)).toMatchObject({ got: true, at: '2026-09-03', cents: 450, buys: ranOut.buys });
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => eggs(page)).toEqual(ranOut);
});

test('a hand tick is replaced unless the box is ticked, and ticking it counts as an edit', async ({ page }) => {
  await seed(page, { eggs: { got: true, at: '2026-09-02T10:15', qty: 1, cents: 400 } });
  const sheet = await scan(page, '2026-09-20', 450);
  await expect(second(sheet)).not.toBeChecked();
  await expect(sheet.locator('.rcwas')).toContainText('Was 1 × $4.00, now 1 × $4.50');
  await second(sheet).check();
  await expect(sheet.locator('.rcrepeat')).toHaveText('Keeps 1 × $4.00 from 2 Sep, adds 1 × $4.50.');
  await sheet.getByRole('button', { name: 'Close without applying' }).click();
  await sheet.getByRole('button', { name: 'Keep editing' }).click();
  await second(sheet).uncheck();
  await sheet.getByRole('button', { name: 'Apply 1 item' }).click();
  const line = await eggs(page);
  expect(line).toMatchObject({ at: '2026-09-20', cents: 450 });
  expect(line.buys).toBeUndefined();
});

test('a name typed on a row Apply leaves alone is still saved', async ({ page }) => {
  await seed(page, { eggs: { buys: [{ at: '2026-09-03', rc: true, qty: 1, cents: 400 }] } });
  await page.route('**/api/scan/receipt', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, result: { kind: 'ok', receipt: { date: '2026-09-03', lines: [
    { text: 'ORG EGGS', qty: 1, grossCents: 400, discountCents: 0, matchId: 'eggs' }, { text: 'WHOLE MILK', qty: 1, grossCents: 389, discountCents: 0, matchId: null },
  ] } } }) }));
  await page.getByLabel('Receipt photo').setInputFiles(photo);
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: 'Add to list: WHOLE MILK' }).click();
  await sheet.getByRole('button', { name: 'Add item' }).click();
  await sheet.getByRole('textbox', { name: 'Name for ORG EGGS' }).fill('Brown eggs');
  await sheet.getByRole('textbox', { name: 'Name for ORG EGGS' }).press('Enter');
  await sheet.getByRole('button', { name: 'Apply 1 item' }).click();
  const names = await page.evaluate(() => JSON.parse(localStorage.getItem('ironlog:grocery/main')).items.map(i => i.n));
  expect(names).toContain('Brown eggs');
});

test('a To log receipt with nothing to write is marked logged, says so, and Undo puts it back', async ({ page }) => {
  const row = { id: '1', savedAt: '2026-09-20T15:00:00.000Z', month: '2026-09', receiptDate: null, store: '', totalCents: null, note: '', sizeBytes: 1000, status: 'to_log' };
  const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  await page.route('**/api/receipts**', async route => {
    const req = route.request();
    if (req.url().endsWith('/photo')) return route.fulfill({ status: 200, contentType: 'image/jpeg', body: PNG });
    if (req.method() === 'PATCH') { const { ifStatus: _, ...change } = req.postDataJSON(); Object.assign(row, change); return json(route, { ok: true, receipt: row }); }
    return json(route, { ok: true, receipts: [row], count: 1, bytes: 1000, maxReceipts: 200, maxBytes: 62914560 });
  });
  await page.route('**/api/scan/receipt', route => json(route, { ok: true, result: { kind: 'ok', receipt: { date: '2026-09-03', lines: [{ text: 'ORG EGGS', qty: 1, grossCents: 400, discountCents: 0, matchId: 'eggs' }] } } }));
  const ranOut = { buys: [{ at: '2026-09-03', rc: true, qty: 1, cents: 400 }] };
  await seed(page, { eggs: ranOut });
  await page.locator('#groc-tolog').getByRole('button', { name: 'Open' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: 'Read this receipt' }).click();
  await sheet.getByRole('button', { name: 'Apply, prices unchanged' }).click();
  await expect(page.getByText('Logged the receipt for September 2026. No prices changed.')).toBeVisible();
  expect(row.status).toBe('logged');
  expect(await eggs(page)).toEqual(ranOut);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => row.status).toBe('to_log');
});
