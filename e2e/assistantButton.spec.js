import { test, expect } from '@playwright/test';

// The round assistant button (brief ai-assistant-floating-button, ADR 179). A unit test cannot catch what this checks: real bounding boxes next to the Rest timer circle, the header's + New program and
// the running timer bar, at phone and desktop widths in both themes, and where the button is hidden. /api is scripted (there is no real API behind `vite preview`).
const json = (body, status = 200) => route => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const me = (account = {}) => ({ ok: true, userId: 'u1', account: { kind: 'session', email: 'boss@example.com', name: 'Boss', isAdmin: true, isPaid: false, plan: 'free', ...account } });
const btn = page => page.getByRole('button', { name: 'Open the assistant' });
const box = async loc => { const b = await loc.boundingBox(); expect(b).not.toBeNull(); return b; };
const apart = (a, b) => a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

async function open(page, path, { admin = true, scheme = 'light' } = {}) {
  await page.emulateMedia({ colorScheme: scheme });
  await page.addInitScript(isAdmin => {
    if (isAdmin) localStorage.setItem('ironlog:session/admin', 'true');
    for (const k of ['hidetip', 'hidelocal', 'hideprogramguide']) localStorage.setItem('ironlog:' + k, '1');
    localStorage.setItem('ironlog:flag:apiSync', 'true');
    localStorage.setItem('ironlog:session/known', 'true');
  }, admin);
  await page.route('**/api/**', json({ ok: false }, 401));
  await page.route('**/api/sync*', json({ rows: [], cursor: '0', more: false }));
  await page.route('**/api/me', json(me({ isAdmin: admin })));
  await page.route('**/api/assistant/status', json({ ok: true, on: true, model: 'claude-sonnet-5-5', maxQuestion: 1000, maxMessages: 20 }));
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
}

for (const scheme of ['light', 'dark']) {
  for (const [w, h] of [[390, 800], [320, 700]]) {
    test(`phone ${w}px ${scheme}: the Rest timer circle sits left of the button, + New program clears it, and nothing leaves the screen or covers the tab bar`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await open(page, '/#/board', { scheme });
      await expect(btn(page)).toBeVisible();
      const b = await box(btn(page));
      expect(b.width).toBeGreaterThanOrEqual(44);
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(b.x + b.width).toBeLessThanOrEqual(w);
      const tabs = await box(page.locator('nav.tabs'));
      expect(b.y + b.height).toBeLessThanOrEqual(tabs.y);
      const pill = await box(page.getByRole('button', { name: 'Rest timer' }));
      expect(apart(pill, b)).toBe(true);
      expect([pill.width, pill.height]).toEqual([44, 44]);
      expect(pill.x + pill.width).toBeLessThanOrEqual(b.x);
      expect(pill.x).toBeGreaterThanOrEqual(0);
      expect(pill.y + pill.height).toBeLessThanOrEqual(tabs.y);
      await page.locator('#tab-program').click();
      const fab = await box(page.getByRole('button', { name: '+ New program' }));
      const b2 = await box(btn(page));
      expect(apart(fab, b2)).toBe(true);
      expect(fab.x).toBeGreaterThanOrEqual(0);
    });

    test(`phone ${w}px ${scheme}: with the timer running the button floats above the bar and covers none of its buttons`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await open(page, '/#/board', { scheme });
      await page.getByRole('button', { name: 'Rest timer' }).click();
      const bar = page.locator('.timerbar');
      await expect(bar).toBeVisible();
      await expect(btn(page)).toBeVisible();
      const barBox = await box(bar);
      const b = await box(btn(page));
      expect(b.y + b.height).toBeLessThanOrEqual(barBox.y);
      for (const name of ['15 seconds less', '15 seconds more', /Pause|Resume/, 'Stop']) expect(apart(await box(bar.getByRole('button', { name })), b)).toBe(true);
      expect(await page.evaluate(() => parseFloat(document.documentElement.style.getPropertyValue('--timerbar-h')))).toBeGreaterThanOrEqual(Math.floor(barBox.height));
      await page.locator('#tab-progress').click(); // the bar is global: the button stays above it there too
      expect((await box(btn(page))).y + 44).toBeLessThanOrEqual((await box(bar)).y);
      await bar.getByRole('button', { name: 'Stop' }).click();
      await expect(bar).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--timerbar-h'))).toBe('');
    });
  }

  test(`desktop 1920px ${scheme}: the button is at the bottom-right and the Rest timer circle is left of it`, async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await open(page, '/#/board', { scheme });
    const b = await box(btn(page));
    expect(b.x + b.width).toBeLessThanOrEqual(1920);
    expect(1080 - (b.y + b.height)).toBeLessThanOrEqual(40);
    const pill = await box(page.getByRole('button', { name: 'Rest timer' }));
    expect(apart(pill, b)).toBe(true);
    expect(pill.x + pill.width).toBeLessThanOrEqual(b.x);
    await page.getByRole('button', { name: 'Rest timer' }).click();
    const bar = await box(page.locator('.timerbar'));
    expect((await box(btn(page))).y + 44).toBeLessThanOrEqual(bar.y);
  });
}

test('the button is on every screen but Settings, hidden while a sheet is open, and drawn for an account that is not an admin', async ({ page, browser }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, '/#/board');
  for (const tab of ['daily', 'progress', 'program']) { await page.locator(`#tab-${tab}`).click(); await expect(btn(page)).toBeVisible(); }
  await page.locator('#tab-board').click();
  const pillBefore = await box(page.getByRole('button', { name: 'Rest timer' }));
  await page.locator('#help-btn').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(btn(page)).toHaveCount(0);
  const pillUnder = await box(page.getByRole('button', { name: 'Rest timer' }));
  expect(pillUnder.x).toBe(pillBefore.x); // the circle keeps its place behind the sheet: only the button hides
  await page.keyboard.press('Escape');
  await expect(btn(page)).toBeVisible();
  await page.goto('/#/settings');
  await expect(btn(page)).toHaveCount(0);
  await page.goto('/#/board');
  await expect(btn(page)).toBeVisible();
  const other = await (await browser.newContext({ viewport: { width: 390, height: 800 } })).newPage();
  await open(other, '/#/board', { admin: false });
  await expect(other.getByRole('button', { name: 'Rest timer' })).toBeVisible();
  await expect(btn(other)).toBeVisible();
  await other.context().close();
  const local = await (await browser.newContext({ viewport: { width: 390, height: 800 } })).newPage();
  await local.goto('/#/board'); // never signed in: no account, so nothing to ask
  await expect(local.getByRole('button', { name: 'Rest timer' })).toBeVisible();
  await expect(btn(local)).toHaveCount(0);
  const pill = await box(local.getByRole('button', { name: 'Rest timer' }));
  expect(pill.x + pill.width).toBeGreaterThan(390 - 20); // not shifted: it keeps its old place at the right edge
  await local.context().close();
  const gone = await (await browser.newContext({ viewport: { width: 390, height: 800 } })).newPage();
  await gone.addInitScript(() => { for (const k of ['hidetip', 'hidelocal', 'hideprogramguide']) localStorage.setItem(`ironlog:${k}`, '1'); localStorage.setItem('ironlog:flag:apiSync', 'true'); localStorage.setItem('ironlog:session/known', 'true'); });
  await gone.route('**/api/**', json({ ok: false }, 401)); // the session has expired: sync pauses for auth
  await gone.goto('/#/board');
  await expect(gone.getByRole('button', { name: 'Rest timer' })).toBeVisible();
  await expect(btn(gone)).toHaveCount(0);
  await gone.context().close();
  const barred = await (await browser.newContext({ viewport: { width: 390, height: 800 } })).newPage();
  await open(barred, '/#/board', { admin: false });
  await barred.route('**/api/me', json(me({ isAdmin: false, suspended: true }))); // the server refuses every call of a suspended account
  await barred.reload();
  await expect(barred.getByText('This account is suspended.')).toBeVisible();
  await expect(btn(barred)).toHaveCount(0);
  await barred.context().close();
});

test('the button steps aside while the Grocery Add an item dock is up, and returns when it is done', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, '/#/board');
  await page.locator('#tab-daily').click();
  await page.locator('#daily-grocery').click();
  await expect(btn(page)).toBeVisible();
  await page.locator('#groc-edit').click();
  const dock = page.getByRole('region', { name: 'Add an item' });
  await expect(dock).toBeVisible();
  await expect(btn(page)).toHaveCount(0); // it would sit on the dock's Add and More buttons
  const add = await box(page.locator('#groc-add'));
  expect(add.x + add.width).toBeLessThanOrEqual(390);
  await page.locator('#groc-done').click();
  await expect(dock).toHaveCount(0);
  await expect(btn(page)).toBeVisible();
});
