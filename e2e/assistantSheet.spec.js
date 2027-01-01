import { test, expect } from '@playwright/test';

// The assistant as a sheet (phone) or side panel (from 700px) over the current screen (brief ai-assistant-floating-button, PR 2, ADR 180). A unit test cannot catch what this checks: real
// geometry, the screen behind keeping its scroll and address, each way of closing and where focus goes, the conversation surviving a close, and the reduced-motion rule. /api is scripted.
const json = (body, status = 200) => route => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const me = { ok: true, userId: 'u1', account: { kind: 'session', email: 'boss@example.com', name: 'Boss', isAdmin: true, isPaid: false, plan: 'free' } };
const btn = page => page.getByRole('button', { name: 'Open the assistant' });
const dlg = page => page.getByRole('dialog', { name: 'Assistant' });

async function open(page, path, { scheme = 'light', reduce = false } = {}) {
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: reduce ? 'reduce' : 'no-preference' });
  await page.addInitScript(() => {
    localStorage.setItem('ironlog:session/admin', 'true');
    for (const k of ['hidetip', 'hidelocal', 'hideprogramguide']) localStorage.setItem('ironlog:' + k, '1');
    localStorage.setItem('ironlog:flag:apiSync', 'true');
    localStorage.setItem('ironlog:session/known', 'true');
    localStorage.setItem('ironlog:assistant-consent', '{"v":1}');
  });
  await page.route('**/api/**', json({ ok: false }, 401));
  await page.route('**/api/commands/**', json({ rows: [], cursor: '0' })); // an answer is saved to History (ADR 210); a 401 would pause the sync and hide the button
  await page.route('**/api/sync*', json({ rows: [], cursor: '0', more: false }));
  await page.route('**/api/me', json(me));
  await page.route('**/api/assistant/status', json({ ok: true, on: true, model: 'claude-sonnet-5-5', maxQuestion: 1000, maxMessages: 20 }));
  await page.route('**/api/assistant/chat', route => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: JSON.stringify({ t: 'answer', text: 'Your bench is steady.', tools: [] }) + '\n' }));
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
}

for (const scheme of ['light', 'dark']) {
  for (const [w, h, name] of [[390, 800, 'phone 390'], [1920, 1080, 'desktop 1920']]) {
    test(`${name} ${scheme}: the button opens the chat over the Board as a ${w < 700 ? 'bottom sheet about 85% high' : '380px right panel'}; the screen behind keeps its address and place`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await open(page, '/#/board', { scheme });
      await page.evaluate(() => window.scrollTo(0, 120));
      const before = await page.evaluate(() => ({ y: scrollY, hash: location.hash }));
      await btn(page).click();
      await expect(dlg(page)).toBeVisible();
      await page.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished))); // the slide-in is over
      const b = await dlg(page).boundingBox();
      if (w < 700) {
        expect(b.width).toBeLessThanOrEqual(w);
        expect(Math.abs(b.height - h * 0.85)).toBeLessThanOrEqual(2);
        expect(Math.abs(b.y + b.height - h)).toBeLessThanOrEqual(1); // sits on the bottom edge
      } else {
        expect(Math.round(b.width)).toBe(380);
        expect(Math.abs(b.x + b.width - w)).toBeLessThanOrEqual(1);
        expect(Math.round(b.height)).toBe(h);
      }
      await expect(btn(page)).toHaveCount(0); // hidden while a sheet is open
      expect(await page.evaluate(() => document.body.classList.contains('asst'))).toBe(true); // the pills keep their place
      const q = await page.getByLabel('Your question').boundingBox();
      expect(q.y + q.height).toBeLessThanOrEqual(h); // the question box is on screen
      const during = await page.evaluate(() => ({ y: scrollY, hash: location.hash }));
      expect(during).toEqual(before);
      expect(await page.evaluate(() => getComputedStyle(document.body).display)).toBe('block'); // the chat's own classes never reach <body> (body.asst is the button's flag)
      await page.getByRole('button', { name: 'Close the assistant' }).click();
      await expect(dlg(page)).toHaveCount(0);
      expect(await page.evaluate(() => ({ y: scrollY, hash: location.hash }))).toEqual(before);
    });
  }
}

for (const route of ['the close button', 'Escape', 'the scrim', 'Back']) {
  test(`phone: ${route} closes the chat, the screen stays Progress, and focus returns to the button`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await open(page, '/#/progress');
    await btn(page).click();
    await expect(dlg(page)).toBeVisible();
    if (route === 'the close button') await page.getByRole('button', { name: 'Close the assistant' }).click();
    else if (route === 'Escape') await page.keyboard.press('Escape');
    else if (route === 'the scrim') await page.mouse.click(195, 40);
    else await page.goBack();
    await expect(dlg(page)).toHaveCount(0);
    await expect(page).toHaveURL(/#\/progress/);
    await expect(page.locator('#tab-progress')).toHaveAttribute('aria-selected', 'true');
    await expect(btn(page)).toBeFocused();
  });
}

test('desktop: the scrim beside the panel closes it', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, '/#/progress');
  await btn(page).click();
  await expect(dlg(page)).toBeVisible();
  await page.mouse.click(300, 400);
  await expect(dlg(page)).toHaveCount(0);
  await expect(btn(page)).toBeFocused();
});

test('closing and reopening resumes the conversation, also across a tab change; New conversation clears it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, '/#/board');
  await btn(page).click();
  await page.getByLabel('Your question').fill('How is my bench?');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText('Your bench is steady.')).toBeVisible();
  await page.getByLabel('Your question').fill('half typed');
  await page.keyboard.press('Escape');
  await page.locator('#tab-progress').click();
  await btn(page).click();
  await expect(page.getByText('Your bench is steady.')).toBeVisible();
  await expect(page.getByText('Asking from Progress')).toBeVisible();
  await expect(page.getByLabel('Your question')).toHaveValue('half typed');
  await page.getByRole('button', { name: 'New conversation' }).click();
  await expect(page.locator('.asst-msg')).toHaveCount(0);
});

test('the draft form swaps in for the chat and back, keeping the conversation, and focus still ends on the button', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, '/#/board');
  await btn(page).click();
  await page.getByLabel('Your question').fill('hello');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText('Your bench is steady.')).toBeVisible();
  await page.getByRole('button', { name: 'New conversation' }).click();
  await page.getByRole('button', { name: 'Draft a program' }).click();
  await expect(page.getByRole('dialog', { name: 'Draft a program' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(dlg(page)).toBeVisible();
  await page.getByRole('button', { name: 'Close the assistant' }).click();
  await expect(btn(page)).toBeFocused();
  await expect(page).toHaveURL(/#\/board/);
});

test('the sheet lifts by the keyboard height read from visualViewport, not while zoomed, and lets go on close', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.addInitScript(() => { // a stand-in visual viewport the test can resize
    const vv = Object.assign(new EventTarget(), { height: window.innerHeight, offsetTop: 0, scale: 1 });
    Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true });
    window.__vv = vv;
  });
  await open(page, '/#/board');
  await btn(page).click();
  await expect(dlg(page)).toBeVisible();
  const kb = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--asst-kb'));
  const bottom = () => page.locator('.sheet.asstsheet').evaluate(el => Math.round(el.getBoundingClientRect().bottom));
  expect(await kb()).toBe('0px');
  await page.evaluate(() => Promise.all(document.getAnimations().map(x => x.finished))); // the slide-in moves the box
  const rest = await bottom();
  await page.evaluate(() => { __vv.height = window.innerHeight - 300; __vv.dispatchEvent(new Event('resize')); });
  expect(await kb()).toBe('300px');
  expect(await bottom()).toBe(rest - 300);
  await page.evaluate(() => { __vv.scale = 2; __vv.dispatchEvent(new Event('resize')); });
  expect(await kb()).toBe('0px');
  await page.evaluate(() => { __vv.scale = 1; __vv.dispatchEvent(new Event('resize')); });
  await page.getByRole('button', { name: 'Close the assistant' }).click();
  expect(await kb()).toBe('');
});

test('from 700px the right panel also ends above the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.addInitScript(() => {
    const vv = Object.assign(new EventTarget(), { height: window.innerHeight, offsetTop: 0, scale: 1 });
    Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true });
    window.__vv = vv;
  });
  await open(page, '/#/board');
  await btn(page).click();
  await expect(dlg(page)).toBeVisible();
  await page.evaluate(() => { __vv.height = window.innerHeight - 300; __vv.dispatchEvent(new Event('resize')); });
  expect(await page.locator('.sheet.asstsheet').evaluate(el => Math.round(el.getBoundingClientRect().bottom))).toBe(500);
});

test('reduced motion: the sheet has no slide animation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, '/#/board', { reduce: true });
  await btn(page).click();
  expect(await page.locator('.sheet.asstsheet').evaluate(el => getComputedStyle(el).animationName)).toBe('none');
});

test('a typed #/assistant opens the Board with no error and no chat', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await open(page, '/#/assistant');
  await expect(page.locator('#tab-board')).toHaveAttribute('aria-selected', 'true');
  await expect(dlg(page)).toHaveCount(0);
  await expect(btn(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test('while the chat loads the page behind is inert and a tap closes; once it is up the page stays inert and closing frees it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  let release;
  const gate = new Promise(r => { release = r; });
  await page.route(/AssistantSheet[^/]*\.js/, async route => { await gate; await route.continue(); });
  await open(page, '/#/board');
  const wrapInert = () => page.evaluate(() => document.querySelector('.wrap').inert);
  await btn(page).click();
  await expect(page.locator('.scrim')).toBeAttached();
  await expect(dlg(page)).toHaveCount(0);
  expect(await wrapInert()).toBe(true);
  await page.waitForTimeout(500); // past the double-tap window
  await page.locator('.scrim').click();
  await expect(page.locator('.scrim')).toHaveCount(0);
  expect(await wrapInert()).toBe(false);
  await btn(page).click();
  await expect(page.locator('.scrim')).toBeAttached();
  release();
  await expect(dlg(page)).toBeVisible();
  expect(await wrapInert()).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dlg(page)).toHaveCount(0);
  expect(await wrapInert()).toBe(false);
});

test('a short window hides the context line', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 800 });
  await open(page, '/#/board');
  await btn(page).click();
  await expect(dlg(page)).toBeVisible();
  await expect(page.locator('.asstsheet .asst-context')).toBeVisible(); // there is a line to hide
  await page.setViewportSize({ width: 800, height: 450 });
  await expect(page.locator('.asstsheet .asst-context')).toBeHidden();
});
