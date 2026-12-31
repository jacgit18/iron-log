import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';

// Brief board-tip-of-the-day: the pick is a unit test (src/lib/tipOfDay.test.ts); this checks the wiring: no strip without a pinned tip, the
// strip shows the tip's title and one line, See all opens program/tips, Hide hides it for today only, a long title stays on one line.
const strip = page => page.getByRole('region', { name: 'Pinned tip' });
const add = async (page, t, body, pin) => {
  await page.goto('/#/program/tips');
  await page.locator('.tips').getByRole('button', { name: 'New tip' }).click();
  await page.getByLabel('Title', { exact: true }).fill(t);
  await page.getByLabel('Tip', { exact: true }).fill(body);
  if (pin) await page.getByLabel('Pin to the top').check();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
};
const board = async page => { await page.goto('/#/board'); await page.locator('.boardroot').waitFor(); };

test('no strip without tips or without a pinned tip, and it takes no space', async ({ page }) => {
  await board(page);
  await expect(strip(page)).toHaveCount(0);
  await add(page, 'Unpinned', 'Not pinned');
  await board(page);
  await expect(strip(page)).toHaveCount(0);
});

test('a pinned tip shows its title and text; See all opens Tips; Hide hides it for today only', async ({ page }) => {
  await add(page, 'Brace first', 'Brace your core before every rep.', true);
  await board(page);
  await expect(strip(page)).toContainText('Brace first');
  await expect(strip(page)).toContainText('Brace your core before every rep.');
  // Hide: gone now and after a reload, back when the stored date is not today's.
  const axe = await new AxeBuilder({ page }).include('.tipday').analyze();
  expect(axe.violations).toEqual([]);
  await strip(page).getByRole('button', { name: 'Hide the pinned tip for today' }).click();
  await expect(strip(page)).toHaveCount(0);
  await page.reload(); await page.locator('.boardroot').waitFor();
  await expect(strip(page)).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem('ironlog:hidetipday', JSON.stringify('2000-01-01')));
  await page.reload();
  await expect(strip(page)).toBeVisible();
  await strip(page).getByRole('button', { name: 'See all' }).click();
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#/program/tips');
  await expect(page.locator('.tips')).toBeVisible();
});

test('a very long title and text stay on one line and the buttons stay 44 px', async ({ page }) => {
  await add(page, 'T'.repeat(80), 'word '.repeat(300), true);
  await board(page);
  const line = strip(page).locator('.tipday-line');
  await expect(line).toBeVisible();
  const h = await line.evaluate(el => ({ h: el.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(el).lineHeight), over: el.scrollWidth > el.clientWidth }));
  expect(h.h).toBeLessThan(h.lh * 1.5);
  expect(h.over).toBe(true);
  for (const name of ['See all', 'Hide the pinned tip for today']) {
    const b = await strip(page).getByRole('button', { name }).boundingBox();
    expect(b.height).toBeGreaterThanOrEqual(44); expect(b.width).toBeGreaterThanOrEqual(44);
  }
  const doc = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(doc).toBe(true);
});

// The strip's label, region and icon-only buttons pass axe in both schemes at phone width (the Board's own specs never have a pinned tip).
for (const scheme of ['light', 'dark']) {
  test(`the pinned tip strip has no accessibility violations (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width: 390, height: 844 });
    await add(page, 'Brace first', 'Brace your core before every rep.', true);
    await board(page);
    await expect(strip(page)).toBeVisible();
    const r = await new AxeBuilder({ page }).include('[aria-label="Pinned tip"]').analyze();
    expect(r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(' ')}`)).toEqual([]);
  });
}

test('an app left open past midnight shows the next day\'s tip and brings a hidden strip back', async ({ page }) => {
  await add(page, 'First', 'First body', true);
  await add(page, 'Second', 'Second body', true);
  await board(page);
  const before = await strip(page).locator('.tipday-title').textContent();
  await strip(page).getByRole('button', { name: 'Hide the pinned tip for today' }).click();
  await expect(strip(page)).toHaveCount(0);
  await page.clock.fastForward('24:00:00');
  await expect(strip(page)).toBeVisible();
  const after = await strip(page).locator('.tipday-title').textContent();
  expect(after).not.toBe(before);
});
