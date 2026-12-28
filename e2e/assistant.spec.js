import { test, expect } from '@playwright/test';

// The Assistant page (brief ai-assistant, #/assistant). A unit test cannot catch the wiring this checks: the assistant button on every screen but Settings, its address,
// Back, reload, who sees it, and a question going out and an answer (a stream of JSON lines) coming back. There is no real API behind `vite preview`, so /api is scripted.
const json = (body, status = 200) => route => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const me = (account = {}) => ({ ok: true, userId: 'u1', account: { kind: 'session', email: 'boss@example.com', name: 'Boss', isAdmin: true, isPaid: false, plan: 'free', ...account } });
const status = (over = {}) => ({ ok: true, on: true, model: 'claude-sonnet-5-5', maxQuestion: 1000, maxMessages: 20, ...over });
const lines = (...events) => events.map(e => JSON.stringify(e)).join('\n') + '\n';

async function open(page, account, path, routes = async () => {}) {
  await page.addInitScript(admin => {
    if (admin) localStorage.setItem('ironlog:session/admin', 'true'); // what an admin's browser already knows from earlier visits (features.ts)
    localStorage.setItem('ironlog:hidetip', '1');
    localStorage.setItem('ironlog:hidelocal', '1');
    localStorage.setItem('ironlog:hideprogramguide', '1');
    localStorage.setItem('ironlog:flag:apiSync', 'true');
    localStorage.setItem('ironlog:session/known', 'true');
  }, account.isAdmin !== false);
  await page.route('**/api/**', json({ ok: false }, 401));
  await page.route('**/api/sync*', json({ rows: [], cursor: '0', more: false }));
  await page.route('**/api/me', json(me(account)));
  await page.route('**/api/assistant/status', json(status()));
  await routes();
  await page.goto(path);
}

test('an admin opens the page from Program, asks, reads the answer, and Back and a reload behave', async ({ page }) => {
  let sent;
  await open(page, {}, '/#/program', () => page.route('**/api/assistant/chat', route => {
    sent = route.request().postDataJSON();
    return route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: lines({ t: 'tool', name: 'get_stalled_exercises' }, { t: 'answer', text: 'Two lifts have stalled:\n- **Leg extension** at 100 lb', tools: ['get_stalled_exercises'] }) });
  }));
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await expect(page).toHaveURL(/#\/assistant$/);
  await expect(page.getByRole('heading', { name: 'Assistant' })).toBeVisible();
  await expect(page.getByText('your name and email are not')).toBeVisible(); // the "what is sent" line
  await page.getByRole('button', { name: 'Which exercises have stalled?' }).click();
  await expect(page.getByText('Leg extension', { exact: true })).toBeVisible();
  await expect(page.locator('.asst-msg.assistant li')).toHaveText('Leg extension at 100 lb');
  await expect(page.locator('.asst-read .pill')).toHaveText('which lifts have stalled');
  expect(sent.messages).toEqual([{ role: 'user', content: 'Which exercises have stalled?' }]);
  await page.reload(); // nothing is kept: the conversation is gone, the page is back
  await expect(page).toHaveURL(/#\/assistant$/);
  await expect(page.getByRole('heading', { name: 'Assistant' })).toBeVisible();
  await expect(page.locator('.asst-msg')).toHaveCount(0);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page).toHaveURL(/#\/program$/);
});

test('Back returns to the screen the page was opened from: Progress here, also after a reload; a pasted address goes to the Board', async ({ page }) => {
  await open(page, {}, '/#/progress');
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await expect(page).toHaveURL(/#\/assistant$/);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page).toHaveURL(/#\/progress$/);
  await expect(page.locator('#tab-progress')).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await page.reload(); // nothing below the page now: Back uses where the button was pressed
  await expect(page.getByRole('heading', { name: 'Assistant' })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page).toHaveURL(/#\/progress$/);
  await expect(page.locator('#tab-progress')).toHaveAttribute('aria-selected', 'true');
  await page.evaluate(() => sessionStorage.clear());
  await page.goto('/#/assistant');
  await page.reload();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.locator('#tab-board')).toHaveAttribute('aria-selected', 'true');
});

test('Progress opens the page from the button, and the Board has the button too', async ({ page }) => {
  await open(page, {}, '/#/progress');
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await expect(page).toHaveURL(/#\/assistant$/);
  await page.getByRole('button', { name: 'Back', exact: true }).click(); // goes back to where it was opened, not always Program
  await expect(page).toHaveURL(/#\/progress/);
  await expect(page.getByRole('button', { name: 'Open the assistant' })).toBeVisible();
  await page.goto('/#/board');
  await expect(page.locator('#tab-board')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('button', { name: 'Open the assistant' })).toBeVisible();
});

test('a question that cannot be answered is not counted: it stays in the box with a plain message', async ({ page }) => {
  await open(page, {}, '/#/assistant', () => page.route('**/api/assistant/chat', json({ ok: false, error: 'x', why: 'upstream' }, 503)));
  await page.getByLabel('Your question').fill('How many sets for back?');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'not available right now. That question was not counted.' })).toBeVisible();
  await expect(page.getByLabel('Your question')).toHaveValue('How many sets for back?');
  await expect(page.locator('.asst-msg')).toHaveCount(0);
});

test('a capped day disables the box and says when it comes back; an account that is not an admin sees no button and lands on the Board', async ({ page, browser }) => {
  await open(page, {}, '/#/assistant', () => page.route('**/api/assistant/status', json(status({ capped: true, retryAfterSec: 7200 }))));
  await expect(page.getByText('Today’s limit is used up. It comes back in about 2 hours.')).toBeVisible();
  await expect(page.getByLabel('Your question')).toBeDisabled();
  const other = await (await browser.newContext()).newPage();
  await open(other, { isAdmin: false }, '/#/assistant');
  await expect(other.locator('#tab-board')).toHaveAttribute('aria-selected', 'true');
  await other.goto('/#/program');
  await expect(other.getByRole('button', { name: 'Open the assistant' })).toHaveCount(0);
  await other.context().close();
});
