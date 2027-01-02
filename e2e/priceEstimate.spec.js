import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';

// The est. tag on a saved price estimate (brief assistant-price-estimates). The rules are node tests (lib/ and store/groceryEstimates.test.ts); this covers what
// only a browser shows: the tag and its spoken word on the Bought row, the price history sheet and the settle-up row, and the mark after the real At home Ran out.
const CAT = { stores: ['Aldi'], items: [{ id: 'yog', n: 'Greek yogurt', store: 'Aldi', qty: 1, cents: null, every: true, out: false }], groups: [{ id: 'g1', n: 'Pair', people: [{ id: 'sam', n: 'Sam' }], stores: ['Aldi'] }] };
const seed = async page => {
  await page.evaluate(CAT => {
    if (localStorage.getItem('seeded')) return;
    localStorage.setItem('seeded', '1');
    localStorage.setItem('ironlog:grocery/main', JSON.stringify(CAT));
    localStorage.setItem('ironlog:grocery/2026-09', JSON.stringify({ lines: { yog: { got: true, at: '2026-09-03T10:00', qty: 1, cents: 350, est: true } }, pulled: [] }));
  }, CAT);
  await page.reload();
};
const open = async (page, view) => { await page.click('#tab-daily'); await page.click('#daily-grocery'); await page.click(`#groc-view-${view}`); };

test('an estimated price reads est. on the row, in the settle-up and in the history, and stays marked after Ran out and a reload', async ({ page }) => {
  await seed(page);
  await open(page, 'bought');
  const pill = page.getByRole('button', { name: '1 × $3.50 est. estimated, count and price of Greek yogurt' });
  await expect(pill.locator('.gest')).toHaveText('est.');
  await page.click('#groc-bought-history');
  await page.click('#groc-bought-month');
  await page.getByRole('button', { name: /^Who owes who/ }).click();
  const owes = page.locator('.gsplitrows li', { hasText: 'Sam owes you' });
  await expect(owes).toContainText('$1.75 est. estimated');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]); // the row pill and the settle-up tag are both on screen

  await page.click('#groc-view-inventory');
  await page.locator('#groc-have-yog').uncheck(); // Ran out
  await expect(page.locator('#groc-history-yog')).toHaveText('Last: estimate only at Aldi, Sep');
  await page.click('#groc-view-bought'); // the row now words the closed purchase as what was paid
  await expect(page.getByRole('button', { name: '$3.50 paid est. estimated, count and price of Greek yogurt' }).locator('.gest')).toHaveText('est.');
  await page.click('#groc-view-inventory');
  await expect.poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('ironlog:grocery/2026-09')).lines.yog.buys?.[0]?.est)).toBe(true);
  await page.reload();
  await open(page, 'inventory');
  await page.click('#groc-history-yog');
  const row = page.getByRole('dialog').locator('.phrow');
  await expect(row).toContainText('$3.50 est. estimated');
  await expect(page.getByRole('dialog')).toContainText('Estimated prices are listed but not counted.');
  await expect(page.getByRole('dialog')).toContainText('No prices saved');
});

// Only typing confirms an estimate: the same price typed again is a real price, while looking at the box or pressing Enter in it changes nothing.
for (const [how, finish] of [['Enter', box => box.press('Enter')], ['leaving', box => box.blur()]]) {
  test(`typing the same price again, then ${how}, clears the estimate mark`, async ({ page }) => {
    await seed(page);
    await open(page, 'bought');
    await page.getByRole('button', { name: /^1 × \$3\.50 est\./ }).click();
    const box = page.getByRole('textbox', { name: 'Price each of Greek yogurt, dollars' });
    const est = () => page.evaluate(() => JSON.parse(localStorage.getItem('ironlog:grocery/2026-09')).lines.yog.est ?? false);
    await box.focus(); await box.press('Enter'); await box.blur(); // nothing typed: still an estimate
    expect(await est()).toBe(true);
    await expect(page.getByRole('button', { name: /^1 × \$3\.50 est\./ })).toBeVisible();
    await box.fill(''); await box.pressSequentially('3.50'); await finish(box);
    await expect(page.getByRole('button', { name: '1 × $3.50, count and price of Greek yogurt' })).toBeVisible();
    await expect.poll(est).toBe(false);
  });
}
