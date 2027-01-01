import { test, expect } from '@playwright/test';

// The History view inside the assistant sheet (brief ai-assistant-chat-restyle-history, synced since ADR 210). A unit test cannot catch what this checks: the view swapping inside the one sheet, the saved
// conversation surviving a reload, the header at phone and desktop width, Back and Escape closing the sheet, and that a saved chat is sent to the account. /api is scripted (two real devices: e2e-sync/assistantChats.spec.js).
const json = (body, status = 200) => route => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const me = { ok: true, userId: 'u1', account: { kind: 'session', email: 'boss@example.com', name: 'Boss', isAdmin: true, isPaid: false, plan: 'free' } };
const btn = page => page.getByRole('button', { name: 'Open the assistant' });
const answer = (text, extra = {}) => route => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: JSON.stringify({ t: 'answer', text, tools: [], ...extra }) + '\n' });

async function open(page, { scheme = 'light', reply = answer('Your bench is steady.'), seed } = {}) {
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
  await page.addInitScript(seedKeys => {
    if (sessionStorage.getItem('seeded')) return; // a reload must not seed again
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('ironlog:session/admin', 'true');
    for (const k of ['hidetip', 'hidelocal', 'hideprogramguide']) localStorage.setItem('ironlog:' + k, '1');
    localStorage.setItem('ironlog:flag:apiSync', 'true');
    localStorage.setItem('ironlog:session/known', 'true');
    localStorage.setItem('ironlog:assistant-consent', '{"v":1}');
    if (seedKeys) for (const [k, v] of Object.entries(seedKeys)) localStorage.setItem('ironlog:' + k, JSON.stringify(v));
  }, seed ?? null);
  const calls = [];
  page.on('request', r => { if (r.url().includes('/api/')) calls.push(`${r.method()} ${new URL(r.url()).pathname}`); });
  await page.route('**/api/**', json({ ok: false }, 401));
  // A finished chat is sent to the account (ADR 210). Nothing is scripted to answer, so it waits on the device, where History reads it; a 401 would pause the sync and hide the button.
  await page.route('**/api/commands/**', route => route.abort());
  await page.route('**/api/sync*', json({ rows: [], cursor: '0', more: false }));
  await page.route('**/api/me', json(me));
  await page.route('**/api/assistant/status', json({ ok: true, on: true, model: 'claude-sonnet-5-5', maxQuestion: 1000, maxMessages: 20 }));
  await page.route('**/api/assistant/chat', reply);
  await page.goto('/#/board');
  await page.evaluate(() => document.fonts.ready);
  return calls;
}
const ask = async (page, q) => { await page.getByLabel('Your question').fill(q); await page.getByRole('button', { name: 'Send' }).click(); await expect(page.getByRole('log').getByText('Your bench is steady.').last()).toBeVisible(); };
const history = page => page.getByRole('button', { name: 'History' });

test('a finished chat is in History, after closing the sheet and after a reload; opening shows the chat, never History', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page);
  await btn(page).click();
  await ask(page, 'Which exercises have stalled?');
  await page.getByRole('button', { name: 'Close the assistant' }).click();
  await btn(page).click();
  await expect(page.getByRole('log')).toBeVisible(); // the chat, not History
  await page.reload();
  await btn(page).click();
  await expect(page.getByRole('log').getByText('Which exercises')).toHaveCount(0); // a reload starts the chat empty
  await history(page).click();
  const row = page.locator('.asst-hist-open', { hasText: 'Which exercises have stalled' });
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
  await expect(row).toContainText('Your bench is steady.');
  await expect(page.getByText('Saved to your account and shown on all your devices')).toBeVisible();
  await row.click();
  await expect(page.getByRole('log').getByText('Which exercises have stalled?')).toBeVisible();
  await expect(page.getByLabel('Your question')).toBeFocused();
});

test('phone: icon buttons with spoken names, Back swaps the same sheet, Escape and phone Back close the whole sheet; no address', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await open(page);
  await btn(page).click();
  await ask(page, 'one');
  const sheet = page.locator('.sheet.asstsheet');
  await expect(history(page)).toBeVisible();
  expect((await history(page).boundingBox()).width).toBeLessThanOrEqual(48);
  const before = await sheet.boundingBox();
  const hash = await page.evaluate(() => location.hash);
  await history(page).click();
  await expect(page.getByRole('heading', { name: 'History' })).toBeVisible();
  expect(await page.evaluate(() => location.hash)).toBe(hash);
  expect(await sheet.boundingBox()).toEqual(before); // the same sheet, not closed and reopened
  const header = await page.locator('.asst-hist .asst-top').boundingBox();
  expect(header.x + header.width).toBeLessThanOrEqual(360);
  await page.getByRole('button', { name: 'Back to the chat' }).click();
  await expect(page.getByRole('log')).toBeVisible();
  await history(page).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.asstsheet')).toHaveCount(0);
  await btn(page).click();
  await expect(page.getByRole('log')).toBeVisible(); // reopened on the chat
  await history(page).click();
  await page.goBack();
  await expect(page.locator('.asstsheet')).toHaveCount(0);
  expect(await page.evaluate(() => location.hash)).toBe(hash);
});

for (const scheme of ['light', 'dark']) {
  test(`desktop 1280 ${scheme}: the header has words, the list sits in the side panel`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page, { scheme });
    await btn(page).click();
    await ask(page, 'two');
    await expect(history(page)).toContainText('History');
    await history(page).click();
    const b = await page.locator('.sheet.asstsheet').boundingBox();
    expect(Math.round(b.width)).toBe(380);
    await expect(page.getByRole('searchbox', { name: 'Search conversations' })).toBeVisible();
    await page.screenshot({ path: `test-results/assistant-history-${scheme}.png` });
  });
}

test('search, delete with Undo, delete for good, and Clear all asks first', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const reply = answer('Your bench is steady.');
  await open(page, { reply });
  await btn(page).click();
  await ask(page, 'Is my weekly volume balanced?');
  await page.getByRole('button', { name: 'New conversation' }).click();
  await ask(page, 'Which exercises have stalled?');
  await history(page).click();
  const rows = page.locator('.asst-hist-row');
  await expect(rows).toHaveCount(2);
  await page.getByRole('searchbox', { name: 'Search conversations' }).fill('stalled');
  await expect(rows).toHaveCount(1);
  await page.getByRole('searchbox', { name: 'Search conversations' }).fill('zzz');
  await expect(page.getByText('No conversation has those words.')).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search conversations' }).fill('');
  await page.getByRole('button', { name: 'Delete Which exercises have stalled?' }).click();
  await expect(rows).toHaveCount(1);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(rows).toHaveCount(2);
  await page.getByRole('button', { name: 'Delete Is my weekly volume balanced?' }).click();
  await expect(rows).toHaveCount(1);
  await page.reload();
  await btn(page).click();
  await history(page).click();
  await expect(page.locator('.asst-hist-row')).toHaveCount(1); // a deleted conversation stays gone
  await page.getByRole('button', { name: /Clear all/ }).click();
  await expect(page.getByRole('alertdialog')).toContainText('Clear all history?');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('.asst-hist-row')).toHaveCount(1);
  await page.getByRole('button', { name: /Clear all/ }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Clear all history' }).click();
  await expect(page.getByText('Your conversations will show here')).toBeVisible();
});

test('a saved draft shows as saved on reopening, History sends no request of its own, and an answer on its way disables opening', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const draft = { draft: { title: 'Upper four', days: [{ title: 'Day 1', items: [{ ex: 'bench', sets: 3, reps: 5, phase: 'strength' }] }] }, left: { unknown: 0, repeats: 0, invalid: 0, extraNew: 0, emptyDays: 0, extraDays: 0, missingDays: 0 }, note: '' };
  const seed = { 'assistant-history': { v: 1, owner: 'u1', items: [{ id: 'a', at: Date.now(), title: 'Draft me a program', turns: [{ role: 'user', content: 'Draft me a program' }, { role: 'assistant', content: 'Here you go.', draft: { event: draft, names: { bench: 'Bench' }, saved: { id: 'p1', name: 'Upper four (draft)', added: 0 }, frozen: [{ title: 'Day 1', rows: [{ id: 'bench', name: 'Bench', rx: '3 x 5', lastLb: null, suggestedLb: null, source: 'library', finalId: 'bench', detail: '' }] }] } }] }] } };
  const calls = await open(page, { seed, reply: route => setTimeout(() => answer('Late answer')(route), 1500) });
  await btn(page).click();
  await history(page).click();
  await expect(page.locator('.asst-hist-tag')).toHaveText('Draft');
  const n = calls.filter(c => c.includes('/api/assistant/chat')).length;
  await page.locator('.asst-hist-open').click();
  await expect(page.getByRole('region', { name: /Draft program/ })).toBeVisible();
  await expect(page.getByText(/Saved as “Upper four/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save as a new program' })).toHaveCount(0); // saved: no second Save
  expect(calls.filter(c => c.includes('/api/assistant/chat')).length).toBe(n); // opening History or a chat asks nothing
  await page.getByLabel('Your question').fill('And now?');
  await page.getByRole('button', { name: 'Send' }).click();
  await history(page).click();
  await expect(page.getByText('An answer is on its way')).toBeVisible();
  await expect(page.locator('.asst-hist-open').first()).toBeDisabled();
});

test('another account on the same browser sees none of it, and chatting works when the browser will not keep it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const seed = { 'sync/owner': { userId: 'someone-else' }, 'assistant-history': { v: 1, owner: 'someone-else', items: [{ id: 'a', at: Date.now(), title: 'Old', turns: [{ role: 'user', content: 'Old' }, { role: 'assistant', content: 'x' }] }] } };
  await open(page, { seed });
  await btn(page).click();
  await history(page).click();
  await expect(page.getByText('Your conversations will show here')).toBeVisible();
  await page.getByRole('button', { name: 'Back to the chat' }).click();
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('full'); }; });
  await ask(page, 'hello');
  await history(page).click();
  await expect(page.getByText('Chats can’t be kept in this browser')).toBeVisible();
});

test('a chat this device kept before the sync is sent to the account, and a delete is sent even when the browser will not keep it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const seed = { 'sync/owner': { userId: 'u1' }, 'assistant-history': { v: 1, owner: 'u1', items: [{ id: 'a', at: Date.now(), title: 'Old question', turns: [{ role: 'user', content: 'Old question' }, { role: 'assistant', content: 'x' }] }] } };
  const calls = await open(page, { seed });
  await btn(page).click();
  await history(page).click();
  await expect(page.locator('.asst-hist-row')).toHaveCount(1);
  await expect.poll(() => calls).toContain('POST /api/commands/save-list-item');
  expect(await page.evaluate(() => localStorage.getItem('ironlog:assistant-history'))).toBeNull();
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('full'); }; });
  await page.getByRole('button', { name: 'Delete Old question' }).click();
  await expect(page.locator('.asst-hist-row')).toHaveCount(0);
});
