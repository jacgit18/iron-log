import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';
// Phone stretch sections are bars since brief stretch-phone-sections (default: Pre open, Post closed); these tests were written for the full sections, so both start open here. e2e/stretchPhoneSections.spec.js tests the bars.
test.beforeEach(async ({ page }) => { await page.addInitScript(() => { for (const p of ['dynamic', 'static']) if (!localStorage.getItem('ironlog:secfold:' + p)) localStorage.setItem('ironlog:secfold:' + p, 'open'); }); });

// A Board day's stretch rows on a phone: a stretch is one compact line (its name, then the play link), with no tick box (e2e/stretchReference.spec.js).
const open = async page => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.locator('.col.sel .stretchday article.card').first()).toBeVisible();
};

test('a stretch row is one line: the name, then the play link on the same line, and no tick box', async ({ page }) => {
  await open(page);
  const row = page.locator('.col.sel .stretchday .strrow', { has: page.locator('a.watch-icon') }).first();
  await expect(row.locator('input.chk')).toHaveCount(0);
  const link = await row.locator('a.watch-icon').boundingBox();
  const name = await row.locator('.exh').boundingBox();
  expect(Math.abs((link.y + link.height / 2) - (name.y + name.height / 2))).toBeLessThan(12);
  expect(link.x).toBeGreaterThan(name.x);
});

test('the stretch half has no progress line', async ({ page }) => {
  await open(page);
  await expect(page.locator('.stretchday .progress')).toHaveCount(0);
});

test('the phone Board with its stretch rows has no accessibility violations', async ({ page }) => {
  await open(page);
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations).toEqual([]);
});
