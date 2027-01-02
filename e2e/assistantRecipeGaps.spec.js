import { test, expect } from './fixtures.js';

// Brief assistant-recipe-gaps (ADR 211): what only the real chat can show. Two draft cards in one answer, the amount suggested from the protein target, the typed amount that is saved, the lines the card says were
// not counted and the saved-food link. The maths and the cleaners are node tests (recipeDraftState, recipes, assistantHistory, assistantChat, server/assistant). /api is scripted (no real model, no USDA).
const json = (body, status = 200) => route => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const me = { ok: true, userId: 'u1', account: { kind: 'session', email: 'boss@example.com', name: 'Boss', isAdmin: true, isPaid: false, plan: 'free' } };
const ndjson = (...events) => events.map(e => JSON.stringify(e)).join('\n') + '\n';
const wings = { name: 'Honey Sriracha wings', cat: 'protein', servings: 12, unit: 'wing', plural: 'wings', lines: ['2 lb chicken wings', '1 tbsp green marinade seasoning', 'a pinch of mystery dust'], steps: ['Bake.'], extra: 0, links: [{ i: 1, id: 'marinade' }] };
const glaze = { name: 'Honey Sriracha glaze', cat: 'sauces', servings: 4, lines: ['3 tbsp honey'], steps: ['Stir.'], extra: 0 };
const per100 = { id: 1, name: 'Chicken, wing', kcal: 200, p: 18, c: 0, f: 14 };
const answer = ls => ({ ok: true, left: 4, max: 5, lines: ls.map(line => (line.includes('mystery') ? { line, status: 'none' } : { line, status: 'matched', fdcId: 1, food: 'USDA row', grams: line.includes('wings') ? 560 : 20, gramsFrom: 'text', confidence: 'high', per100 })) });
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('ironlog:recipes/main') || '{"items":[]}').items);

test('two cards for wings and glaze: a suggested amount from the target, the uncounted line named, and the typed amount saved', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('ironlog:session/admin', 'true');
    localStorage.setItem('ironlog:session/known', 'true');
    localStorage.setItem('ironlog:assistant-consent', '{"v":1}');
    if (!localStorage.getItem('ironlog:recipes/main')) localStorage.setItem('ironlog:recipes/main', JSON.stringify({ schema: 1, items: [{ id: 'marinade', n: 'Green marinade seasoning', cat: 'seasonings', ing: [{ n: 'parsley' }], steps: [] }] }));
    localStorage.setItem('ironlog:config/main', JSON.stringify({ diet: { protein: 125 } }));
    for (const k of ['hidetip', 'hidelocal', 'hideprogramguide']) localStorage.setItem(`ironlog:${k}`, '1');
  });
  await page.route('**/api/**', json({ ok: false }, 401));
  await page.route('**/api/sync*', json({ rows: [], cursor: '0', more: false }));
  await page.route('**/api/commands/**', json({ rows: [], cursor: '2' }));
  await page.route('**/api/me', json(me));
  await page.route('**/api/assistant/status', json({ ok: true, on: true, model: 'claude-sonnet-5-5', maxQuestion: 1000, maxMessages: 20 }));
  await page.route('**/api/assistant/chat', route => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: ndjson({ t: 'tool', name: 'propose_recipe' }, { t: 'recipe', recipe: wings }, { t: 'recipe', recipe: glaze }, { t: 'answer', text: 'Wings and a glaze.', tools: ['propose_recipe'] }) }));
  await page.route('**/api/ingredients/resolve', route => json(answer(JSON.parse(route.request().postData() || '{}').lines || []))(route));
  await page.goto('/');
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await page.getByRole('textbox').first().fill('honey sriracha wings and a glaze');
  await page.getByRole('button', { name: /^Send/ }).click();

  const card = page.getByRole('region', { name: 'Recipe draft: Honey Sriracha wings' });
  const sauce = page.getByRole('region', { name: 'Recipe draft: Honey Sriracha glaze' });
  await expect(card.getByText('Makes 12 wings')).toBeVisible();
  await expect(card.getByText(/your saved Green marinade seasoning/)).toBeVisible();
  await expect(card.getByText('Not counted: a pinch of mystery dust.')).toBeVisible();
  await expect(card.getByText(/g of protein per wing\. About a third of your 125 g a day is \d+ wings\./)).toBeVisible();
  await expect(sauce.getByText('Estimated from USDA, per serving · 1 of 1 counted')).toBeVisible();
  await expect(sauce.getByText(/About a third/)).toHaveCount(0);
  const amount = card.getByRole('textbox', { name: /Usual amount/ });
  await amount.fill('10');
  await card.getByRole('button', { name: 'Save to Recipes' }).click();
  await sauce.getByRole('button', { name: 'Save to Recipes' }).click();
  await expect(sauce.getByText(/Saved to Recipes/)).toBeVisible();
  const items = await stored(page);
  expect(items.find(r => r.n === wings.name)).toMatchObject({ cat: 'protein', unit: 'wing', plural: 'wings', usual: 10, servings: 12 });
  expect(items.find(r => r.n === wings.name).ing[1].rid).toBe('marinade');
  expect(items.find(r => r.n === glaze.name)).toMatchObject({ cat: 'sauces' });
});
