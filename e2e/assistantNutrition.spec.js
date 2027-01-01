import { test, expect } from './fixtures.js';

// Brief assistant-nutrition-read (ADR 198): the assistant answers from the app's day totals and, for "what should I eat", shows the existing Meal draft card. The figures, the ranking and the
// tools are node tests (src/shared/assistantNutrition.test.ts, server/assistantTools.test.ts, server/assistant.test.ts); this covers what they cannot: the example prompt, the answer in the real
// chat, the card's hand-off to Combine foods and an untouched diet until Log. /api is scripted (no real model); the fixed clock is Thursday 2026-09-24.
const RECIPES = [
  { id: 'yog', n: 'Greek yogurt', cat: 'ready', type: 'ingredient', ing: [], steps: [], kcal: 150, p: 20, c: 9, f: 4, unit: 'cup' },
  { id: 'apple', n: 'Apple', cat: 'ready', type: 'ingredient', ing: [], steps: [], kcal: 95, p: 0.5, c: 25, f: 0.3, unit: 'apple' },
];
const json = (body, status = 200) => route => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const me = { ok: true, userId: 'u1', account: { kind: 'session', email: 'boss@example.com', name: 'Boss', isAdmin: true, isPaid: false, plan: 'free' } };
const lines = (...events) => events.map(e => JSON.stringify(e)).join('\n') + '\n';
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('ironlog:diet/main') || '{}').items || []);
const ASKS = [];

async function open(page, reply, tab = '') {
  ASKS.length = 0;
  await page.addInitScript(r => {
    localStorage.setItem('ironlog:session/admin', 'true');
    localStorage.setItem('ironlog:session/known', 'true'); // the button is drawn for a signed-in account only
    localStorage.setItem('ironlog:assistant-consent', '{"v":1}');
    for (const k of ['hidetip', 'hidelocal', 'hideprogramguide']) localStorage.setItem(`ironlog:${k}`, '1');
    localStorage.setItem('ironlog:recipes/main', JSON.stringify({ schema: 1, items: r }));
  }, RECIPES);
  await page.route('**/api/**', json({ ok: false }, 401));
  await page.route('**/api/sync*', json({ rows: [], cursor: '0', more: false }));
  await page.route('**/api/commands/**', json({ rows: [], cursor: '2' }));
  await page.route('**/api/me', json(me));
  await page.route('**/api/assistant/status', json({ ok: true, on: true, model: 'claude-sonnet-5-5', maxQuestion: 1000, maxMessages: 20 }));
  await page.route('**/api/assistant/chat', route => { ASKS.push(route.request().postDataJSON()); return route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: reply }); });
  await page.goto('/');
  if (tab) await page.getByRole('tab', { name: tab, exact: true }).click();
  await page.getByRole('button', { name: 'Open the assistant' }).click();
}

test('the example prompt on Daily asks what is left, and the answer shows in the chat with the diet unchanged', async ({ page }) => {
  await open(page, lines({ t: 'tool', name: 'get_nutrition_day' }, { t: 'answer', text: 'You have 800 calories and 80 g of protein left today, counting what is planned.', tools: ['get_nutrition_day'] }), 'Daily');
  await page.getByRole('button', { name: 'What is left for me to eat today?' }).click();
  await expect(page.getByText('You have 800 calories and 80 g of protein left today, counting what is planned.')).toBeVisible();
  expect(JSON.stringify(ASKS[0])).toContain('What is left for me to eat today?');
  expect(await stored(page)).toHaveLength(0);
});

test('"what should I eat" shows the Meal draft card; Review fills Combine foods; nothing is logged until Log', async ({ page }) => {
  const meal = { lines: [{ id: 'yog', amount: 1 }, { id: 'apple', amount: 2 }], notSaved: [] };
  await open(page, lines({ t: 'tool', name: 'get_nutrition_day' }, { t: 'tool', name: 'foods_for_remaining' }, { t: 'tool', name: 'propose_meal' }, { t: 'meal', meal }, { t: 'answer', text: '2 foods are ready to review.', tools: [] }));
  const box = page.getByRole('textbox').first();
  await box.fill('What should I eat for the rest of today?');
  await page.getByRole('button', { name: /^Send/ }).click();
  const card = page.getByRole('region', { name: 'Meal draft' });
  await expect(card).toBeVisible();
  await expect(card.getByText('Greek yogurt')).toBeVisible();
  await expect(card).not.toContainText(/kcal|calories:/i);
  expect(await stored(page)).toHaveLength(0);
  await card.getByRole('button', { name: 'Review in Combine foods' }).click();
  const sheet = page.getByRole('dialog', { name: /Combine foods/ });
  await expect(sheet.getByRole('status', { name: 'Total' })).toContainText('340 kcal'); // 150 + 2 x 95, added up by the app
  expect(await stored(page)).toHaveLength(0); // opening the sheet logs nothing
});
