import { test, expect } from './fixtures.js';

// Brief ui-copy-trim: the Progress muscle list says it counts the plan, not the log, and Settings > App drops the "Saved on this device only."
// lines. A unit test cannot catch wording on the rendered page.
test('Progress says the muscle sets are planned, in the list and for a tapped muscle', async ({ page }) => {
  await page.click('#tab-progress');
  const box = page.locator('.mapbox');
  await expect(box.getByRole('heading', { name: 'Planned sets per week' })).toBeVisible();
  await expect(box.locator('path.mu title', { hasText: 'planned sets a week' }).first()).toBeAttached();
  await expect(box).toContainText('Counted from your program, not from what you have logged. Tap a muscle to see its exercises.');
  await box.locator('.mbar').first().click();
  await expect(box.locator('.mdetail')).toContainText(/About [\d.]+ planned sets a week/);
});

test('Settings has no "Saved on this device only." line and keeps the usage counts text', async ({ page }) => {
  await page.click('#tab-settings');
  await expect(page.getByRole('heading', { name: 'Text spacing' })).toBeVisible();
  for (const title of ['Text spacing', 'Rest timer alert', 'Alerts when Loadbearer is closed']) {
    const panel = page.locator('.settings section.panel', { has: page.getByRole('heading', { name: title }) });
    await expect(panel).toBeVisible();
    await expect(panel).not.toContainText('Saved on this device only.');
  }
  await expect(page.locator('#usage-what')).toContainText('Saved on this device only.'); // the usage counts paragraph is unchanged
});
