import { test, expect } from '@playwright/test';

// The assistant chat (brief ai-assistant; a sheet over the screen since ADR 180). A unit test cannot catch the wiring this checks: the assistant button on every screen but Settings,
// the sheet over the screen, reload, who sees it, and a question going out and an answer (a stream of JSON lines) coming back. There is no real API behind `vite preview`, so /api is scripted.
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
    localStorage.setItem('ironlog:assistant-consent', '{"v":1}');
  }, account.isAdmin !== false);
  await page.route('**/api/**', json({ ok: false }, 401));
  await page.route('**/api/commands/**', json({ rows: [], cursor: '0' })); // an answer is saved to History (ADR 210); a 401 would pause the sync and hide the button
  await page.route('**/api/sync*', json({ rows: [], cursor: '0', more: false }));
  await page.route('**/api/me', json(me(account)));
  await page.route('**/api/assistant/status', json(status()));
  await routes();
  await page.goto(path);
}

test('an admin opens the chat from Progress, asks, reads the answer, and the conversation is kept until a reload', async ({ page }) => {
  let sent;
  await open(page, {}, '/#/progress', () => page.route('**/api/assistant/chat', route => {
    sent = route.request().postDataJSON();
    return route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: lines({ t: 'tool', name: 'get_stalled_exercises' }, { t: 'answer', text: 'Two lifts have stalled:\n- **Leg extension** at 100 lb', tools: ['get_stalled_exercises'] }) });
  }));
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await expect(page).toHaveURL(/#\/progress/); // the chat is a sheet over the screen: the address does not change
  await expect(page.getByRole('dialog', { name: 'Assistant' })).toBeVisible();
  await expect(page.getByText('your name and email are not')).toBeVisible(); // the "what is sent" line
  await page.getByRole('button', { name: 'Which exercises have stalled?' }).click();
  await expect(page.getByText('Leg extension', { exact: true })).toBeVisible();
  await expect(page.locator('.asst-msg.assistant li')).toHaveText('Leg extension at 100 lb');
  await expect(page.locator('.asst-read .pill')).toHaveText('which lifts have stalled');
  expect(sent.messages).toEqual([{ role: 'user', content: 'Which exercises have stalled?' }]);
  expect(Object.keys(sent).sort()).toEqual(['messages', 'today']); // the screen it was opened from is display only: nothing new is sent
  await page.getByRole('button', { name: 'Close the assistant' }).click();
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await expect(page.locator('.asst-msg.assistant li')).toHaveText('Leg extension at 100 lb'); // closing and reopening resumes it
  await page.reload(); // nothing is stored: the conversation is gone
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await expect(page.locator('.asst-msg')).toHaveCount(0);
});

test('the empty state and the small print say it also answers general fitness and food questions, and that what you type is sent', async ({ page }) => {
  // brief ai-assistant-general-fitness: text only; the box hint without dictation is checked in assistantDictation.spec.js
  await open(page, {}, '/#/progress');
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await expect(page.getByText('answers general fitness and food questions too')).toBeVisible();
  await expect(page.getByText('Anything you type, such as what you ate, is sent too. For a nutrition question it sends only day totals and targets, never the names of what you ate.')).toBeVisible();
  await expect(page.getByText('your name and email are not')).toBeVisible();
  await expect(page.getByText('A kitchen saved under My kitchen in Settings is sent with every question.')).toBeVisible(); // brief assistant-my-kitchen
});

test('the chat opens over Program, Progress and the Board, the context line names the screen, and an old #/assistant address opens the Board', async ({ page }) => {
  await open(page, {}, '/#/progress');
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await expect(page.getByText('Asking from Progress')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('#tab-program').click();
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await expect(page.getByText('Asking from Program')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.goto('/#/assistant');
  await expect(page.locator('#tab-board')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Open the assistant' })).toBeVisible();
});

test('a question that cannot be answered is not counted: it stays in the box with a plain message', async ({ page }) => {
  await open(page, {}, '/#/board', () => page.route('**/api/assistant/chat', json({ ok: false, error: 'x', why: 'upstream' }, 503)));
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await page.getByLabel('Your question').fill('How many sets for back?');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'not available right now. That question was not counted.' })).toBeVisible();
  await expect(page.getByLabel('Your question')).toHaveValue('How many sets for back?');
  await expect(page.locator('.asst-msg')).toHaveCount(0);
});

test('a capped day disables the box and says when it comes back; an account that is not an admin gets the button, and the old address lands on the Board', async ({ page, browser }) => {
  await open(page, {}, '/#/board', () => page.route('**/api/assistant/status', json(status({ capped: true, retryAfterSec: 7200 }))));
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await expect(page.getByText('Today’s limit is used up. It comes back in about 2 hours.')).toBeVisible();
  await expect(page.getByLabel('Your question')).toBeDisabled();
  const other = await (await browser.newContext()).newPage();
  await open(other, { isAdmin: false }, '/#/assistant'); // a typed old address
  await expect(other.locator('#tab-board')).toHaveAttribute('aria-selected', 'true');
  await other.goto('/#/program');
  await expect(other.getByRole('button', { name: 'Open the assistant' })).toBeVisible();
  await other.context().close();
});
