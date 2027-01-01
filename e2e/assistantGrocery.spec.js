import { test, expect } from './fixtures.js';

// Brief assistant-grocery-prices: the figures are node tests (src/shared/assistantGrocery.test.ts, server/assistant.test.ts); this covers wiring only:
// a grocery answer shows in the chat with a "Read" line naming the grocery prices. /api is scripted (no real model).
const json = (body, status = 200) => route => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const me = { ok: true, userId: 'u1', account: { kind: 'session', email: 'boss@example.com', name: 'Boss', isAdmin: true, isPaid: false, plan: 'free' } };

test('a grocery price question shows the answer and says the grocery prices were read', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('ironlog:session/admin', 'true');
    localStorage.setItem('ironlog:session/known', 'true'); // the button is drawn for a signed-in account only
    localStorage.setItem('ironlog:assistant-consent', '{"v":1}');
    for (const k of ['hidetip', 'hidelocal', 'hideprogramguide']) localStorage.setItem(`ironlog:${k}`, '1');
  });
  await page.route('**/api/**', json({ ok: false }, 401));
  await page.route('**/api/sync*', json({ rows: [], cursor: '0', more: false }));
  await page.route('**/api/commands/**', json({ rows: [], cursor: '2' }));
  await page.route('**/api/me', json(me));
  await page.route('**/api/assistant/status', json({ ok: true, on: true, model: 'claude-sonnet-5-5', maxQuestion: 1000, maxMessages: 20 }));
  const reply = [{ t: 'tool', name: 'get_grocery_prices' }, { t: 'answer', text: 'Eggs $3.00; bread has no price.', tools: ['get_grocery_prices'] }].map(e => JSON.stringify(e)).join('\n') + '\n';
  await page.route('**/api/assistant/chat', route => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: reply }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await page.getByRole('textbox', { name: 'Your question' }).fill('What did my groceries cost?');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText('Eggs $3.00; bread has no price.')).toBeVisible();
  await expect(page.getByText(/your grocery prices/)).toBeVisible();
});
