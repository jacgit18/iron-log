import { test, expect } from './fixtures.js';

// Brief stretch-board-add-no-library. What a unit test cannot catch: the add button in the week card, the sheet's How often field with its day chips,
// tapping a stretch to edit it, and the old Program address. The rules (day filter, migration) are unit tests in src/lib/stretchBoardAdd.test.ts.
const dlg = page => page.getByRole('dialog');
const openBoard = async page => { await page.goto('/'); await page.click('#board-stretches'); await expect(page.locator('#stretch-add')).toBeVisible(); };
const addStretch = async (page, name, how, days = []) => {
  await page.click('#stretch-add');
  await dlg(page).getByRole('combobox', { name: 'Name' }).fill(name);
  await dlg(page).getByRole('combobox', { name: 'Name' }).press('Tab'); // closes the picker's list
  await dlg(page).getByLabel('How often').selectOption(how);
  for (const d of days) await dlg(page).getByRole('button', { name: d, exact: true }).click();
  await dlg(page).getByRole('button', { name: 'Save' }).click();
};
const rowsOn = (page, d) => page.locator(`#scol-${d} .strrow`).filter({ hasText: 'Hip Opener' });

test.describe('desktop', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test('+ New stretch in the week card opens the form; Every day puts the stretch on every day', async ({ page }) => {
    await openBoard(page);
    await page.click('#stretch-add');
    await expect(dlg(page).getByRole('heading')).toHaveText('New stretch');
    await expect(dlg(page).getByLabel('How often').locator('option')).toHaveText(['Every day', 'Once in a while', 'Pick days']); // no Library only
    await expect(dlg(page).getByRole('button', { name: 'Mon', exact: true })).toHaveCount(0); // the day chips show only for Pick days
    await dlg(page).getByRole('button', { name: 'Cancel' }).click();
    await addStretch(page, 'Hip Opener', 'every');
    await expect(dlg(page)).toHaveCount(0);
    for (const d of [0, 3, 6]) await expect(rowsOn(page, d)).toHaveCount(1);
  });

  test('Pick days: Mon Wed Fri shows only on those days, and none ticked is refused', async ({ page }) => {
    await openBoard(page);
    await page.click('#stretch-add');
    await dlg(page).getByRole('combobox', { name: 'Name' }).fill('Hip Opener');
    await dlg(page).getByRole('combobox', { name: 'Name' }).press('Tab');
    await dlg(page).getByLabel('How often').selectOption('days');
    await dlg(page).getByRole('button', { name: 'Save' }).click();
    await expect(dlg(page).getByRole('alert')).toHaveText('Pick at least one day.');
    for (const d of ['Mon', 'Wed', 'Fri']) await dlg(page).getByRole('button', { name: d, exact: true }).click();
    await expect(dlg(page).getByRole('button', { name: 'Mon', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await dlg(page).getByRole('button', { name: 'Save' }).click();
    await expect(dlg(page)).toHaveCount(0);
    for (const d of [1, 3, 5]) await expect(rowsOn(page, d)).toHaveCount(1);
    for (const d of [0, 2, 4, 6]) await expect(rowsOn(page, d)).toHaveCount(0);
    // editing it again opens with its days ticked, and switching to Every day puts it on all of them
    await page.locator('#scol-1').getByRole('button', { name: 'Edit Hip Opener' }).click();
    await expect(dlg(page).getByLabel('How often')).toHaveValue('days');
    await expect(dlg(page).getByRole('button', { name: 'Wed', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await dlg(page).getByLabel('How often').selectOption('every');
    await dlg(page).getByRole('button', { name: 'Save' }).click();
    await expect(rowsOn(page, 0)).toHaveCount(1);
  });

  test('tapping a stretch opens it for edit and delete, and Undo puts it back', async ({ page }) => {
    await openBoard(page);
    await addStretch(page, 'Hip Opener', 'every');
    await page.locator('#scol-2').getByRole('button', { name: 'Edit Hip Opener' }).click();
    await expect(dlg(page).getByRole('heading')).toHaveText('Edit stretch');
    await dlg(page).getByRole('button', { name: 'Delete' }).click();
    await dlg(page).getByRole('button', { name: 'Tap again to delete' }).click();
    await expect(rowsOn(page, 2)).toHaveCount(0);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(rowsOn(page, 2)).toHaveCount(1);
  });

  test('Up and Down in the form reorder a stretch on the board, disable at the ends, and keep every stretch', async ({ page }) => {
    await openBoard(page);
    const names = d => page.locator(`#scol-${d} .strrow .exname`).allTextContents();
    const before = await names(2);
    const bands = before.filter(n => n === 'Scarecrow' || n === 'V Raise');
    expect(bands).toEqual(['Scarecrow', 'V Raise']);
    await page.locator('#scol-2').getByRole('button', { name: 'Edit V Raise' }).click();
    const up = dlg(page).getByRole('button', { name: 'Move V Raise up' });
    const down = dlg(page).getByRole('button', { name: 'Move V Raise down' });
    expect((await up.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await expect(up).toBeEnabled(); await expect(down).toBeDisabled(); // last in Bands
    await up.click();
    await expect(up).toBeDisabled(); await expect(down).toBeEnabled(); // now first
    await expect(down).toBeFocused(); // focus goes to the button that still works
    await expect(dlg(page).getByRole('status').filter({ hasText: 'moved up' })).toHaveText('V Raise moved up, position 1 of 2');
    await expect(dlg(page).getByText('A move is saved at once; Cancel does not undo it.')).toBeVisible();
    await dlg(page).getByRole('button', { name: 'Cancel' }).click(); // a move is saved at once, Cancel keeps it
    const after = await names(2);
    expect(after.slice(0, 2)).toEqual(['V Raise', 'Scarecrow']);
    expect([...after].sort()).toEqual([...before].sort()); // nothing lost or doubled
    await page.reload(); await expect(page.locator('#stretch-add')).toBeVisible();
    expect((await names(2)).slice(0, 2)).toEqual(['V Raise', 'Scarecrow']);
  });

  test('a new stretch has no order buttons until it is saved', async ({ page }) => {
    await openBoard(page);
    await page.click('#stretch-add');
    await expect(dlg(page).getByRole('group', { name: 'Order on the board' })).toHaveCount(0);
  });

  test('a Library only stretch from an old document is in Stretches to try with its tag, and not on the board', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('ironlog:stretches/main', JSON.stringify({ items: [
      { id: 'a', n: 'Daily One', group: 'Back', tier: 'primary' }, { id: 'lib', n: 'Old Library Stretch', group: 'Hips', tier: '', url: 'https://youtu.be/x' }], experiments: [] })));
    await openBoard(page);
    await expect(page.locator('#scol-2 .strrow').filter({ hasText: 'Old Library Stretch' })).toHaveCount(0);
    const card = page.locator('.explist .expcard').filter({ hasText: 'Old Library Stretch' });
    await expect(card).toHaveCount(1);
    await expect(card.locator('.tag')).toContainText('moved from Library only');
    // To my stretches opens the form filled in; saving with Once in a while moves it off the try list
    await card.getByRole('button', { name: /to my stretches/ }).click();
    await expect(dlg(page).getByRole('combobox', { name: 'Name' })).toHaveValue('Old Library Stretch');
    await dlg(page).getByLabel('How often').selectOption('sometimes');
    await dlg(page).getByRole('button', { name: 'Save' }).click();
    await expect(card).toHaveCount(0);
    await expect(page.locator('#scol-2 .strrow').filter({ hasText: 'Old Library Stretch' })).toHaveCount(1);
  });
});

test('the Program tab has no Stretches section, and its old address opens the Stretches board', async ({ page }) => {
  await page.goto('/#/program');
  await expect(page.getByRole('group', { name: 'Program tab view' }).getByRole('button', { name: 'Stretches', exact: true })).toHaveCount(0);
  await page.goto('/#/program/stretches');
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#/board/stretches');
  await expect(page.locator('#stretch-add')).toBeVisible();
});

test('phone: the add button sits in the week card and the form fits', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await openBoard(page);
  const b = await page.locator('#stretch-add').boundingBox();
  expect(b.height).toBeGreaterThanOrEqual(44);
  expect(b.x + b.width).toBeLessThanOrEqual(375);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.click('#stretch-add');
  await dlg(page).getByLabel('How often').selectOption('days');
  const chips = await dlg(page).locator('.pdchips .btn').all();
  expect(chips).toHaveLength(7);
  for (const c of chips) expect((await c.boundingBox()).height).toBeGreaterThanOrEqual(44);
});
