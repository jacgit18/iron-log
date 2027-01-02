import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';

// The price draft card in the assistant (brief assistant-price-estimates, ADR 217). The fit and the tool are node tests (src/shared/priceDraft.test.ts,
// server/assistant.test.ts); this covers wiring: the card, that nothing is written before Save prices (not even by Enter), the save, Undo and the tag. /api is scripted.
const json = (body, status = 200) => route => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const me = { ok: true, userId: 'u1', account: { kind: 'session', email: 'boss@example.com', name: 'Boss', isAdmin: true, isPaid: false, plan: 'free' } };
const MONTH = '2026-09'; // the fixtures pin the browser's clock to this month
const item = (id, n) => ({ id, n, store: 'Aldi', qty: 1, cents: null, every: true, out: false });
const CAT = { stores: ['Aldi'], items: [item('ban', 'Bananas'), item('yog', 'Greek yogurt'), item('tor', 'Tortillas')] };
const line = (id, cents) => ({ month: MONTH, id, name: id, cents });
const draft = { lines: [line('ban', 180), line('yog', 349), line('tor', 432)], statedCents: 3257, fitCents: 961, others: 0, notes: [] };

async function openCard(page) {
  await page.addInitScript(([cat, month]) => {
    localStorage.setItem('ironlog:session/admin', 'true');
    localStorage.setItem('ironlog:session/known', 'true'); // the button is drawn for a signed-in account only
    localStorage.setItem('ironlog:assistant-consent', '{"v":1}');
    for (const k of ['hidetip', 'hidelocal', 'hideprogramguide']) localStorage.setItem(`ironlog:${k}`, '1');
    if (localStorage.getItem('seeded')) return;
    localStorage.setItem('seeded', '1');
    localStorage.setItem('ironlog:grocery/main', JSON.stringify(cat));
    localStorage.setItem(`ironlog:grocery/${month}`, JSON.stringify({ lines: { ban: { got: true, unpriced: true }, yog: { got: true, unpriced: true }, tor: { got: true, unpriced: true } }, pulled: [] }));
  }, [CAT, MONTH]);
  await page.route('**/api/**', json({ ok: false }, 401));
  await page.route('**/api/sync*', json({ rows: [], cursor: '0', more: false }));
  await page.route('**/api/commands/**', json({ rows: [], cursor: '2' }));
  await page.route('**/api/me', json(me));
  await page.route('**/api/assistant/status', json({ ok: true, on: true, model: 'claude-sonnet-5-5', maxQuestion: 1000, maxMessages: 20 }));
  const reply = [{ t: 'tool', name: 'get_grocery_prices' }, { t: 'tool', name: 'propose_prices' }, { t: 'prices', prices: draft }, { t: 'answer', text: 'Check the card.', tools: ['get_grocery_prices', 'propose_prices'] }].map(e => JSON.stringify(e)).join('\n') + '\n';
  await page.route('**/api/assistant/chat', route => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: reply }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await page.getByRole('textbox', { name: 'Your question' }).fill('Fill in the missing prices. I paid 32.57.');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('region', { name: 'Price draft' })).toBeVisible();
}
const lines = page => page.evaluate(m => JSON.parse(localStorage.getItem(`ironlog:grocery/${m}`)).lines, MONTH);

test('the card saves nothing until Save prices, saves estimates with an edited price, and Undo takes them out', async ({ page }) => {
  await openCard(page);
  const card = page.getByRole('region', { name: 'Price draft' });
  await expect(card).toContainText('fitted to the $9.61 left');
  await expect(card).toContainText('With the rest: $32.57, what you paid.');
  const yog = card.getByRole('textbox', { name: 'Estimated price of Greek yogurt' });
  await yog.fill('4.00');
  await yog.press('Enter'); // no form: Enter writes nothing
  await expect(card).toContainText('$0.51 over what you paid');
  await expect(card.getByRole('textbox', { name: 'Estimated price of Bananas' })).toHaveValue('1.80'); // editing one moves no other
  expect((await lines(page)).ban).toEqual({ got: true, unpriced: true });
  expect((await new AxeBuilder({ page }).include('.pricecard').analyze()).violations).toEqual([]);

  await card.getByRole('button', { name: 'Save prices' }).click();
  await expect(card).toContainText('Saved 3 as estimates.');
  await expect(card.getByRole('button', { name: 'Undo' })).toBeFocused();
  await expect(card.locator('.gest')).toHaveCount(3);
  await expect.poll(async () => (await lines(page)).yog).toEqual({ got: true, cents: 400, est: true });

  await card.getByRole('button', { name: 'Undo' }).click();
  await expect(card).toContainText('taken out again');
  await expect.poll(async () => (await lines(page)).yog).toEqual({ got: true, unpriced: true });
});

test('a line priced before the tap is skipped and named, and the card is gone after a reload', async ({ page }) => {
  await openCard(page);
  const card = page.getByRole('region', { name: 'Price draft' });
  await page.getByRole('button', { name: 'Close the assistant' }).click();
  await page.click('#tab-daily'); await page.click('#daily-grocery'); await page.click('#groc-view-bought');
  await page.getByRole('button', { name: /count and price of Tortillas$/ }).click();
  const box = page.getByRole('textbox', { name: 'Price each of Tortillas, dollars' });
  await box.fill('2.29'); await box.press('Enter');
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await card.getByRole('button', { name: 'Save prices' }).click();
  await expect(card).toContainText('Saved 2 as estimates.');
  await expect(card).toContainText('Not saved, priced, unticked or removed since: Tortillas.');
  expect((await lines(page)).tor.cents).toBe(229);
  await page.reload();
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await expect(page.getByRole('region', { name: 'Price draft' })).toHaveCount(0);
});
