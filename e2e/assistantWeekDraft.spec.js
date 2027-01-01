import { test, expect } from './fixtures.js';

// Brief assistant-week-draft (ADR 203): the assistant's week draft card, Add to plan and Undo. The cleaning, the all-or-nothing write, the totals and the skip rules are node tests
// (src/shared/weekDraft.test.ts, src/lib/weekDraftApply.test.ts, src/lib/weekDraftCard.test.ts, src/store/dietSlice.test.ts, server/assistant.test.ts); this covers what they cannot: the card in the real chat,
// nothing in the plan until Add to plan, a plan edited since the draft, Undo, and Discard. /api is scripted (no real model); the fixed clock is Thursday 2026-09-24.
const RECIPES = [
  { id: 'bowl', n: 'Chicken bowl', cat: 'ready', type: 'ingredient', ing: [], steps: [], kcal: 600, p: 40, unit: 'bowl' },
  { id: 'chili', n: 'Turkey chili', cat: 'ready', type: 'ingredient', ing: [], steps: [], kcal: 400, p: 30, unit: 'bowl' },
];
const json = (body, status = 200) => route => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const me = { ok: true, userId: 'u1', account: { kind: 'session', email: 'boss@example.com', name: 'Boss', isAdmin: true, isPaid: false, plan: 'free' } };
const lines = (...events) => events.map(e => JSON.stringify(e)).join('\n') + '\n';
const week = { items: [{ day: '2026-09-25', slot: 'lunch', id: 'bowl', x: 1 }, { day: '2026-09-25', slot: 'dinner', id: 'chili', x: 1.5 }, { day: '2026-09-26', slot: 'lunch', id: 'bowl', x: 1 }], notSaved: ['miso soup'], skipped: [{ day: '2026-09-26', slot: 'dinner', why: 'filled' }] };
const plan = page => page.evaluate(() => JSON.parse(localStorage.getItem('ironlog:config/main') || '{}').diet?.plan || {});

async function open(page, stored = {}) {
  await page.addInitScript(([r, p]) => {
    localStorage.setItem('ironlog:session/admin', 'true');
    localStorage.setItem('ironlog:session/known', 'true'); // the button is drawn for a signed-in account only
    localStorage.setItem('ironlog:assistant-consent', '{"v":1}');
    for (const k of ['hidetip', 'hidelocal', 'hideprogramguide']) localStorage.setItem(`ironlog:${k}`, '1');
    localStorage.setItem('ironlog:recipes/main', JSON.stringify({ schema: 1, items: r }));
    if (Object.keys(p).length) localStorage.setItem('ironlog:config/main', JSON.stringify({ diet: { plan: p } }));
  }, [RECIPES, stored]);
  await page.route('**/api/**', json({ ok: false }, 401));
  await page.route('**/api/sync*', json({ rows: [], cursor: '0', more: false }));
  await page.route('**/api/commands/**', json({ rows: [], cursor: '2' }));
  await page.route('**/api/me', json(me));
  await page.route('**/api/assistant/status', json({ ok: true, on: true, model: 'claude-sonnet-5-5', maxQuestion: 1000, maxMessages: 20 }));
  await page.route('**/api/assistant/chat', route => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: lines({ t: 'tool', name: 'find_saved_foods' }, { t: 'tool', name: 'propose_week' }, { t: 'week', week }, { t: 'answer', text: '5 meals on 2 days.', tools: ['find_saved_foods', 'propose_week'] }) }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await page.getByRole('textbox').first().fill('plan my lunches and dinners');
  await page.getByRole('button', { name: /^Send/ }).click();
}

test('the card lists the days with totals from your own recipes; nothing is in the plan until Add to plan, and Undo takes out exactly those items', async ({ page }) => {
  await open(page, { '2026-09-27': [{ k: 'r', id: 'bowl', s: 'dinner', p: true }] });
  const card = page.getByRole('region', { name: 'Week draft' });
  await expect(card).toBeVisible();
  await expect(card.getByText('Fri, Sep 25')).toBeVisible();
  await expect(card.getByText('1,200 kcal · 85 g protein')).toBeVisible(); // 600 + 1.5 x 400 = 1,200; 40 + 1.5 x 30 = 85, worked out by the app; no number came from the model
  await expect(card.getByText('Skipped')).toBeVisible();
  await expect(card.getByText('Not saved yet: miso soup')).toBeVisible();
  expect(Object.keys(await plan(page))).toEqual(['2026-09-27']);
  await card.getByRole('button', { name: 'Add to plan' }).click();
  await expect(card.getByText(/Added 3 to your plan/)).toBeVisible();
  const added = await plan(page);
  expect(added['2026-09-25']).toHaveLength(2);
  expect(added['2026-09-26']).toEqual([{ k: 'r', id: 'bowl', s: 'lunch', p: true }]);
  expect(added['2026-09-27']).toHaveLength(1);
  await card.getByRole('button', { name: 'Undo' }).click();
  expect(await plan(page)).toEqual({ '2026-09-27': [{ k: 'r', id: 'bowl', s: 'dinner', p: true }] });
});

test('a day that filled up since the draft gives an error and an unchanged plan', async ({ page }) => {
  const full = Array.from({ length: 8 }, (_, i) => ({ k: 'r', id: `x${i}`, s: 'snack', p: true }));
  await open(page, { '2026-09-25': full });
  const card = page.getByRole('region', { name: 'Week draft' });
  await card.getByRole('button', { name: 'Add to plan' }).click();
  await expect(card.getByRole('alert')).toContainText('Friday now holds 8 planned things');
  expect(Object.keys(await plan(page))).toEqual(['2026-09-25']);
});

test('Discard removes the card, writes nothing, and the conversation text stays', async ({ page }) => {
  await open(page);
  const card = page.getByRole('region', { name: 'Week draft' });
  await card.getByRole('button', { name: 'Discard' }).click();
  await expect(card).toHaveCount(0);
  await expect(page.getByText('5 meals on 2 days.')).toBeVisible();
  expect(await plan(page)).toEqual({});
});
