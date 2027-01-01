import { test, expect } from './fixtures.js';

// "Still have these?" on Shopping (brief grocery-still-have): one folded line over the ticked items not bought for 60 days, with Still have it and Ran out and an
// Undo for each. The rules (which items, which dates) are unit tests; a unit test cannot see the fold, the keyboard, focus, the Undo on screen or a reload.
// The fixed date is Thursday 24 September 2026.
const item = (id, n) => ({ id, n, store: 'Aldi', qty: 1, cents: 300, every: true, out: false });
const GROUP = { id: 'home', n: 'Home', people: [{ id: 'sam', n: 'Sam' }], stores: [] }; // a group, so Select items is offered
const CATALOGUE = { stores: ['Aldi'], items: [item('rice', 'Rice'), item('salt', 'Salt'), item('milk', 'Milk'), item('tea', 'Tea')], groups: [GROUP] };
const OLD = { lines: { rice: { got: true, at: '2026-06-03T10:00' }, salt: { have: true }, milk: { got: true, at: '2026-06-03T10:00' } }, pulled: [] };
const NOW = { lines: { rice: { have: true }, salt: { have: true }, milk: { got: true, at: '2026-09-20T10:00' } }, pulled: [], carried: '2026-06' };
const open = async (page, { now = NOW } = {}) => {
  await page.evaluate(({ catalogue, old, now }) => {
    localStorage.setItem('ironlog:grocery/main', JSON.stringify(catalogue));
    localStorage.setItem('ironlog:grocery/2026-06', JSON.stringify(old));
    localStorage.setItem('ironlog:grocery/2026-09', JSON.stringify(now));
  }, { catalogue: CATALOGUE, old: OLD, now });
  await page.reload();
  await page.click('#tab-daily'); await page.click('#daily-grocery');
};
const line = page => page.getByRole('button', { name: /^Still have these\?/ });
const rows = page => page.locator('.gstilllist > li');

test('The line is folded on each visit, opens from the keyboard and lists the oldest first', async ({ page }) => {
  await open(page);
  await expect(line(page)).toHaveText('Still have these? (2)');
  await expect(line(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(rows(page).first()).toBeHidden();
  await line(page).focus(); await page.keyboard.press('Enter');
  await expect(line(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).nth(0)).toContainText('Ticked since Jun 2026, no purchase saved'); // Salt counts from 1 June, before Rice's 3 June
  await expect(rows(page).nth(1)).toContainText('Last bought 3 Jun');
  for (const name of ['Still have it: Rice', 'Ran out: Rice']) expect((await page.getByRole('button', { name }).boundingBox()).height).toBeGreaterThanOrEqual(44);
  await page.click('#groc-view-bought'); await expect(line(page)).toHaveCount(0);
  await page.click('#groc-view-shopping'); await expect(line(page)).toHaveAttribute('aria-expanded', 'false');
});

test('Ran out puts the item on Shopping, and Undo takes it off again', async ({ page }) => {
  await open(page);
  const onList = page.locator('section.gstore').getByText('Rice', { exact: true });
  await expect(onList).toHaveCount(0);
  await line(page).click();
  await page.getByRole('button', { name: 'Ran out: Rice' }).click();
  await expect(onList).toBeVisible();
  await expect(page.locator('.gstill .removednote')).toContainText('Ran out of Rice.');
  const undo = page.locator('.gstill').getByRole('button', { name: 'Undo' });
  await expect(undo).toBeFocused();
  await undo.click();
  await expect(onList).toHaveCount(0);
  await expect(line(page)).toHaveText('Still have these? (2)');
});

test('Still have it removes the row across a reload, and Undo brings it back', async ({ page }) => {
  await open(page);
  await line(page).click();
  await page.getByRole('button', { name: 'Still have it: Rice' }).click();
  await expect(line(page)).toHaveText('Still have these? (1)');
  await expect(page.locator('.gstill .removednote')).toContainText('Kept Rice.');
  await page.locator('.gstill').getByRole('button', { name: 'Undo' }).click();
  await expect(line(page)).toHaveText('Still have these? (2)');
  await page.getByRole('button', { name: 'Still have it: Rice' }).click();
  await page.getByRole('button', { name: 'Still have it: Salt' }).click();
  await expect(line(page)).toHaveCount(0);
  await expect(page.locator('.gstill .removednote')).toContainText('Kept Salt.'); // the Undo stays after the last row
  await page.reload();
  await page.click('#tab-daily'); await page.click('#daily-grocery');
  await expect(page.locator('#groc-month')).toBeVisible();
  await expect(line(page)).toHaveCount(0);
});

test('Nothing is drawn with nothing to ask about, on another month, while searching or selecting', async ({ page }) => {
  await open(page);
  await expect(line(page)).toBeVisible();
  await page.click('#groc-prev'); await expect(line(page)).toHaveCount(0);
  await page.click('#groc-next'); await expect(line(page)).toBeVisible();
  await page.getByRole('searchbox').fill('ri'); await expect(line(page)).toHaveCount(0);
  await page.getByRole('searchbox').fill(''); await expect(line(page)).toBeVisible();
  await page.click('#groc-select'); await expect(line(page)).toHaveCount(0);
  await page.click('#groc-select'); await expect(line(page)).toBeVisible();
  await line(page).click();
  await page.getByRole('button', { name: 'Still have it: Rice' }).click();
  await page.click('#groc-prev');
  await expect(page.locator('.gstill .removednote')).toContainText('Kept Rice.'); // a pending Undo still shows
  await open(page, { now: { lines: { milk: { got: true, at: '2026-09-20T10:00' } }, pulled: [], carried: '2026-06' } });
  await expect(page.locator('#groc-month')).toBeVisible();
  await expect(page.locator('.gstill')).toBeEmpty();
});

test('On a phone the line and both buttons are full targets and nothing scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await open(page);
  expect((await line(page).boundingBox()).height).toBeGreaterThanOrEqual(44);
  await line(page).click();
  for (const name of ['Still have it: Rice', 'Ran out: Rice']) expect((await page.getByRole('button', { name }).boundingBox()).height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
