import { test, expect } from './fixtures.js';

// Brief cardio-logging, PR 2: a cardio exercise is a thin tracked row in its day's Pre-workout or Post-workout section, never a workout card. What a unit test cannot catch is here:
// the Program editor and Log sheet wiring, the measured 44 px tap area, the section opening on a phone against a stored 'shut', the reload, and that the exercise is not drawn twice.
// The rules (target reader, line text, tick action, form limits, section rule) are unit tests: cardio.test.ts, cardioBoard.test.ts, cardioForm.test.ts, sectionFold.test.ts.
const dlg = page => page.getByRole('dialog');
// The fixed Thursday is Day 5; the exercise goes on that day.
const addCardio = async (page, { name = 'Zone 2 Test Bike', target = '30 min, effort 6', at = 'post' } = {}) => {
  await page.click('#tab-program');
  await page.getByRole('button', { name: '+ Add exercise', exact: true }).click();
  await page.uncheck('#slot-day-1'); await page.check('#slot-day-5');
  await dlg(page).getByRole('combobox', { name: /Exercise/ }).fill(name);
  await dlg(page).getByLabel('Program phase').selectOption('cardio');
  await expect(dlg(page).getByLabel('Weight (lb)')).toHaveCount(0); // cardio has no weight
  await dlg(page).locator('#slot-rx-0').fill(target);
  await dlg(page).locator('#slot-cardio-at-0').selectOption(at);
  await dlg(page).getByRole('button', { name: 'Save' }).click();
  await expect(dlg(page)).toHaveCount(0);
  await page.click('#tab-board');
};
const row = page => page.locator('.cardiorow').first();

test('a cardio exercise is one row in Post-workout, not a workout card, and not counted', async ({ page }) => {
  await page.click('#tab-board');
  const before = await page.locator('.col:has(#colh-5) .tally, .col:has(#colh-5) .withcount').allTextContents();
  await addCardio(page);
  await expect(page.locator('.board .card', { hasText: 'Zone 2 Test Bike' })).toHaveCount(0); // never a workout card
  await expect(page.locator('.cardiorow', { hasText: 'Zone 2 Test Bike' })).toHaveCount(1);
  await expect(page.locator('.col:has(#colh-5) .stretchday[data-part="post"] .cardiorow')).toHaveCount(1);
  await expect(page.locator('.col:has(#colh-5) .stretchday[data-part="pre"] .cardiorow')).toHaveCount(0);
  await expect(row(page).locator('.cardiorow-line')).toHaveText('30 min · effort 6');
  expect(await page.locator('.col:has(#colh-5) .tally, .col:has(#colh-5) .withcount').allTextContents()).toEqual(before); // the day's count did not move
});

test('Pre-workout puts the row in the other half', async ({ page }) => {
  await addCardio(page, { at: 'pre' });
  await expect(page.locator('.col:has(#colh-5) .stretchday[data-part="pre"] .cardiorow')).toHaveCount(1);
  await expect(page.locator('.col:has(#colh-5) .stretchday[data-part="post"] .cardiorow')).toHaveCount(0);
});

test('one tap logs the planned minutes, survives a reload, and a second tap undoes it', async ({ page }) => {
  await addCardio(page);
  const box = page.getByRole('checkbox', { name: 'Log Zone 2 Test Bike with the planned values' });
  await box.check();
  await expect(page.getByRole('checkbox', { name: 'Zone 2 Test Bike logged. Tap to undo' })).toBeChecked();
  await expect(row(page).locator('.cardiorow-line')).toHaveText('30 min · effort 6');
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Zone 2 Test Bike logged. Tap to undo' })).toBeChecked();
  await page.getByRole('checkbox', { name: 'Zone 2 Test Bike logged. Tap to undo' }).uncheck();
  await expect(page.getByRole('checkbox', { name: 'Log Zone 2 Test Bike with the planned values' })).not.toBeChecked();
});

test('the row\'s tap area is 44 px and its box is 24 px', async ({ page }) => {
  await addCardio(page);
  const tap = await page.locator('.cardiorow .chk').first().boundingBox();
  expect(tap.width).toBeGreaterThanOrEqual(44); expect(tap.height).toBeGreaterThanOrEqual(44);
  const main = await page.locator('.cardiorow-main').first().boundingBox();
  expect(main.height).toBeGreaterThanOrEqual(44);
  const drawn = await page.locator('.cardiorow .chk').first().evaluate(el => { const b = getComputedStyle(el, '::before'); const bw = parseFloat(b.borderLeftWidth) + parseFloat(b.borderRightWidth); return [parseFloat(b.width) + bw, parseFloat(b.height) + bw]; }); // the drawn box, border included
  expect(drawn).toEqual([24, 24]);
});

test('the Log sheet takes time, effort, distance and heart rate through the same save, and the row reads them back', async ({ page }) => {
  await addCardio(page);
  await page.locator('.cardiorow-main').first().click();
  await expect(dlg(page).getByLabel('Weight (lb)')).toHaveCount(0);
  await expect(dlg(page).getByLabel('Time (minutes)')).toHaveValue('30');
  await dlg(page).getByLabel('Time (minutes)').fill('45');
  await dlg(page).getByLabel('Effort (1 to 10)').fill('6');
  await dlg(page).getByLabel('Distance (km)').fill('8.2');
  await dlg(page).getByLabel('Average heart rate (bpm)').fill('142');
  await dlg(page).getByRole('button', { name: 'Save session' }).click();
  await expect(dlg(page)).toHaveCount(0);
  await expect(row(page).locator('.cardiorow-line')).toHaveText('45 min · effort 6 · 8.2 km · 142 bpm');
  await page.reload();
  await expect(row(page).locator('.cardiorow-line')).toHaveText('45 min · effort 6 · 8.2 km · 142 bpm');
  await row(page).locator('.cardiorow-main').click(); // the logged session opens to edit
  await expect(dlg(page).getByLabel('Distance (km)')).toHaveValue('8.2');
});

test('a time outside 1 to 1440 is refused', async ({ page }) => {
  await addCardio(page);
  await page.locator('.cardiorow-main').first().click();
  await dlg(page).getByLabel('Time (minutes)').fill('2000');
  await dlg(page).getByRole('button', { name: 'Save session' }).click();
  await expect(dlg(page).getByRole('alert')).toContainText('between 1 and 1440');
});

test('with no minutes in the target a tick opens the Log sheet and logs nothing by itself', async ({ page }) => {
  await addCardio(page, { target: 'easy pace' });
  await page.getByRole('checkbox', { name: 'Log Zone 2 Test Bike with the planned values' }).click(); // check() would fail: the box stays unticked, which is the point
  await expect(dlg(page).getByLabel('Time (minutes)')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Log Zone 2 Test Bike with the planned values' })).not.toBeChecked();
  await dlg(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(row(page).locator('.cardiorow-line')).toHaveText('easy pace');
});

test('Progress shows a Cardio section after a session is logged', async ({ page }) => {
  await addCardio(page);
  await page.getByRole('checkbox', { name: 'Log Zone 2 Test Bike with the planned values' }).check();
  await page.click('#tab-progress');
  await expect(page.getByRole('heading', { name: 'Cardio', exact: true })).toBeVisible();
  await expect(page.locator('.cardioprog .cp-recent li')).toHaveCount(1);
});

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test('a section with a cardio row is open whatever was stored, and has no fold', async ({ page }) => {
    await page.addInitScript(() => { localStorage.setItem('ironlog:secfold:static', 'shut'); localStorage.setItem('ironlog:secfold:dynamic', 'shut'); });
    await addCardio(page);
    await page.click('#daytab-5').catch(() => {});
    await expect(page.locator('.cardiorow')).toBeVisible();
    await expect(page.locator('.secbar-static')).toHaveCount(1); // no toggle button while cardio is present
    await page.reload();
    await page.click('#daytab-5').catch(() => {});
    await expect(page.locator('.cardiorow')).toBeVisible();
  });
});

test('editing the exercise name after choosing Pre-workout keeps the choice', async ({ page }) => {
  await page.click('#tab-program');
  await page.getByRole('button', { name: '+ Add exercise', exact: true }).click();
  await dlg(page).getByLabel('Program phase').selectOption('cardio');
  await dlg(page).locator('#slot-cardio-at-0').selectOption('pre');
  await dlg(page).getByRole('combobox', { name: /Exercise/ }).fill('Zone 2 Test Bike'); // typing a name no exercise has yet must not put the choice back to Post-workout
  await expect(dlg(page).locator('#slot-cardio-at-0')).toHaveValue('pre');
});
