import { test, expect } from './fixtures.js';

// Brief meal-assistant-draft (ADR 196): the assistant's meal draft card, Review in Combine foods, and Log. The cleaning, the lookup and the card rows are node tests
// (src/shared/mealDraft.test.ts, src/lib/mealDraftSeed.test.ts, server/assistant.test.ts); this covers what they cannot: the card in the real chat, the hand-off to the Combine foods sheet
// filled in, nothing in the diary until Log, and the saved entry keeping its parts. /api is scripted (no real model); the fixed clock is Thursday 2026-09-24.
const RECIPES = [
  { id: 'cereal', n: 'Honey cereal', cat: 'ready', type: 'ingredient', ing: [], steps: [], kcal: 150, p: 3, c: 30, f: 2, unit: 'bowl' },
  { id: 'milk', n: 'Whole milk', cat: 'ready', type: 'ingredient', ing: [], steps: [], kcal: 100, p: 8, c: 12, f: 5, unit: 'cup' },
  { id: 'banana', n: 'Banana', cat: 'ready', type: 'ingredient', ing: [], steps: [], kcal: 105, p: 1, c: 27, f: 0, unit: 'banana' },
];
const json = (body, status = 200) => route => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const me = { ok: true, userId: 'u1', account: { kind: 'session', email: 'boss@example.com', name: 'Boss', isAdmin: true, isPaid: false, plan: 'free' } };
const lines = (...events) => events.map(e => JSON.stringify(e)).join('\n') + '\n';
const meal = { lines: [{ id: 'cereal', amount: 1 }, { id: 'milk', amount: 1 }, { id: 'banana', amount: 2 }], slot: 'breakfast', notSaved: ['kimchi'] };
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('ironlog:diet/main') || '{}').items || []);

async function open(page) {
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
  await page.route('**/api/assistant/chat', route => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: lines({ t: 'tool', name: 'find_saved_foods' }, { t: 'tool', name: 'propose_meal' }, { t: 'meal', meal }, { t: 'answer', text: '3 foods are ready to review. Not saved yet: kimchi.', tools: ['find_saved_foods', 'propose_meal'] }) }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  const box = page.getByRole('textbox').first();
  await box.fill('cereal with milk and 2 bananas');
  await page.getByRole('button', { name: /^Send/ }).click();
}

test('the card lists the saved foods with no calories; Review fills Combine foods; nothing is logged until Log, which keeps the parts and can be undone', async ({ page }) => {
  await open(page);
  const card = page.getByRole('region', { name: 'Meal draft' });
  await expect(card).toBeVisible();
  await expect(card.getByText('Honey cereal')).toBeVisible();
  await expect(card.getByText('2 bananas')).toBeVisible();
  await expect(card.getByText('Not saved yet: kimchi')).toBeVisible();
  await expect(card).not.toContainText(/kcal|calories:/i); // the numbers are the app's, shown only in Combine foods
  expect(await stored(page)).toHaveLength(0);
  await card.getByRole('button', { name: 'Review in Combine foods' }).click();
  const sheet = page.getByRole('dialog', { name: /Combine foods/ });
  await expect(sheet.getByRole('heading', { name: 'Combine foods' })).toBeVisible();
  await expect(sheet.getByText('Drafted by the assistant. Check the amounts, then Log.')).toBeVisible();
  await expect(sheet.getByRole('status', { name: 'Total' })).toContainText('460 kcal'); // 150 + 100 + 2 x 105, added up by the app
  expect(await stored(page)).toHaveLength(0); // opening the sheet logs nothing
  await sheet.getByRole('button', { name: 'More Whole milk' }).click();
  await expect(sheet.getByRole('status', { name: 'Total' })).toContainText('510 kcal'); // the person can still change an amount (More adds half)
  await sheet.getByRole('button', { name: /^Log to Breakfast/ }).click();
  const all = await stored(page);
  expect(all).toHaveLength(1);
  expect(all[0]).toMatchObject({ s: 'breakfast', kcal: 510 });
  expect(all[0].parts).toHaveLength(3);
  await sheet.getByRole('button', { name: 'Undo' }).click();
  expect(await stored(page)).toHaveLength(0);
});

test('Discard removes the card and the conversation text stays', async ({ page }) => {
  await open(page);
  const card = page.getByRole('region', { name: 'Meal draft' });
  await card.getByRole('button', { name: 'Discard' }).click();
  await expect(card).toHaveCount(0);
  await expect(page.getByText('3 foods are ready to review.')).toBeVisible();
  expect(await stored(page)).toHaveLength(0);
});
