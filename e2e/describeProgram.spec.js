import { test, expect } from '@playwright/test';

// "Describe what you want" at the top of Create a program (brief describe-a-program). A unit test cannot catch what this checks: the swap from one sheet to the other, what Back and Close leave
// behind, and that the entry is drawn only for an account the assistant would answer. /api is scripted (there is no real API behind `vite preview`).
const json = (body, status = 200) => route => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const me = (account = {}) => ({ ok: true, userId: 'u1', account: { kind: 'session', email: 'boss@example.com', name: 'Boss', isAdmin: false, isPaid: false, plan: 'free', ...account } });
const entry = page => page.getByRole('button', { name: /^Describe what you want/ });
const title = page => page.getByRole('heading', { name: 'Create a program' });

async function open(page, { known = true, suspended = false } = {}) {
  await page.addInitScript(signedIn => {
    for (const k of ['hidetip', 'hidelocal', 'hideprogramguide']) localStorage.setItem(`ironlog:${k}`, '1');
    if (!signedIn) return;
    localStorage.setItem('ironlog:flag:apiSync', 'true');
    localStorage.setItem('ironlog:session/known', 'true');
  }, known);
  await page.route('**/api/**', json({ ok: false }, 401));
  await page.route('**/api/sync*', json({ rows: [], cursor: '0', more: false }));
  await page.route('**/api/me', json(me(suspended ? { suspended: true } : {})));
  await page.route('**/api/assistant/status', json({ ok: true, on: true, model: 'claude-sonnet-5-5', maxQuestion: 1000, maxMessages: 20 }));
  await page.goto('/#/program');
  await page.evaluate(() => document.fonts.ready);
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
    await page.goBack(); // the sheet's history entry was taken back with it: one more Back leaves the screen, it does not bring a sheet back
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
