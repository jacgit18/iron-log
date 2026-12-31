import { test, expect } from './fixtures.js';

// Brief exercises-to-settings (ADR 199): the exercise list lives under Settings > Your exercises. What a node test cannot check: the row opens the screen,
// the Program tab no longer has an Exercises view, Edit opens the exercise sheet (muscle tags stay editable), Back goes up one screen.
test('Settings has a Your exercises row; the page has Muscle filter with Not tagged yet, Edit opens the sheet with its muscle chips, Back returns to Settings', async ({ page }) => {
  await page.goto('/#/settings');
  await page.getByRole('button', { name: /^Your exercises/ }).click();
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#/settings/exercises');
  const lib = page.locator('.exlib');
  await expect(lib.getByRole('heading', { name: 'Your exercises' })).toBeVisible();
  await expect(lib.getByRole('button', { name: '+ New exercise' })).toBeVisible();
  await expect(lib.getByRole('combobox', { name: 'Muscle' }).locator('option', { hasText: 'Not tagged yet' })).toHaveCount(1);
  await lib.getByRole('button', { name: /^Edit / }).first().click();
  const dlg = page.getByRole('dialog');
  await expect(dlg.getByText('Muscles', { exact: true })).toBeVisible();
  await dlg.getByRole('button', { name: 'Cancel' }).click();
  await expect(dlg).toHaveCount(0);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#/settings');
});

test('the Program tab has no Exercises view on a phone or a desktop', async ({ page }) => {
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/#/program');
    await expect(page.getByRole('group', { name: 'Program tab view' }).getByRole('button', { name: 'Exercises' })).toHaveCount(0);
  }
});
