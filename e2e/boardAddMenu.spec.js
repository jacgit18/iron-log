import { test, expect } from './fixtures.js';

// Brief merged-board, part 3: the + Add menu in the Board's week card and the weekday preset it gives the stretch form. Which weekday and which items is src/lib/stretchAdd.test.ts;
// what a unit test cannot catch is here: the menu opening and closing, the form coming up already set, and the saved stretch landing on that day only.
const dlg = page => page.getByRole('dialog');
const PICK = (page, d) => dlg(page).getByRole('button', { name: d, exact: true });

test.describe('phone', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('the menu is in the week card, 44 px tall, and closes on Escape and on a tap outside', async ({ page }) => {
    await page.goto('/');
    const add = page.locator('#board-add');
    await expect(add).toBeVisible();
    expect((await add.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(await add.evaluate(el => !!el.closest('.wdc'))).toBe(true);
    await add.click();
    await expect(add).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#board-add-dynamic')).toHaveText('Pre-workout stretch, Sunday');
    await expect(page.locator('#board-add-static')).toHaveText('Post-workout stretch, Sunday');
    await page.keyboard.press('Escape');
    await expect(page.locator('#board-add-list')).toHaveCount(0);
    await expect(add).toBeFocused();
    await add.click();
    await page.mouse.click(4, 780); // a press on the page, outside the card and the list
    await expect(page.locator('#board-add-list')).toHaveCount(0);
  });

  test('the selected day is the preset: Tuesday, Post-workout opens the form on the Post-workout phase and Pick days with Tue ticked', async ({ page }) => {
    await page.goto('/');
    await page.locator('#daytab-3').click(); // Day 3 is Tuesday
    await page.locator('#board-add').click();
    await expect(page.locator('#board-add-static')).toHaveText('Post-workout stretch, Tuesday');
    await page.locator('#board-add-static').click();
    await expect(page.locator('#board-add-list')).toHaveCount(0);
    await expect(dlg(page).getByRole('heading')).toHaveText('New stretch');
    await expect(page.locator('#stretch-phase button[aria-pressed="true"]')).toHaveText('Static');
    await expect(dlg(page).getByLabel('How often')).toHaveValue('days');
    await expect(PICK(page, 'Tue')).toHaveAttribute('aria-pressed', 'true');
    for (const d of ['Sun', 'Mon', 'Wed', 'Thu', 'Fri', 'Sat']) await expect(PICK(page, d)).toHaveAttribute('aria-pressed', 'false');
  });

  test('saving from the menu puts the stretch on that day only, in that section', async ({ page }) => {
    await page.goto('/');
    await page.locator('#daytab-3').click();
    await page.locator('#board-add').click();
    await page.locator('#board-add-dynamic').click();
    const name = dlg(page).getByRole('combobox', { name: 'Name' });
    await name.fill('Preset Opener');
    await name.press('Tab');
    await dlg(page).getByRole('button', { name: 'Save' }).click();
    await expect(dlg(page)).toHaveCount(0);
    await expect(page.locator('#col-3 .strrow').filter({ hasText: 'Preset Opener' })).toHaveCount(1);
    await page.locator('#daytab-4').click();
    await expect(page.locator('#col-4 .strrow').filter({ hasText: 'Preset Opener' })).toHaveCount(0);
  });

  test('the Add stretch row at the end of a section is unchanged: no day preset', async ({ page }) => {
    await page.goto('/');
    await page.locator('#sday-add-dynamic-0').click();
    await expect(dlg(page).getByLabel('How often')).toHaveValue('every');
  });
});

test.describe('desktop', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('the menu sits in the week card and adds for today (Thursday in the fixtures)', async ({ page }) => {
    await page.goto('/');
    const add = page.locator('#board-add');
    expect(await add.evaluate(el => !!el.closest('.wsec'))).toBe(true);
    await add.click();
    await expect(page.locator('#board-add-dynamic')).toHaveText('Pre-workout stretch, Thursday');
    await page.locator('#board-add-dynamic').click();
    await expect(page.locator('#stretch-phase button[aria-pressed="true"]')).toHaveText('Dynamic');
    await expect(dlg(page).getByLabel('How often')).toHaveValue('days');
    await expect(PICK(page, 'Thu')).toHaveAttribute('aria-pressed', 'true');
    await expect(PICK(page, 'Fri')).toHaveAttribute('aria-pressed', 'false');
  });
});
