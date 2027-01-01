import { test, expect } from '@playwright/test';

// The Assistant chat's look (brief ai-assistant-chat-restyle-history, PR 1). A unit test cannot catch what this checks: the computed colours of a sent message in
// both themes (no yellow fill, text readable), the question box growing, and the empty state. `/api` is scripted; there is no real API behind `vite preview`.
const json = (body, status = 200) => route => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const me = { ok: true, userId: 'u1', account: { kind: 'session', email: 'boss@example.com', name: 'Boss', isAdmin: true, isPaid: false, plan: 'free' } };
const status = { ok: true, on: true, model: 'claude-sonnet-5-5', maxQuestion: 1000, maxMessages: 20 };
const answer = JSON.stringify({ t: 'answer', text: 'Two lifts have stalled:\n- **Leg extension** at 100 lb', tools: ['get_stalled_exercises'] }) + '\n';

async function open(page, scheme, theme) {
  await page.emulateMedia({ colorScheme: scheme });
  await page.addInitScript(t => {
    if (t) localStorage.setItem('ironlog:appearance', JSON.stringify({ theme: t, roomy: false })); // the Colours setting (src/lib/appearance.ts), read at start
    for (const k of ['session/admin', 'hidetip', 'hidelocal', 'hideprogramguide', 'session/known']) localStorage.setItem('ironlog:' + k, k === 'session/admin' || k === 'session/known' ? 'true' : '1');
    localStorage.setItem('ironlog:flag:apiSync', 'true');
    localStorage.setItem('ironlog:assistant-consent', '{"v":1}');
  }, theme);
  await page.route('**/api/**', json({ ok: false }, 401));
  await page.route('**/api/commands/**', json({ rows: [], cursor: '0' })); // an answer is saved to History (ADR 210); a 401 would pause the sync and hide the button
  await page.route('**/api/sync*', json({ rows: [], cursor: '0', more: false }));
  await page.route('**/api/me', json(me));
  await page.route('**/api/assistant/status', json(status));
  await page.route('**/api/assistant/chat', route => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: answer }));
  await page.goto('/#/board');
  await page.getByRole('button', { name: 'Open the assistant' }).click();
}

/** The WCAG contrast ratio of two `rgb()` / `rgba()` colours. */
const lum = c => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

// `theme` is the app's own Colours setting; it wins over the OS scheme, so Dark on a light OS and Light on a dark OS must read the same.
const cases = [['light', undefined], ['dark', undefined], ['light', 'dark'], ['dark', 'light']];
for (const [scheme, theme] of cases) {
  test(`a message you send is a readable slate bubble, never the yellow fill (OS ${scheme}${theme ? `, Colours set to ${theme}` : ''})`, async ({ page }) => {
    await open(page, scheme, theme);
    if (theme) await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await page.getByLabel('Your question').fill('Which exercises have stalled?');
    await page.getByRole('button', { name: 'Send' }).click();
    const bubble = page.locator('.asst-msg.user');
    await expect(bubble).toHaveText(/Which exercises have stalled\?/);
    const { bg, fg } = await bubble.evaluate(el => { const s = getComputedStyle(el); return { bg: s.backgroundColor, fg: s.color }; });
    expect(bg).not.toBe('rgb(227, 190, 85)'); // the accent yellow
    expect(contrast(bg, fg)).toBeGreaterThanOrEqual(7);
    // The Send button is the one place yellow stays.
    expect(await page.getByRole('button', { name: 'Send' }).evaluate(el => getComputedStyle(el).backgroundColor)).toBe('rgb(227, 190, 85)');
  });
}

test('the reply is plain text beside an avatar, with its Read chips', async ({ page }) => {
  await open(page, 'light');
  await page.getByLabel('Your question').fill('Which exercises have stalled?');
  await page.getByRole('button', { name: 'Send' }).click();
  const reply = page.locator('.asst-msg.assistant');
  await expect(reply.locator('li')).toHaveText('Leg extension at 100 lb');
  expect(await reply.evaluate(el => { const s = getComputedStyle(el); return { border: s.borderTopWidth, bg: s.backgroundColor }; })).toEqual({ border: '0px', bg: 'rgba(0, 0, 0, 0)' });
  await expect(reply.locator('.asst-avatar')).toBeVisible();
  await expect(reply.locator('.asst-read .pill')).toHaveText('which lifts have stalled');
});

test('the question box starts at one row, grows to four and then scrolls; Ctrl+Enter sends', async ({ page }) => {
  await open(page, 'light');
  const box = page.getByLabel('Your question');
  const h = async () => (await box.boundingBox()).height;
  const one = await h();
  await box.fill('a\nb');
  const two = await h();
  expect(two).toBeGreaterThan(one + 10);
  await box.fill('a\nb\nc\nd\ne\nf\ng');
  const many = await h();
  await box.fill('a\nb\nc\nd');
  expect(many).toBe(await h()); // seven lines are held to the height of four
  expect(await box.evaluate(el => el.scrollHeight <= el.clientHeight)).toBe(true); // four lines fit with no scrolling, border included
  await box.press('Control+Enter');
  await expect(page.locator('.asst-msg.user')).toHaveCount(1);
});

test('the characters-left count shows only under 50 left; the question limit still holds', async ({ page }) => {
  await open(page, 'light');
  const box = page.getByLabel('Your question');
  await box.fill('x'.repeat(900));
  await expect(page.locator('#asst-count')).toHaveClass('vh'); // read out for a screen reader, not drawn
  await box.fill('x'.repeat(960));
  await expect(page.locator('#asst-count')).toHaveClass('asst-count');
  await expect(page.getByText('40 characters left')).toBeVisible();
  await box.fill('x'.repeat(1200));
  await expect(box).toHaveValue('x'.repeat(1000)); // maxLength
});

test('the empty state greets, lists the suggestions and the draft button, and the privacy line stays visible', async ({ page }) => {
  await open(page, 'light');
  await expect(page.getByRole('heading', { name: 'What do you want to know about your training?' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Which exercises have stalled?' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Draft a program' })).toBeVisible();
  await expect(page.getByText('your name and email are not')).toBeVisible();
  await expect(page.getByRole('button', { name: 'New conversation' })).toHaveCount(0); // nothing to start over yet
  await expect(page.getByRole('button', { name: 'History' })).toHaveCount(1); // History is in the header (brief ai-assistant-chat-restyle-history)
  await expect(page.getByText('It is not medical advice.')).toBeVisible(); // visible with no fold to open
  await expect(page.getByText('What else it can do and send')).toHaveCount(0);
  await expect(page.getByLabel('Your question')).toBeInViewport(); // the note does not push the question box off screen
});

test('at 390 x 700 the note is in the scrolling conversation area and the question box and Send stay fully on screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await open(page, 'light');
  const note = page.getByText('It is not medical advice.');
  await expect(note).toBeAttached();
  expect(await note.evaluate(el => !!el.closest('.asst-scroll') && !el.closest('.asst-foot'))).toBe(true); // in the scrolling area, not the foot
  for (const loc of [page.getByLabel('Your question'), page.getByRole('button', { name: 'Send' })]) {
    await expect(loc).toBeInViewport({ ratio: 1 }); // fully inside the viewport
  }
  await note.scrollIntoViewIfNeeded();
  await expect(note).toBeInViewport(); // reachable by scrolling the conversation area
});

test('the question box is measured again when its width changes', async ({ page }) => {
  await open(page, 'light');
  const box = page.getByLabel('Your question');
  await box.fill('word '.repeat(9)); // two rows in the desktop panel, more in a 320 px phone sheet (the box stops growing at four rows)
  const wide = (await box.boundingBox()).height;
  await page.setViewportSize({ width: 320, height: 800 });
  await expect.poll(async () => (await box.boundingBox()).height).toBeGreaterThan(wide);
});

// The one-time agreement before any health data goes to Anthropic. Only a browser can check the wiring: every way of sending is shut until the box is ticked, and the tick lasts a reload.
test('nothing can be sent until the box is ticked; the tick stays after a reload, and another account is asked again', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 800 } })).newPage();
  let chats = 0;
  await page.addInitScript(() => { for (const k of ['hidetip', 'hidelocal', 'hideprogramguide']) localStorage.setItem(`ironlog:${k}`, '1'); localStorage.setItem('ironlog:flag:apiSync', 'true'); localStorage.setItem('ironlog:session/known', 'true'); });
  await page.route('**/api/**', json({ ok: false }, 401));
  await page.route('**/api/commands/**', json({ rows: [], cursor: '0' })); // an answer is saved to History (ADR 210); a 401 would pause the sync and hide the button
  await page.route('**/api/sync*', json({ rows: [], cursor: '0', more: false }));
  await page.route('**/api/me', json(me));
  await page.route('**/api/assistant/status', json(status));
  await page.route('**/api/assistant/chat', route => { chats++; return route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: answer }); });
  const openChat = async () => { await page.goto('/#/board'); await page.getByRole('button', { name: 'Open the assistant' }).click(); };
  await openChat();
  const box = page.getByRole('checkbox', { name: /health information/ });
  await expect(box).not.toBeChecked();
  await page.getByLabel('Your question').fill('Which exercises have stalled?');
  await expect(page.getByRole('button', { name: 'Send' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Draft a program' })).toBeDisabled();
  await page.getByLabel('Your question').press('Control+Enter');
  await box.check();
  expect(chats).toBe(0);
  await page.reload();
  await openChat();
  await expect(box).toBeChecked();
  await page.getByLabel('Your question').fill('Which exercises have stalled?');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.locator('.asst-msg.assistant')).toBeVisible();
  expect(chats).toBe(1);
  await page.evaluate(() => localStorage.setItem('ironlog:assistant-consent', '{"v":1,"owner":"someone-else"}'));
  await page.reload();
  await openChat();
  await expect(box).not.toBeChecked();
  await page.context().close();
});
