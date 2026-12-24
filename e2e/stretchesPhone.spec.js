import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';

// The phone Stretches tab: a stretch is one line (tick box beside its name), the summary lives in the progress line,
// and the day header has a Skip box at its right end (e2e/stretchSkipBox.spec.js).
const open = async page => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.getByText('Stretches', { exact: true }).first().click();
  await expect(page.locator('.col.sel article.card').first()).toBeVisible();
};

test('a stretch row is one line: the tick box sits beside the name', async ({ page }) => {
  await open(page);
  const row = page.locator('.col.sel .strrow').first();
  const box = await row.locator('input.chk').boundingBox();
  const name = await row.locator('.exh').boundingBox();
  expect(Math.abs((box.y + box.height / 2) - (name.y + name.height / 2))).toBeLessThan(12);
  expect(name.x).toBeGreaterThan(box.x);
});

test('there is no progress line and no separate summary box (the day tabs carry the counts)', async ({ page }) => {
  await open(page);
  await expect(page.locator('.strroot .progress')).toHaveCount(0);
  await expect(page.locator('.bwrow')).toHaveCount(0);
});

test('the phone Stretches tab has no accessibility violations', async ({ page }) => {
  await open(page);
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations).toEqual([]);
});
