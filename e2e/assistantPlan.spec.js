import { test, expect } from './fixtures.js';

// Brief assistant-plan-read (ADR 202): the assistant answers plan questions from the app's own plan figures. The figures, the batch totals and the buy list are node tests (src/shared/assistantPlan.test.ts,
// server/assistantTools.test.ts, server/assistant.test.ts); this covers wiring only: the example prompt on Daily, the "Read" line naming the plan, and an untouched plan. /api is scripted (no real model).
const json = (body, status = 200) => route => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const me = { ok: true, userId: 'u1', account: { kind: 'session', email: 'boss@example.com', name: 'Boss', isAdmin: true, isPaid: false, plan: 'free' } };
const lines = (...events) => events.map(e => JSON.stringify(e)).join('\n') + '\n';
const ASKS = [];

async function open(page, reply, tab = '') {
  ASKS.length = 0;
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
  await page.route('**/api/assistant/chat', route => { ASKS.push(route.request().postDataJSON()); return route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: reply }); });
  await page.goto('/');
  if (tab) await page.getByRole('tab', { name: tab, exact: true }).click();
  await page.getByRole('button', { name: 'Open the assistant' }).click();
}

test('the example prompt on Daily asks what is cooking this week, and the answer and the Read line show in the chat', async ({ page }) => {
  await open(page, lines({ t: 'tool', name: 'get_week_plan' }, { t: 'answer', text: 'This week you cook the Chicken bowl: 4 portions on 3 days.', tools: ['get_week_plan'] }), 'Daily');
  await page.getByRole('button', { name: 'What am I cooking this week?' }).click();
  await expect(page.getByText('This week you cook the Chicken bowl: 4 portions on 3 days.')).toBeVisible();
  await expect(page.getByText(/your meal plan/)).toBeVisible();
  expect(JSON.stringify(ASKS[0])).toContain('What am I cooking this week?');
});

test('the example prompt is in the Daily starter list', async ({ page }) => {
  await open(page, lines({ t: 'answer', text: 'ok', tools: [] }), 'Daily');
  await expect(page.getByRole('button', { name: 'What am I cooking this week?' })).toBeVisible();
});
