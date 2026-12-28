import { test, expect } from './fixtures.js';

// The Mode menu lists Semi-annual and Quarterly, a pick is saved, and the accent focus ring is hidden after a mouse press (on the menu or on its label) but still drawn when the keyboard reaches it.
const outline = page => page.locator('#board-mode').evaluate(el => getComputedStyle(el).outlineStyle);

test('the Mode menu lists Semi-annual and Quarterly, and Quarterly is saved as mode 4', async ({ page }) => {
  const sel = page.locator('#board-mode');
  await expect(sel.locator('option')).toHaveText(['Fixed', 'Monthly', 'Semi-annual', 'Quarterly']);
  await sel.selectOption('4');
  await expect(sel).toHaveValue('4');
  await page.reload();
  await expect(page.locator('#board-mode')).toHaveValue('4');
});

test('a mouse press on the Mode menu or its label shows no focus ring, and Tab brings it back', async ({ page }) => {
  await page.locator('#board-mode').click();
  await page.keyboard.press('Escape');
  expect(await outline(page)).toBe('none');
  await page.locator('body').click({ position: { x: 1, y: 1 } });
  await page.locator('label[for="board-mode"] > span').first().click();
  expect(await outline(page)).toBe('none');
  await page.locator('body').click({ position: { x: 1, y: 1 } });
  await page.locator('#board-mode').focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(page.locator('#board-mode')).toBeFocused();
  expect(await outline(page)).toBe('solid');
});
