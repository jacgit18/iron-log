import { test, expect } from './fixtures.js';

// Brief recipe-draft (ADR 205): the assistant's recipe draft card, its automatic pricing through Fill nutrition, Save to Recipes and Discard. The cleaning, the card's state, the price maths and the store action
// are node tests (src/shared/recipeDraft.test.ts, src/lib/recipeDraftState.test.ts, src/store/assistantChat.test.ts, src/store/recipesSlice.test.ts, server/assistant.test.ts); this covers what they cannot: the
// card in the real chat, one fill sent on its own with exactly the draft's lines, nothing in Recipes until Save, a fill that failed still saving, and Discard. /api is scripted (no real model, no USDA).
const json = (body, status = 200) => route => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const me = { ok: true, userId: 'u1', account: { kind: 'session', email: 'boss@example.com', name: 'Boss', isAdmin: true, isPaid: false, plan: 'free' } };
const lines = (...events) => events.map(e => JSON.stringify(e)).join('\n') + '\n';
const recipe = { name: 'Chicken and rice bowl', servings: 2, lines: ['2 chicken breasts, 400 g', '1 cup uncooked rice', '1 tbsp olive oil'], steps: ['Cook the rice.', 'Sear the chicken.'], minutes: 30, extra: 0 };
const matched = (line, food, grams, per100) => ({ line, status: 'matched', fdcId: per100.id, food, grams, gramsFrom: 'text', confidence: 'high', per100 });
const ANSWER = ls => ({ ok: true, left: 4, max: 5, lines: [matched(ls[0], 'Chicken, breast', 400, { id: 1, name: 'Chicken, breast', kcal: 165, p: 31, c: 0, f: 3.6 }), matched(ls[1], 'Rice, white', 190, { id: 2, name: 'Rice, white', kcal: 130, p: 2.7, c: 28, f: 0.3 }), { line: ls[2], status: 'none' }] });
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('ironlog:recipes/main') || '{"items":[]}').items);

async function open(page, fill) {
  const sent = [];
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
  await page.route('**/api/assistant/chat', route => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: lines({ t: 'tool', name: 'propose_recipe' }, { t: 'recipe', recipe }, { t: 'answer', text: 'A bowl for two. The numbers are an estimate.', tools: ['propose_recipe'] }) }));
  await page.route('**/api/ingredients/resolve', route => {
    const ls = JSON.parse(route.request().postData() || '{}').lines || [];
    sent.push(ls);
    return fill(route, ls);
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await page.getByRole('textbox').first().fill('a high-protein chicken and rice bowl for two');
  await page.getByRole('button', { name: /^Send/ }).click();
  return sent;
}

test('the card prices itself once with exactly its lines, shows Estimated and n of m, and Save adds one recipe with its numbers; nothing is in Recipes before', async ({ page }) => {
  const sent = await open(page, (route, ls) => json(ANSWER(ls))(route));
  const card = page.getByRole('region', { name: 'Recipe draft' });
  await expect(card.getByRole('heading', { name: 'Chicken and rice bowl' })).toBeVisible();
  await expect(card.getByText('2 chicken breasts, 400 g')).toBeVisible();
  await expect(card.getByText('Serves 2 · 30 min')).toBeVisible();
  await expect(card.getByText('Not saved yet')).toBeVisible();
  await expect(card.getByText('Estimated from USDA, per serving · 2 of 3 counted')).toBeVisible();
  await expect(card.getByText(/^\d+ kcal · [\d.]+ g protein/)).toBeVisible(); // worked out by the app from USDA rows; no number came from the model
  expect(sent).toEqual([recipe.lines]); // one fill, on its own, with the draft's own lines
  expect(await stored(page)).toEqual([]);
  await card.getByText('Steps (2)').click();
  await expect(card.getByText('Sear the chicken.')).toBeVisible();
  await card.getByRole('button', { name: 'Save to Recipes' }).click();
  await expect(card.getByText(/Saved to Recipes\. You can change it there/)).toBeVisible();
  await expect(card.getByRole('button', { name: 'Save to Recipes' })).toHaveCount(0); // a second tap is not offered
  const items = await stored(page);
  expect(items).toHaveLength(1);
  expect(items[0]).toMatchObject({ n: 'Chicken and rice bowl', cat: 'other', servings: 2, minutes: 30, steps: ['Cook the rice.', 'Sear the chicken.'], est: { of: 2, n: 3 } });
  expect(items[0].ing.map(i => `${i.amt ?? ''} ${i.n}`.trim())).toEqual(recipe.lines);
  expect(items[0].kcal).toBeGreaterThan(0);
  await page.reload();
  expect(await stored(page)).toHaveLength(1);
});

test('a capped fill leaves a card without numbers, in the limit wording, that still saves', async ({ page }) => {
  await open(page, route => json({ ok: false, why: 'cap', retryAfterSec: 7200 }, 503)(route));
  const card = page.getByRole('region', { name: 'Recipe draft' });
  await expect(card.getByText(/Fill nutrition has reached its daily limit\. Try again in about 2 hours\. You can still save it\./)).toBeVisible();
  await expect(card.getByText(/kcal/)).toHaveCount(0);
  await card.getByRole('button', { name: 'Save to Recipes' }).click();
  await expect(card.getByText(/Saved to Recipes, without numbers/)).toBeVisible();
  const items = await stored(page);
  expect(items).toHaveLength(1);
  expect(items[0].kcal).toBeUndefined();
  expect(items[0].est).toBeUndefined();
});

test('Discard removes the card, writes nothing, and a reload adds nothing; the conversation text stays', async ({ page }) => {
  await open(page, (route, ls) => json(ANSWER(ls))(route));
  const card = page.getByRole('region', { name: 'Recipe draft' });
  await expect(card.getByText(/Estimated from USDA/)).toBeVisible();
  await card.getByRole('button', { name: 'Discard' }).click();
  await expect(card).toHaveCount(0);
  await expect(page.getByText('A bowl for two. The numbers are an estimate.')).toBeVisible();
  expect(await stored(page)).toEqual([]);
  await page.reload();
  expect(await stored(page)).toEqual([]);
});
