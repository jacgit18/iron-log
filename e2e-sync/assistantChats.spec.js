import pg from 'pg';
import { expect, newPhone, server, test } from './stack.js';

// Synced assistant history (brief assistant-history-sync, ADR 210) against the whole stack: two browsers with their own storage, the real API and
// database. Only the assistant's answer is scripted (no model call). The merge and size rules are node tests (src/sync/chatsSync.test.ts).
const pool = new pg.Pool({ connectionString: process.env.E2E_DATABASE_URL });
const chatRows = async user => (await pool.query(
  `select li.data, li.deleted_at is null as live from list_items li join users u on u.id = li.user_id
    where u.auth_user_id = $1 and li.list = 'assistant_chat' order by li.id`, [`dev:${user}`])).rows;
const json = body => route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });

async function device(browser, user) {
  const d = await newPhone(browser, user);
  await d.page.route('**/api/assistant/status', json({ ok: true, on: true, model: 'claude-sonnet-5-5', maxQuestion: 1000, maxMessages: 20 }));
  await d.page.route('**/api/assistant/chat', route => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: JSON.stringify({ t: 'answer', text: 'Your bench is steady.', tools: [] }) + '\n' }));
  await d.page.addInitScript(() => localStorage.setItem('ironlog:assistant-consent', '{"v":1}'));
  await d.open();
  return d;
}
const openHistory = async page => {
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await page.getByRole('button', { name: 'History' }).click();
};

test.setTimeout(180_000); // the dev server builds the sheet chunk on its first open
test('a chat on one device is in History on another, and deleting it there leaves no words on the server', async ({ browser, user }) => {
  await server.seedPrograms(user);
  const phone = await device(browser, user);
  await phone.page.getByRole('button', { name: 'Open the assistant' }).click();
  await expect(phone.page.getByLabel('Your question')).toBeVisible({ timeout: 90_000 });
  await phone.page.getByLabel('Your question').fill('Which exercises have stalled?');
  await phone.page.getByRole('button', { name: 'Send' }).click();
  await expect(phone.page.getByRole('log').getByText('Your bench is steady.')).toBeVisible();
  await expect.poll(async () => (await chatRows(user)).map(r => r.data.title)).toEqual(['Which exercises have stalled?']);

  const desktop = await device(browser, user);
  await openHistory(desktop.page);
  await desktop.page.locator('.asst-hist-open', { hasText: 'Which exercises have stalled' }).click();
  await expect(desktop.page.getByRole('log').getByText('Your bench is steady.')).toBeVisible();

  await desktop.page.getByRole('button', { name: 'History' }).click();
  await desktop.page.getByRole('button', { name: 'Delete Which exercises have stalled?' }).click();
  await expect.poll(async () => (await chatRows(user)).map(r => [r.live, Object.keys(r.data)])).toEqual([[false, ['id']]]);
  await phone.page.reload();
  await openHistory(phone.page);
  await expect(phone.page.getByText('Your conversations will show here')).toBeVisible();
  await phone.close();
  await desktop.close();
});
