import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';
// Phone stretch sections are bars since brief stretch-phone-sections (default: Pre open, Post closed); these tests were written for the full sections, so both start open here. e2e/stretchPhoneSections.spec.js tests the bars.
test.beforeEach(async ({ page }) => { await page.addInitScript(() => { for (const p of ['dynamic', 'static']) if (!localStorage.getItem('ironlog:secfold:' + p)) localStorage.setItem('ironlog:secfold:' + p, 'open'); }); });

// A Board day's stretch sections have Collapse all / Expand all at their end (the Skip box, Skip day button and phone ⋯ menu are gone: brief stretch-reference-list; the Stretches page is gone: brief merged-board part 2).
// A stretch's video link is the play icon alone. Wiring and layout only.
const open = async (page, w, h) => {
  await page.setViewportSize({ width: w, height: h });
  await page.reload();
  await expect(page.locator('.col.sel .stretchday').first()).toBeAttached();
};

test('the stretch sections have no Skip box, no ⋯ menu and no Skip day button, and a stale Skip in old data is ignored', async ({ page }) => {
  await open(page, 390, 844);
  const col = page.locator('.col.sel .stretchday');
  await expect(col.locator('.restchk')).toHaveCount(0); // the Board's own day and rest ticks sit in the workout header, not in a stretch section
  await expect(col.locator('.daymore')).toHaveCount(0);
  await expect(col.getByRole('button', { name: /Skip/ })).toHaveCount(0);
  const fold = col.locator('.sday-fold').first();
  await expect(fold).toBeVisible();
  const lab = await fold.boundingBox();
  expect(lab.x + lab.width).toBeGreaterThan(390 - 30); // Collapse all sits at the right end
  expect(lab.height).toBeGreaterThanOrEqual(44);
});

test('a stretch has a play icon with the site and name as its label; a group header is a 44px button with no box or dot before the name', async ({ page }) => {
  await open(page, 390, 844);
  const col = page.locator('.col.sel .stretchday');
  const head = col.locator('article.card .grphead').first();
  await expect(head.locator('input')).toHaveCount(0);
  expect((await head.boundingBox()).height).toBeGreaterThanOrEqual(44);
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
  const row = col.locator('.stretchday .strrow', { has: page.locator('a.watch-icon') }).first();
  const link = await row.locator('a.watch-icon').boundingBox();
  expect(link.x + link.width).toBeLessThanOrEqual(colBox.x + colBox.width + 1);
  expect(link.x).toBeGreaterThan(colBox.x);
});

test('the desktop group header does not overlap the first row, and axe is clean with a group folded, light and dark', async ({ page }) => {
  await open(page, 1280, 900);
  const col = page.locator('#col-1 .stretchday');
  const head = col.locator('article.card .grphead').first();
  const first = col.locator('article.card').first().locator('.strrow').first(); // the first stretch card of the day (Sunday's Post-workout)
  const g = await head.boundingBox(); const r = await first.boundingBox();
  expect(g.y + g.height, 'the header ends above the first row').toBeLessThanOrEqual(r.y + 1);
  await col.locator('article.card .grphead').nth(1).click();
  await head.focus();
  await page.keyboard.press('Space'); // Space folds it, as a click does
  await expect(head).toHaveAttribute('aria-expanded', 'false');
  const res = await new AxeBuilder({ page }).analyze();
  expect(res.violations).toEqual([]);
  await page.emulateMedia({ colorScheme: 'dark' });
  const dark = await new AxeBuilder({ page }).analyze();
  expect(dark.violations).toEqual([]);
});
