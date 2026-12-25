import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';

// The Stretches day header has a Skip box at its right end, like Rest on the Workout board (it replaced the Skip day button and the phone ⋯ menu).
// Group headers show a count only (no box), and a stretch's video link is the play icon alone. Wiring and layout only: the tally is in lib/stretches tests.
const open = async (page, w, h) => {
  await page.setViewportSize({ width: w, height: h });
  await page.reload();
  await page.getByText('Stretches', { exact: true }).first().click();
};

for (const [name, w, h] of [['phone', 390, 844], ['desktop', 1280, 900]]) {
  test(`${name}: the Skip box greys the day, disables its tick-all box, and unticking brings it back`, async ({ page }) => {
    await open(page, w, h);
    const col = page.locator(name === 'phone' ? '.col.sel' : '.strroot .col').first();
    const box = col.locator('.colhead .restchk input');
    const all = col.locator('.colhead > input.chk');
    await expect(col.locator('.colhead .restchk')).toContainText('Skip');
    await expect(box).not.toBeChecked();
    await box.check();
    await expect(box).toBeChecked();
    await expect(all).toBeDisabled();
    await expect(col).toContainText('Skipped.');
    await expect(col.locator('article.card:not(.warmgrp) .grphead')).toHaveCount(0);
    await expect(col.locator('.colhead .restchk')).toContainText('Skipped');
    await box.uncheck();
    await expect(all).toBeEnabled();
    await expect(col.locator('article.card:not(.warmgrp) .grphead').first()).toBeVisible();
  });
}

test('the Skip box sits at the right end of the header, 44px tall, and no ⋯ menu or Skip day button is left', async ({ page }) => {
  await open(page, 390, 844);
  const col = page.locator('.col.sel');
  const lab = await col.locator('.colhead .restchk').boundingBox();
  expect(lab.x + lab.width).toBeGreaterThan(390 - 30);
  expect(lab.height).toBeGreaterThanOrEqual(44);
  await expect(col.locator('.daymore')).toHaveCount(0);
  await expect(col.getByRole('button', { name: /Skip day/ })).toHaveCount(0);
});

test('a group header has its name and its count, the count is the tick-all button (mouse and keyboard), and there is no box or dot before the name; a stretch has a play icon with the site and name as its label', async ({ page }) => {
  await open(page, 390, 844);
  const col = page.locator('.col.sel');
  const head = col.locator('article.card:not(.warmgrp) .grphead').first();
  await expect(head.locator('.count')).toHaveText(/\d+\/\d+/);
  await expect(head.locator('input')).toHaveCount(0); // a group is not a second tick box beside the name
  const grp = head.getByRole('button', { name: /^\d+\/\d+ of .* done$/ });
  expect((await grp.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await expect(grp).toHaveAttribute('aria-pressed', 'false');
  await grp.click();
  await expect(grp).toHaveAttribute('aria-pressed', 'true');
  await expect(head.locator('.count')).toHaveText(/^(\d+)\/\1$/);
  await grp.focus();
  await page.keyboard.press('Enter');
  await expect(grp).toHaveAttribute('aria-pressed', 'false');
  const link = col.locator('.strrow a.watch-icon').first();
  await expect(link).toHaveAttribute('aria-label', /\(opens in a new tab\)/);
  await expect(link).not.toContainText('Watch on');
  expect((await link.boundingBox()).width).toBeGreaterThanOrEqual(44);
  expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);
  // Stretches to try keeps its worded link
  await expect(page.locator('.experiments a.watch-icon')).toHaveCount(0);
});

test('the play icon never overflows its row, at 320px, with a long name', async ({ page }) => {
  await open(page, 320, 700);
  const col = page.locator('.col.sel');
  const colBox = await col.boundingBox();
  const row = col.locator('.strrow', { has: page.locator('a.watch-icon') }).first();
  const link = await row.locator('a.watch-icon').boundingBox();
  expect(link.x + link.width).toBeLessThanOrEqual(colBox.x + colBox.width + 1);
  expect(link.x).toBeGreaterThan(colBox.x);
});

test('the Stretches tab has no accessibility violations with a day skipped', async ({ page }) => {
  await open(page, 390, 844);
  await page.locator('.col.sel .colhead .restchk input').check();
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations).toEqual([]);
});

test('the group count button: Space ticks it, it does not overlap the first stretch row, and axe is clean with a group ticked (desktop)', async ({ page }) => {
  await open(page, 1280, 900);
  const col = page.locator('.strroot .col').first();
  const grp = col.locator('article.card:not(.warmgrp) .grphead .grpall').first();
  const first = col.locator('article.card:not(.warmgrp)').first().locator('.strrow').first();
  const g = await grp.boundingBox(); const r = await first.boundingBox();
  expect(g.y + g.height, 'the count button ends above the first row').toBeLessThanOrEqual(r.y + 1);
  await grp.focus();
  await page.keyboard.press('Space');
  await expect(grp).toHaveAttribute('aria-pressed', 'true');
  const res = await new AxeBuilder({ page }).analyze();
  expect(res.violations).toEqual([]);
  await page.emulateMedia({ colorScheme: 'dark' });
  const dark = await new AxeBuilder({ page }).analyze();
  expect(dark.violations).toEqual([]);
});
