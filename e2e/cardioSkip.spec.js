import { test, expect } from './fixtures.js';

// Brief cardio-skip: a cardio row is skipped for this week by its Skip button (or a swipe) and stays as a struck-through row with Undo.
// What a unit test cannot catch is here: the wiring to the Toaster notice, the struck-through row in its section, the measured 44 px tap areas, the swipe and the reload.
// The rules (flagged row, mark, week isolation, Progress) are unit tests: cardioBoard.test.ts, cardio.test.ts, store/cardioSkip.test.ts.
const dlg = page => page.getByRole('dialog');
const addCardio = async (page, { name = 'Zone 2 Test Bike', target = '30 min, effort 6' } = {}) => {
  await page.click('#tab-program');
  await page.getByRole('button', { name: '+ Add exercise', exact: true }).click();
  await page.uncheck('#slot-day-1'); await page.check('#slot-day-5');
  await dlg(page).getByRole('combobox', { name: /Exercise/ }).fill(name);
  await dlg(page).getByLabel('Program phase').selectOption('cardio');
  await dlg(page).locator('#slot-rx-0').fill(target);
  await dlg(page).getByRole('button', { name: 'Save' }).click();
  await expect(dlg(page)).toHaveCount(0);
  await page.click('#tab-board');
};
const row = page => page.locator('.cardiorow').first();
const skipBtn = page => page.getByRole('button', { name: 'Skip Zone 2 Test Bike this week' });
const undoRow = page => page.getByRole('button', { name: 'Undo skip for Zone 2 Test Bike' });

test('the Skip button strikes the row through in its section and shows the Undo notice; Undo brings it back', async ({ page }) => {
  await addCardio(page);
  await skipBtn(page).click();
  await expect(row(page)).toHaveAttribute('data-skipped', 'true');
  await expect(page.locator('.col:has(#colh-5) .stretchday[data-part="post"] .cardiorow.skipped')).toHaveCount(1);
  await expect(row(page).locator('.cardiorow-name')).toHaveCSS('text-decoration-line', 'line-through');
  await expect(row(page).locator('.cardiorow-line')).toHaveText('Skipped for this week');
  await expect(page.getByText('Skipped Zone 2 Test Bike for this week.')).toBeVisible();
  await page.getByRole('button', { name: 'Undo', exact: true }).first().click(); // the notice's Undo
  await expect(page.locator('.cardiorow.skipped')).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: 'Log Zone 2 Test Bike with the planned values' })).not.toBeChecked();
});

test('the Undo on the row takes the skip back after the notice is gone, and a skip survives a reload', async ({ page }) => {
  await addCardio(page);
  await skipBtn(page).click();
  await page.reload();
  await expect(row(page)).toHaveAttribute('data-skipped', 'true');
  await undoRow(page).click();
  await expect(page.locator('.cardiorow.skipped')).toHaveCount(0);
  await expect(skipBtn(page)).toBeVisible();
});

test('a ticked row skipped then undone has its tick back', async ({ page }) => {
  await addCardio(page);
  await page.getByRole('checkbox', { name: 'Log Zone 2 Test Bike with the planned values' }).check();
  await skipBtn(page).click();
  await expect(row(page)).toHaveAttribute('data-skipped', 'true');
  await page.getByRole('button', { name: 'Undo', exact: true }).first().click();
  await expect(page.getByRole('checkbox', { name: 'Zone 2 Test Bike logged. Tap to undo' })).toBeChecked();
});

test('the row\'s own Undo, while the notice is still up, also puts a ticked row\'s tick back', async ({ page }) => {
  await addCardio(page);
  await page.getByRole('checkbox', { name: 'Log Zone 2 Test Bike with the planned values' }).check();
  await skipBtn(page).click();
  await undoRow(page).click();
  await expect(page.getByRole('checkbox', { name: 'Zone 2 Test Bike logged. Tap to undo' })).toBeChecked();
});

test('the Skip and Undo buttons are 44 px tall and reachable by keyboard', async ({ page }) => {
  await addCardio(page);
  const b = await skipBtn(page).boundingBox();
  expect(b.width).toBeGreaterThanOrEqual(44); expect(b.height).toBeGreaterThanOrEqual(44);
  await skipBtn(page).focus(); await page.keyboard.press('Enter');
  const u = await undoRow(page).boundingBox();
  expect(u.width).toBeGreaterThanOrEqual(44); expect(u.height).toBeGreaterThanOrEqual(44);
  const rowBox = await row(page).boundingBox();
  expect(rowBox.height).toBeLessThanOrEqual(46); // still one thin row
});

// Synthetic touch events (as swipe.spec.js): a real finger is the real test.
const swipe = (page, dx) => page.evaluate(dx => {
  const el = document.querySelector('.cardiorow-main'); const row = el.closest('.cardiorow'); // a finger lands on the name button, which fills the row
  const r = row.getBoundingClientRect(); const x0 = r.left + r.width * 0.6, y0 = r.top + r.height / 2;
  const mk = (type, x, y) => { const t = new Touch({ identifier: 1, target: el, clientX: x, clientY: y }); return new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [t], targetTouches: type === 'touchend' ? [] : [t], changedTouches: [t] }); };
  el.dispatchEvent(mk('touchstart', x0, y0));
  for (const k of [0.25, 0.5, 0.75, 1]) el.dispatchEvent(mk('touchmove', x0 + dx * k, y0));
  el.dispatchEvent(mk('touchend', x0 + dx, y0));
}, dx);

test('a left swipe skips the row and a swipe on the skipped row takes it back', async ({ page }) => {
  await addCardio(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('tab', { name: /^D5 / }).click();
  await row(page).scrollIntoViewIfNeeded();
  await swipe(page, -150);
  await expect(row(page)).toHaveAttribute('data-skipped', 'true');
  await swipe(page, 150);
  await expect(page.locator('.cardiorow.skipped')).toHaveCount(0);
});
