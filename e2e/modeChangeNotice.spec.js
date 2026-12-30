import { test, expect } from './fixtures.js';

// Brief mode-change-notice: a Program mode change that makes the week show the other program says so with Undo, and a line under the week
// card stays while the week holds ticks and moves that belong to the program not showing. What a unit test cannot catch is here: the wiring
// to the Toaster, the line in the Board's notices, the reload, and the A / B switch. The rules are unit tests: lib/hiddenWeekState.test.ts, store/modeChangeNotice.test.ts.
// The fixed date is a Thursday in September (odd month), so Monthly mode shows Program B and Fixed shows Program A.
const mode = page => page.locator('#board-mode');
const line = page => page.getByRole('status', { name: 'Hidden ticks and moves' });
// A ticked card folds into Day 1's closed Finished bar, so "ticked" is that bar being there; the box is clicked by its card id (B-d1s1, a Program B card on Day 1).
const ticked = page => page.locator('#finished-bar-1');
const tickIt = async page => { await page.locator('#chk-B-d1s1').click(); await expect(ticked(page)).toBeVisible(); };
const notice = page => page.locator('.removednote');

test('a mode change that hides ticks says so with Undo, and a line stays under the week card', async ({ page }) => {
  await mode(page).selectOption('2');
  await expect(line(page)).toHaveCount(0);
  await tickIt(page);
  await mode(page).selectOption('1');
  await expect(notice(page)).toContainText('Program mode changed. This week now shows Program A; ticks and moves made on Program B are hidden.');
  await expect(line(page)).toHaveText('This week has ticks and moves from Program B, which is not showing. Change Program mode to show them.');
  await notice(page).getByRole('button', { name: 'Undo' }).click();
  await expect(mode(page)).toHaveValue('2');
  await expect(ticked(page)).toBeVisible();
  await expect(line(page)).toHaveCount(0);
});

test('the line is still there after a reload and goes when the program shows again', async ({ page }) => {
  await mode(page).selectOption('2');
  await tickIt(page);
  await mode(page).selectOption('1');
  await expect(line(page)).toBeVisible();
  await page.reload();
  await expect(line(page)).toBeVisible();
  await expect(notice(page)).toHaveCount(0); // the notice was the Toaster's; the line covers a day later
  await mode(page).selectOption('2');
  await expect(line(page)).toHaveCount(0);
  await expect(ticked(page)).toBeVisible();
});

test('no notice and no line when nothing is ticked, and none on another week', async ({ page }) => {
  await mode(page).selectOption('2');
  await mode(page).selectOption('1');
  await expect(notice(page)).toHaveCount(0);
  await expect(line(page)).toHaveCount(0);
  await mode(page).selectOption('2');
  await tickIt(page);
  await mode(page).selectOption('1');
  await expect(line(page)).toBeVisible();
  await page.getByRole('button', { name: /next week/i }).first().click();
  await expect(line(page)).toHaveCount(0);
});

test('the A / B switch gives the same notice', async ({ page }) => {
  await mode(page).selectOption('2');
  await tickIt(page);
  await page.getByRole('button', { name: /Program A/ }).first().click();
  await expect(notice(page)).toContainText('Program changed for this week. This week now shows Program A; ticks and moves made on Program B are hidden.');
  await notice(page).getByRole('button', { name: 'Undo' }).click();
  await expect(ticked(page)).toBeVisible();
});
