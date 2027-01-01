import { test, expect } from './fixtures.js';

// Brief body-weight-hide-after-save: the Board asks for the week's weigh-in until it is saved, then the row is gone and the notice offers Undo. The fixture's clock is Thu Sep 24 2026.
const sizes = { phone: { width: 390, height: 844 }, desktop: { width: 1280, height: 900 } };
const open = async (page, size) => { await page.setViewportSize(sizes[size]); await page.reload(); };
const row = page => page.locator('.bwrow');
const save = async (page, v) => { await page.locator('#bw-in').fill(v); await row(page).getByRole('button', { name: 'Save' }).click(); };
const note = page => page.locator('.notice', { hasText: 'Body weight saved' });
const undo = page => page.getByRole('button', { name: 'Undo body weight' });
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('ironlog:body/main') || '{}').entries || []);

for (const size of Object.keys(sizes)) {
  test(`${size}: a week with no weigh-in shows the input; after Save the row and its slot are gone and Undo has focus`, async ({ page }) => {
    await open(page, size);
    await expect(page.locator('#bw-in')).toBeVisible();
    await save(page, '181.5');
    await expect(row(page)).toHaveCount(0);
    await expect(page.locator('.wdc-under')).toHaveCount(0); // no empty slot, so no hairline, in the phone card
    await expect(note(page)).toBeVisible();
    await expect(page.locator('#live-status')).toHaveText('Body weight saved'); // what a screen reader is told
    await expect(page.locator('#live-status .notice')).toHaveCount(0); // and it is not drawn twice
    await expect(undo(page)).toBeFocused();
    expect(await stored(page)).toHaveLength(1);
  });

  test(`${size}: Undo removes the weigh-in and brings the input back with the typed number`, async ({ page }) => {
    await open(page, size);
    await save(page, '181.5');
    await undo(page).click();
    await expect(page.locator('#bw-in')).toHaveValue('181.5');
    await expect(page.locator('#bw-in')).toBeFocused();
    await expect(note(page)).toHaveCount(0);
    await expect(page.getByText(/Removed/)).toHaveCount(0);
    expect(await stored(page)).toEqual([]);
  });
}

test('Enter saves, and the focused Undo is not pressed by the same key', async ({ page }) => {
  await open(page, 'desktop');
  await page.locator('#bw-in').fill('180');
  await page.locator('#bw-in').press('Enter');
  await expect(undo(page)).toBeFocused();
  expect(await stored(page)).toHaveLength(1);
});

test('Undo still works after the screen turns across 700px and after a visit to Progress', async ({ page }) => {
  await open(page, 'phone');
  await save(page, '181.5');
  await page.setViewportSize(sizes.desktop);
  await page.locator('#tab-progress').click();
  await page.locator('#tab-board').click();
  await undo(page).click();
  await expect(page.locator('.wsec #bw-in')).toHaveValue('181.5');
});

test('the notice expires like the other Undo notices and the row stays hidden', async ({ page }) => {
  await open(page, 'desktop');
  await save(page, '180');
  await page.locator('h1').first().click(); // focus leaves the notice, so its clock runs
  await page.clock.runFor(11_000);
  await expect(note(page)).toHaveCount(0);
  await expect(row(page)).toHaveCount(0);
});

test('a reload keeps the row hidden; next week and a past week show it', async ({ page }) => {
  await open(page, 'phone');
  await save(page, '180');
  await page.reload();
  await expect(page.locator('.wdc-tabs')).toBeVisible();
  await expect(row(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Next week' }).click();
  await expect(page.locator('#bw-in')).toHaveValue('');
  await page.getByRole('button', { name: 'Previous week' }).click();
  await expect(row(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Previous week' }).click();
  await expect(page.locator('#bw-in')).toBeVisible();
});

test('deleting this week’s weigh-in in Progress brings the row back on the Board', async ({ page }) => {
  await open(page, 'desktop');
  await save(page, '180');
  await page.locator('#tab-progress').click();
  const del = page.getByRole('button', { name: 'Delete Sep 24' });
  await del.click();
  await page.getByRole('button', { name: 'Delete Sep 24' }).click(); // the armed button asks once more
  await page.locator('#tab-board').click();
  await expect(page.locator('#bw-in')).toHaveValue('');
});
