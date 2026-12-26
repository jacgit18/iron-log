import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';

// Program tab: a switch on each row takes a card off the Board and out of its counts, without deleting it.
const rows = page => page.locator('.edpanel:not(.lib) .edrow');
const sw = (page, i = 0) => rows(page).nth(i).getByRole('switch');
const more = row => row.getByRole('button', { name: /^More actions for / });

test('off hides the card on the Board and drops the day count by one; on restores both', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const count = page.locator('#col-1 .sect.withcount').first();
  const txt = await count.textContent(); const total = Number(/\/(\d+) exercises/.exec(txt)[1]);
  const cards = await page.locator('#col-1 .card').count();
  await page.click('#tab-program');
  const name = (await rows(page).first().locator('.edmain b').textContent()).trim();
  await expect(sw(page)).toBeChecked();
  await expect(sw(page)).toHaveAccessibleName(`Show ${name} on the board`);
  await sw(page).uncheck({ force: true });
  await expect(rows(page).first()).toContainText('Off the board');
  await expect(sw(page)).not.toBeChecked();
  const glance = page.getByRole('region', { name: 'Day 1 at a glance' }); // the panel counts what is on and says how many are off; the day tab keeps the whole count
  await expect(glance.locator('.daysum-off')).toHaveText(`of ${total} · 1 off`);
  await expect(glance.locator('.daysum-strip div').first().locator('b')).toHaveText(String(total - 1));
  await page.click('#tab-board');
  await expect(page.locator('#col-1 .sect.withcount').first()).toContainText(`/${total - 1} exercises`);
  await expect(page.locator('#col-1 .card')).toHaveCount(cards - 1);
  await page.reload();
  await expect(page.locator('#col-1 .card')).toHaveCount(cards - 1); // survives a reload
  await page.click('#tab-program');
  await sw(page).check({ force: true });
  await expect(rows(page).first()).not.toContainText('Off the board');
  await page.click('#tab-board');
  await expect(page.locator('#col-1 .sect.withcount').first()).toContainText(`/${total} exercises`);
  await expect(page.locator('#col-1 .card')).toHaveCount(cards);
});

test('phone: the menu turns a card off and on, and the day tab count follows', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  const total = Number(/\/(\d+)/.exec(await page.locator('#daytab-1').textContent())[1]);
  await page.click('#tab-program');
  await more(rows(page).first()).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Turn off' }).click();
  await expect(rows(page).first()).toContainText('Off the board');
  await page.click('#tab-board');
  await expect(page.locator('#daytab-1')).toContainText(`/${total - 1}`);
  await page.click('#tab-program');
  await more(rows(page).first()).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Turn on' }).click();
  await page.click('#tab-board');
  await expect(page.locator('#daytab-1')).toContainText(`/${total}`);
});

test('the switch is a 44 px target and the Program tab has no accessibility violations with a card off', async ({ page }) => {
  await page.click('#tab-program');
  await sw(page).uncheck({ force: true });
  const box = await rows(page).first().locator('.edsw').boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(44); expect(box.width).toBeGreaterThanOrEqual(44);
  const { violations } = await new AxeBuilder({ page }).include('.edlist').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations.map(v => v.id)).toEqual([]);
});

test('every card of a day off: the Board shows the empty day, not the first-run screen', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.click('#tab-program');
  await page.getByRole('group', { name: 'Jump to day' }).getByRole('button', { name: /^Day 1/ }).click();
  const n = await rows(page).count();
  for (let i = 0; i < n; i++) await sw(page, i).uncheck({ force: true });
  const glance = page.getByRole('region', { name: 'Day 1 at a glance' }); // not the empty-day note: the day has cards, all off
  await expect(glance).toContainText('Every exercise on this day is turned off.');
  await expect(glance).not.toContainText('No exercises on this day yet.');
  await page.click('#tab-board');
  await expect(page.locator('#col-1 .card:not(.strroot .card)')).toHaveCount(0);
  await expect(page.locator('#col-2 .card').first()).toBeVisible(); // other days keep their cards
  await expect(page.getByText('Build your first workout')).toHaveCount(0);
});
