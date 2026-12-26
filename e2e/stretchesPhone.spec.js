import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';

// The phone Stretches tab: a stretch is one compact line (its name, then the play link), with no tick box (e2e/stretchReference.spec.js).
const open = async page => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.getByText('Stretches', { exact: true }).first().click();
  await expect(page.locator('.col.sel article.card').first()).toBeVisible();
};

test('a stretch row is one line: the name, then the play link on the same line, and no tick box', async ({ page }) => {
  await open(page);
  const row = page.locator('.col.sel .strrow', { has: page.locator('a.watch-icon') }).first();
  await expect(row.locator('input.chk')).toHaveCount(0);
  const link = await row.locator('a.watch-icon').boundingBox();
  const name = await row.locator('.exh').boundingBox();
  expect(Math.abs((link.y + link.height / 2) - (name.y + name.height / 2))).toBeLessThan(12);
  expect(link.x).toBeGreaterThan(name.x);
});

test('there is no progress line and no separate summary box ', async ({ page }) => {
  await open(page);
  await expect(page.locator('.strroot .progress')).toHaveCount(0);
  await expect(page.locator('.bwrow')).toHaveCount(0);
});

test('the phone Stretches tab has no accessibility violations', async ({ page }) => {
  await open(page);
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations).toEqual([]);
});
