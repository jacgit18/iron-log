import { test, expect } from '@playwright/test';

// "Describe what you want" at the top of Create a program (brief describe-a-program). A unit test cannot catch what this checks: the swap from one sheet to the other, what Back and Close leave
// behind, and that the entry is drawn only for an account the assistant would answer. /api is scripted (there is no real API behind `vite preview`).
const json = (body, status = 200) => route => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const me = (account = {}) => ({ ok: true, userId: 'u1', account: { kind: 'session', email: 'boss@example.com', name: 'Boss', isAdmin: false, isPaid: false, plan: 'free', ...account } });
const entry = page => page.getByRole('button', { name: /^Describe what you want/ });
const title = page => page.getByRole('heading', { name: 'Create a program' });

async function open(page, { known = true, suspended = false, rows = [] } = {}) {
  await page.addInitScript(signedIn => {
    for (const k of ['hidetip', 'hidelocal', 'hideprogramguide']) localStorage.setItem(`ironlog:${k}`, '1');
    if (!signedIn) return;
    localStorage.setItem('ironlog:flag:apiSync', 'true');
    localStorage.setItem('ironlog:session/known', 'true');
  }, known);
  await page.route('**/api/**', json({ ok: false }, 401));
  await page.route('**/api/sync*', json({ rows, cursor: rows.length ? '1' : '0', more: false }));
  await page.route('**/api/me', json(me(suspended ? { suspended: true } : {})));
  await page.route('**/api/assistant/status', json({ ok: true, on: true, model: 'claude-sonnet-5-5', maxQuestion: 1000, maxMessages: 20 }));
  await page.goto('/#/board');
  await page.evaluate(() => document.fonts.ready);
  await page.click('#tab-program'); // a screen below Program in history, so a Back too many or too few shows
  await expect(page).toHaveURL(/#\/program/);
}
const openCreate = async page => {
  await page.getByRole('button', { name: 'New program' }).click(); // the header button or a phone's pill, whichever this width has
  await expect(title(page)).toBeVisible();
};

for (const [label, width, height] of [['phone', 390, 800], ['desktop', 1280, 800]]) {
  test(`${label}: the entry sits above Start from and opens the assistant, asked from Program; Back and Close leave no sheet behind`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await openCreate(page);
    const address = page.url().replace(/^[^#]*/, ''); // the Program tab's own address (#/program/a): opening and leaving the assistant must not change it
    expect(address).toMatch(/^#\/program/);
    await expect(entry(page)).toContainText('The assistant drafts it. You review, then save.');
    await expect(page.locator('input[name=np-start]:checked')).toBeFocused(); // Enter right after opening still creates, as before the entry
    const e = await entry(page).boundingBox();
    const start = await page.getByRole('group', { name: 'Start from' }).boundingBox();
    expect(e.height).toBeGreaterThanOrEqual(44);
    expect(await entry(page).evaluate(el => el.scrollHeight <= el.clientHeight && el.lastElementChild.getBoundingClientRect().bottom <= el.getBoundingClientRect().bottom - 4)).toBe(true); // the tall sheet must not squeeze the two lines onto the border
    expect(e.y + e.height).toBeLessThanOrEqual(start.y);

    const chat = page.getByRole('dialog', { name: 'Assistant' });
    await entry(page).click();
    await expect(chat).toBeVisible();
    await expect(title(page)).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await expect(chat.getByText('Asking from Program')).toBeVisible();

    await page.goBack();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(page.url().endsWith(address)).toBe(true);
    await expect(page.getByRole('button', { name: 'Open the assistant' })).toBeFocused();

    await openCreate(page);
    await entry(page).click();
    await chat.getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(page.url().endsWith(address)).toBe(true);
    await page.goBack(); // Close took the sheet's history entry with it, so this one Back is already the screen before Program
    await expect(page).toHaveURL(/#\/board/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
}

test('the entry is in step 1 only, and it does not submit the form', async ({ page }) => {
  await open(page);
  await openCreate(page);
  await expect(entry(page)).toHaveAttribute('type', 'button');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(page.getByRole('heading', { name: / is ready$/ })).toBeVisible();
  await expect(entry(page)).toHaveCount(0);
});

for (const [who, opts] of [['signed out', { known: false }], ['a suspended account', { suspended: true }]]) {
  test(`${who}: the sheet is as before`, async ({ page }) => {
    await open(page, opts);
    if (opts.suspended) await expect(page.getByText('This account is suspended.')).toBeVisible();
    await openCreate(page);
    await expect(page.getByRole('radio', { name: /blank/i })).toBeVisible();
    await expect(entry(page)).toHaveCount(0);
  });
}

test('an expired session: the sheet is as before', async ({ page }) => {
  await open(page);
  await openCreate(page);
  await expect(entry(page)).toBeVisible(); // signed in, with its data synced
  await page.route('**/api/**', json({ ok: false }, 401)); // the session expires: sync pauses for auth
  await page.reload();
  await expect(page.getByText('Sign in to sync.', { exact: false })).toBeVisible();
  await openCreate(page);
  await expect(page.getByRole('radio', { name: /blank/i })).toBeVisible();
  await expect(entry(page)).toHaveCount(0);
});

test('a draft saved from here opens in the editor, not over it with Program A', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ironlog:assistant-consent', '{"v":1}'));
  const draft = { title: 'Upper lower', days: [{ title: 'Upper', items: [{ ex: 'chestpress', sets: 3, reps: 8, phase: 'strength' }] }] };
  const row = { table: 'config', key: 'main', data: { ex: { chestpress: { n: 'Chest Press', eq: 'machine' } } }, client_updated_at: '2026-01-05T10:00:00Z', version: 1, deleted_at: null, seq: '1' };
  await open(page, { rows: [row] });
  await page.route('**/api/commands/**', json({ rows: [], cursor: '2' }));
  const events = [{ t: 'draft', draft, left: { unknown: 0, repeats: 0, invalid: 0, emptyDays: 0, extraDays: 0 } }, { t: 'answer', text: 'Here is a draft.', tools: ['draft_program'] }];
  await page.route('**/api/assistant/chat', route => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: events.map(e => JSON.stringify(e)).join('\n') + '\n' }));
  await openCreate(page);
  await entry(page).click();
  await page.getByRole('button', { name: 'Draft a program' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Draft it' }).click();
  const card = page.getByRole('region', { name: 'Draft program: Upper lower' });
  await card.getByRole('button', { name: 'Save as a new program' }).click();
  await card.getByRole('button', { name: 'Open in the editor' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Upper lower (draft) · Day 1' })).toBeVisible();
  await expect(page).toHaveURL(/#\/program$/); // a saved program has no address of its own, and A's must not come back
  await page.goBack();
  await expect(page).toHaveURL(/#\/board/);
});
