import { test, expect } from '@playwright/test';

// Assistant Phase 2 (brief ai-assistant-phase-2, ADR 163): the request form, the draft card and Save. A unit test cannot catch the wiring this checks: the chip and the
// sheet's focus, the form becoming one chat message, the card's folds, Save adding one program to the library while the Board stays as it was, and a draft that is gone
// after a reload. There is no real API behind `vite preview`, so /api is scripted; no model is called.
const json = (body, status = 200) => route => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const me = { ok: true, userId: 'u1', account: { kind: 'session', email: 'boss@example.com', name: 'Boss', isAdmin: true, isPaid: false, plan: 'free' } };
const lines = (...events) => events.map(e => JSON.stringify(e)).join('\n') + '\n';
const draft = { title: 'Upper lower', days: [
  { title: 'Upper', items: [{ ex: 'chestpress', sets: 3, reps: 8, phase: 'strength', suggestedLb: 90 }, { ex: 'latpd', sets: 3, reps: 10, phase: 'hyp' }] },
  { title: 'Lower', items: [{ ex: 'legext', sets: 3, seconds: 30, phase: 'iso' }] },
] };
const reply = (extra = {}) => lines({ t: 'tool', name: 'draft_program' }, { t: 'draft', draft, left: { unknown: 1, repeats: 0, invalid: 0, emptyDays: 0, extraDays: 0 }, note: 'I left out 1 exercise that is not in your library.', ...extra }, { t: 'answer', text: 'Here is a two-day draft.', tools: ['draft_program'] });

async function open(page, routes = async () => {}) {
  await page.addInitScript(() => {
    localStorage.setItem('ironlog:session/admin', 'true');
    for (const k of ['hidetip', 'hidelocal', 'hideprogramguide']) localStorage.setItem(`ironlog:${k}`, '1');
    localStorage.setItem('ironlog:flag:apiSync', 'true');
    localStorage.setItem('ironlog:session/known', 'true');
    localStorage.setItem('ironlog:assistant-consent', '{"v":1}');
  });
  await page.route('**/api/**', json({ ok: false }, 401));
  const base = { client_updated_at: '2026-01-05T10:00:00Z', version: 1, deleted_at: null };
  const ex = { chestpress: { n: 'Chest Press', eq: 'machine' }, latpd: { n: 'Lat Pulldown', eq: 'cable' }, legext: { n: 'Leg Extension ISO hold', eq: 'machine' } }; // the library the draft's ids must be in
  await page.route('**/api/sync*', json({ rows: [{ table: 'config', key: 'main', data: { ex }, ...base, seq: '1' }], cursor: '1', more: false }));
  await page.route('**/api/commands/**', json({ rows: [], cursor: '2' }));
  await page.route('**/api/me', json(me));
  await page.route('**/api/assistant/status', json({ ok: true, on: true, model: 'claude-sonnet-5-5', maxQuestion: 1000, maxMessages: 20 }));
  await routes();
  await page.goto('/#/board');
  await page.getByRole('button', { name: 'Open the assistant' }).click();
}

test('the chip opens the form, which sends one normal message; the card folds, Save adds one program and Discard removes it', async ({ page }) => {
  const sent = [];
  await open(page, () => page.route('**/api/assistant/chat', route => { sent.push(route.request().postDataJSON()); return route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: reply() }); }));
  const chip = page.getByRole('button', { name: 'Draft a program' });
  await chip.click();
  const dlg = page.getByRole('dialog', { name: 'Draft a program' });
  await expect(dlg).toBeVisible();
  await expect(dlg.getByText('Sent to Anthropic with this request')).toBeVisible();
  await dlg.getByLabel('Things to avoid (optional)').fill('x'.repeat(250));
  await expect(dlg.getByLabel('Things to avoid (optional)')).toHaveValue('x'.repeat(200)); // stops at 200
  await expect(dlg.getByText('0 characters left')).toBeVisible();
  await dlg.getByRole('button', { name: 'Cancel' }).click();
  await expect(dlg).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Assistant' })).toBeVisible(); // Cancel swaps the chat sheet back in
  await chip.click();
  await dlg.getByLabel('Goal').fill('build muscle');
  await dlg.getByLabel('Days a week').selectOption('2');
  await dlg.getByRole('button', { name: 'Draft it' }).click();
  expect(sent[0].messages).toHaveLength(1);
  expect(sent[0].messages[0].content).toContain('Draft me a 2-day workout program. Goal: build muscle.');
  expect(sent[0]).not.toHaveProperty('draft'); // a new request carries no draft
  const card = page.getByRole('region', { name: 'Draft program: Upper lower' });
  await expect(card).toBeVisible();
  await expect(card.getByText('I left out 1 exercise that is not in your library.')).toBeVisible();
  await expect(card.getByText('3 × 8')).toBeVisible(); // Day 1 is open
  await expect(card.getByText('suggested 90 lb, not saved')).toBeVisible();
  await expect(card.getByText('3 × 30 s')).toHaveCount(0); // Day 2 is folded
  await card.getByRole('button', { name: /Day 2: Lower/ }).click();
  await expect(card.getByText('3 × 30 s')).toBeVisible();
  await expect(card.getByRole('button', { name: /Day 1: Upper/ })).toHaveAttribute('aria-expanded', 'true');
  await card.getByRole('button', { name: 'Discard' }).click();
  await expect(card).toHaveCount(0);
  await expect(page.getByLabel('Your question')).toBeFocused(); // the card is gone: focus goes to the chat box
});

test('a card goes back with revise only after Change this draft; the form and a plain question never send it', async ({ page }) => {
  const sent = [];
  const plain = lines({ t: 'answer', text: 'Your squat is going well.', tools: [] });
  await open(page, () => page.route('**/api/assistant/chat', route => { const body = route.request().postDataJSON(); sent.push(body); const text = String(body.messages.at(-1).content); return route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: text.startsWith('Draft me') || body.revise ? reply({ request: { goal: 'strength', daysPerWeek: 2, minutes: 45, equipment: [], avoid: '' } }) : plain }); }));
  const fill = async () => { await page.getByRole('button', { name: 'Draft a program' }).click(); const dlg = page.getByRole('dialog', { name: 'Draft a program' }); await dlg.getByLabel('Goal').fill('strength'); await dlg.getByRole('button', { name: 'Draft it' }).click(); };
  await fill();
  const card = page.getByRole('region', { name: 'Draft program: Upper lower' });
  await expect(card).toBeVisible();
  await page.getByLabel('Your question').fill('how is my squat going');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('log').getByText('how is my squat going')).toBeVisible();
  expect(sent[1]).not.toHaveProperty('draft'); // a plain question carries no card
  expect(sent[1]).not.toHaveProperty('revise');
  await card.getByRole('button', { name: 'Change this draft' }).click();
  await expect(page.getByText('Changing “Upper lower”')).toBeVisible();
  await page.getByLabel('Your question').fill('make Day 2 shorter');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect.poll(() => sent.length).toBe(3);
  await expect(page.getByRole('region', { name: 'Draft program: Upper lower' })).toHaveCount(2); // the changed draft is a new card
  expect(sent[2].revise).toBe(true);
  expect(sent[2].draft.title).toBe('Upper lower');
  expect(sent[2].draftsMade).toBe(1);
  expect(sent[2]).toHaveProperty('draftRequest');
  await expect(page.getByText('Compared with the draft it changed: the same exercises')).toHaveCount(1); // only the changed card says what changed; the first has no line
});

test('Save adds exactly one program to the library and the Board is as it was; the card then offers only Open in the editor', async ({ page }) => {
  await open(page, () => page.route('**/api/assistant/chat', route => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: reply() })));
  await page.keyboard.press('Escape'); // the chat is a sheet over the Board: close it to read the Board
  const board = async () => { await page.goto('/#/board'); await expect(page.locator('#tab-board')).toHaveAttribute('aria-selected', 'true'); return page.locator('.board, main').first().innerText(); };
  const before = await board();
  await page.goto('/#/board');
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await page.getByRole('button', { name: 'Draft a program' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Draft it' }).click();
  const card = page.getByRole('region', { name: 'Draft program: Upper lower' });
  await expect(card.getByRole('status')).toHaveCount(1); // the status region is on the page before its text, so the text is announced
  await expect(card.getByRole('status')).toHaveText('');
  await card.getByRole('button', { name: 'Save as a new program' }).click();
  await expect(card.getByText('Saved as “Upper lower (draft)”')).toBeVisible();
  await expect(card.getByRole('heading', { name: 'Upper lower' })).toBeFocused(); // the Save button is gone: focus goes to the card heading
  await expect(card.getByRole('button', { name: /^Load/ })).toHaveCount(0); // putting it on the Board is a separate step
  await expect(card.getByRole('button', { name: 'Save as a new program' })).toHaveCount(0);
  await card.getByRole('button', { name: 'Open in the editor' }).click();
  await expect(page).toHaveURL(/#\/program/);
  await expect(page.getByText('Upper lower (draft)').first()).toBeVisible(); // Open in the editor points the editor at the saved program
  expect(await board()).toBe(before);
});

test('a reload loses the draft; an account that is not an admin gets the chip', async ({ page, browser }) => {
  await open(page, () => page.route('**/api/assistant/chat', route => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: reply() })));
  await page.getByRole('button', { name: 'Draft a program' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Draft it' }).click();
  await expect(page.getByRole('region', { name: 'Draft program: Upper lower' })).toBeVisible();
  await expect(page.getByText('Not saved yet.')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await expect(page.getByRole('region', { name: /Draft program/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Draft a program' })).toBeVisible();
  const other = await (await browser.newContext()).newPage();
  await other.addInitScript(() => { for (const k of ['hidetip', 'hidelocal', 'hideprogramguide']) localStorage.setItem(`ironlog:${k}`, '1'); localStorage.setItem('ironlog:assistant-consent', '{"v":1}'); localStorage.setItem('ironlog:flag:apiSync', 'true'); localStorage.setItem('ironlog:session/known', 'true'); });
  await other.route('**/api/**', json({ ok: false }, 401));
  await other.route('**/api/me', json({ ...me, account: { ...me.account, isAdmin: false } }));
  await other.route('**/api/sync*', json({ rows: [], cursor: '0', more: false })); // a live session: an expired one draws no button
  await other.route('**/api/assistant/status', json({ ok: true, on: true, model: 'claude-sonnet-5-5', maxQuestion: 1000, maxMessages: 20 }));
  await other.goto('/#/board');
  await other.getByRole('button', { name: 'Open the assistant' }).click();
  await expect(other.getByRole('button', { name: 'Draft a program' })).toBeVisible();
  await other.context().close();
});

test('the days a card had open are kept when the sheet is closed and opened again', async ({ page }) => {
  await open(page, () => page.route('**/api/assistant/chat', route => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: reply() })));
  await page.getByLabel('Your question').fill('draft me a program');
  await page.getByRole('button', { name: 'Send' }).click();
  const card = page.getByRole('region', { name: 'Draft program: Upper lower' });
  await card.getByRole('button', { name: /Day 2: Lower/ }).click();
  await page.getByRole('button', { name: 'Close the assistant' }).click();
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await expect(card.getByRole('button', { name: /Day 2: Lower/ })).toHaveAttribute('aria-expanded', 'true');
  await expect(card.getByRole('button', { name: /Day 1: Upper/ })).toHaveAttribute('aria-expanded', 'true');
});

test('at 320 px the form and the card do not run off the page', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page, () => page.route('**/api/assistant/chat', route => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: reply() })));
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await page.getByRole('button', { name: 'Draft a program' }).click();
  await expect(page.getByRole('dialog', { name: 'Draft a program' })).toBeVisible();
  expect(await fits()).toBe(true);
  await page.getByRole('dialog').getByRole('button', { name: 'Draft it' }).click();
  await expect(page.getByRole('region', { name: 'Draft program: Upper lower' })).toBeVisible();
  expect(await fits()).toBe(true);
});
