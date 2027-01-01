import { test, expect } from '@playwright/test';

// A draft may use catalog and new exercises (brief ai-assistant-any-exercise, ADR 176, PR 2). A unit test cannot catch this wiring: the pill on each row, the "Save adds" line, Save adding the exercises with the
// program through the real store and sync layer, a refused draft adding nothing, and the card at 320 px. `/api` is scripted; no model is called.
const json = (body, status = 200) => route => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const me = { ok: true, userId: 'u1', account: { kind: 'session', email: 'boss@example.com', name: 'Boss', isAdmin: true, isPaid: false, plan: 'free' } };
const lines = (...events) => events.map(e => JSON.stringify(e)).join('\n') + '\n';
const items = [
  { ex: 'chestpress', sets: 3, reps: 8, phase: 'strength' },
  { ex: 'c:fedb:farmers-walk', sets: 3, seconds: 40, phase: 'iso' },
  { ex: 'new:gitowelhang', sets: 3, seconds: 20, phase: 'iso' },
];
const added = {
  'c:fedb:farmers-walk': { source: 'catalog', name: 'Farmer’s Walk', equipment: 'dumbbell', primary: ['forearms'], secondary: ['abs'] },
  'new:gitowelhang': { source: 'new', name: 'Gi towel hang', equipment: 'bodyweight', primary: ['lats'], secondary: [] },
};
const reply = (draft) => lines({ t: 'tool', name: 'draft_program' }, { t: 'draft', draft, left: {}, note: '' }, { t: 'answer', text: 'Here is a draft.', tools: ['draft_program'] });

async function open(page, body) {
  await page.addInitScript(() => {
    localStorage.setItem('ironlog:session/admin', 'true');
    for (const k of ['hidetip', 'hidelocal', 'hideprogramguide']) localStorage.setItem(`ironlog:${k}`, '1');
    localStorage.setItem('ironlog:flag:apiSync', 'true');
    localStorage.setItem('ironlog:session/known', 'true');
    localStorage.setItem('ironlog:assistant-consent', '{"v":1}');
  });
  await page.route('**/api/**', json({ ok: false }, 401));
  const base = { client_updated_at: '2026-01-05T10:00:00Z', version: 1, deleted_at: null };
  await page.route('**/api/sync*', json({ rows: [{ table: 'config', key: 'main', data: { ex: { chestpress: { n: 'Chest Press', eq: 'machine' } } }, ...base, seq: '1' }], cursor: '1', more: false }));
  await page.route('**/api/commands/**', json({ rows: [], cursor: '2' }));
  await page.route('**/api/me', json(me));
  await page.route('**/api/assistant/status', json({ ok: true, on: true, model: 'claude-sonnet-5-5', maxQuestion: 1000, maxMessages: 20 }));
  await page.route('**/api/assistant/chat', route => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body }));
  await page.goto('/#/board');
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await page.getByRole('button', { name: 'Draft a program' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Draft it' }).click();
}

test('the card marks each exercise as library, catalog or new, says what Save adds, and Save adds them with the program', async ({ page }) => {
  await open(page, reply({ title: 'Grappler', days: [{ title: 'Pull', items }], added }));
  const card = page.getByRole('region', { name: 'Draft program: Grappler' });
  await expect(card.getByText('1 days, 3 exercises, from your library, the catalog and new ones.')).toBeVisible();
  const row = name => card.getByRole('listitem').filter({ hasText: name });
  await expect(row('Chest Press').getByText('In your library')).toBeVisible();
  await expect(row('Farmer’s Walk').getByText('Catalog', { exact: true })).toBeVisible();
  await expect(row('Gi towel hang').getByText('New, check this')).toBeVisible();
  await expect(row('Gi towel hang').getByText('Proposed: Bodyweight · Lats.')).toBeVisible();
  await expect(card.getByText('Save adds 2 exercises to your library: Farmer’s Walk, Gi towel hang.')).toBeVisible();
  await card.getByRole('button', { name: 'Save as a new program' }).click();
  await expect(card.getByText('Saved as “Grappler (draft)”. 2 exercises were added to your library.')).toBeVisible();
  await expect(card.getByText('To undo: delete the program, then delete the added exercises in Settings > Your exercises.')).toBeVisible();
  await card.getByRole('button', { name: 'Open in the editor' }).click();
  await expect(page).toHaveURL(/#\/program/);
  await expect(page.getByText('Gi towel hang').first()).toBeVisible();
  await expect(page.getByText('Farmer’s Walk').first()).toBeVisible();
});

test('a draft that names a catalog id nobody described cannot be saved, and nothing is added', async ({ page }) => {
  await open(page, reply({ title: 'Forged', days: [{ title: 'Pull', items: [items[0], { ex: 'c:forged:1', sets: 3, reps: 8, phase: 'hyp' }] }] }));
  const card = page.getByRole('region', { name: 'Draft program: Forged' });
  await expect(card.getByRole('alert')).toContainText('no longer in your library');
  await expect(card.getByRole('button', { name: 'Save as a new program' })).toBeDisabled();
});

test('the card has no sideways scroll at 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page, reply({ title: 'Grappler', days: [{ title: 'Pull', items }], added }));
  const card = page.getByRole('region', { name: 'Draft program: Grappler' });
  await expect(card).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
