import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';

// The Exercise and Stretch libraries: a search box, filter chips, collapsible stretch groups and an Edit order mode.
const openLib = async (page, name) => { await page.click('#tab-program'); await page.getByRole('button', { name, exact: true }).click(); };
const lib = page => page.locator('.exlib');

test.use({ viewport: { width: 375, height: 800 } });

test('Exercise library: the search box and chips fit two lines, a chip filters and shows ×, Clear resets', async ({ page }) => {
  await openLib(page, 'Exercises');
  const bar = lib(page).locator('.libbar');
  await expect(bar.getByRole('searchbox')).toBeVisible();
  expect((await bar.boundingBox()).height).toBeLessThan(220); // search, one line of chips and the count
  const status = bar.getByRole('status');
  const total = Number((await status.textContent()).match(/^(\d+) exercises$/)[1]);
  await bar.getByRole('combobox', { name: 'Equipment' }).selectOption('barbell');
  await expect(bar.locator('.fsel.on')).toHaveCount(1);
  await expect(status).toHaveText(new RegExp(`^\\d+ of ${total} exercises$`));
  await bar.getByRole('button', { name: 'Clear Equipment filter' }).click();
  await expect(bar.locator('.fsel.on')).toHaveCount(0);
  await expect(status).toHaveText(`${total} exercises`);
  await bar.getByRole('searchbox').fill('zzzz-no-match');
  await expect(status).toHaveText(`0 of ${total} exercises`);
  await bar.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(status).toHaveText(`${total} exercises`);
});

for (const name of ['Exercises']) {
  test(`${name}: 44px targets, no sideways scroll, no accessibility violations`, async ({ page }) => {
    await openLib(page, name);
    for (const b of await lib(page).locator('.libbar, .libgroup').getByRole('button').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
    for (const b of await lib(page).locator('.fsel select').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const { violations } = await new AxeBuilder({ page }).include('.exlib').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(violations.map(v => v.id)).toEqual([]);
  });
}
