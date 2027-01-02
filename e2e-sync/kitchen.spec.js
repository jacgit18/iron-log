import pg from 'pg';
import { expect, newPhone, server, test } from './stack.js';

// My kitchen (brief assistant-my-kitchen): the saved kitchen is part of the settings document, so it must reach the account and show on a second phone.
const pool = new pg.Pool({ connectionString: process.env.E2E_DATABASE_URL });
const stored = async user => (await pool.query('select c.data from config c join users u on u.id = c.user_id where u.auth_user_id = $1 and c.deleted_at is null', [`dev:${user}`])).rows[0]?.data.diet?.kitchen;
// Signed in, the account badge opens a menu whose rows open Settings at a group.
const panelOf = async page => {
  await page.locator('#account-badge').click();
  await page.getByRole('group', { name: 'Account menu' }).getByRole('button', { name: 'App', exact: true }).click();
  return page.getByRole('region', { name: 'My kitchen' });
};

test('a kitchen saved on one phone reaches the account and shows on a second phone', async ({ browser, user }) => {
  await server.seedPrograms(user);
  const a = await newPhone(browser, user);
  const first = await panelOf(await a.open());
  await first.getByRole('button', { name: 'Add appliance' }).click();
  await first.getByLabel('Appliance name').fill('Air fryer oven');
  await first.getByRole('button', { name: 'Air Fry', exact: true }).click();
  await expect.poll(() => stored(user)).toEqual({ appliances: [{ n: 'Air fryer oven', m: ['Air Fry'] }] });

  const b = await newPhone(browser, user);
  const second = await panelOf(await b.open());
  await expect(second.getByLabel('Appliance name')).toHaveValue('Air fryer oven');
  await expect(second.getByRole('button', { name: 'Air Fry', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await a.close();
  await b.close();
});
