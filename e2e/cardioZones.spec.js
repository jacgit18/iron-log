import { test, expect } from './fixtures.js';

// Brief cardio-zones (ADR 198): a "Zone 2" target shows its band on the Board cardio row, the Log sheet and the Progress section, once a max heart rate is typed in Settings.
// The maths and the texts are unit tests (hrZones.test.ts, cardioZones.test.ts). What they cannot catch is here: the Settings field saving as you type and surviving a reload,
// the row line, the Log sheet hint and chip, the Progress line, and that an entry with no zone target looks exactly as before.
const dlg = page => page.getByRole('dialog');
const addCardio = async (page, { name = 'Zone Test Bike', target = '30 min, Zone 2' } = {}) => {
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
const setMax = async (page, v) => { await page.click('#tab-settings'); await page.locator('#mh-max').fill(v); await page.click('#tab-board'); };
const line = page => page.locator('.cardiorow').first().locator('.cardiorow-line');

test('the Max heart rate field saves as you type, survives a reload, refuses a bad value and clears', async ({ page }) => {
  await page.click('#tab-settings');
  const f = page.locator('#mh-max');
  await expect(page.locator('#mh-msg')).toContainText('Not set');
  await f.fill('19.5'); await expect(page.locator('#mh-msg')).toContainText('whole number');
  await f.fill('99'); await expect(page.locator('#mh-msg')).toContainText('between 100 and 230');
  await f.fill('190'); await expect(page.locator('#mh-msg')).toHaveText('Using 190.');
  await page.reload(); await page.click('#tab-settings');
  await expect(page.locator('#mh-max')).toHaveValue('190');
  await page.click('#mh-clear');
  await expect(page.locator('#mh-max')).toHaveValue('');
  await expect(page.locator('#mh-msg')).toContainText('Not set');
});

test('a Zone 2 target shows the band with a max heart rate and just the zone without', async ({ page }) => {
  await addCardio(page);
  await expect(line(page)).toHaveText('30 min · Zone 2');
  await setMax(page, '190');
  await expect(line(page)).toHaveText('30 min · Zone 2 · 114 to 132 bpm');
});

test('the Log sheet shows the band and the chip, and the row and history read In zone, Above and Below', async ({ page }) => {
  await addCardio(page); await setMax(page, '190');
  await page.locator('.cardiorow-main').first().click();
  await expect(dlg(page).locator('#cardio-zone')).toHaveText('Zone 2: 114 to 132 bpm');
  await dlg(page).getByLabel('Average heart rate (bpm)').fill('145');
  await expect(dlg(page).locator('#cardio-zone')).toContainText('Above');
  await dlg(page).getByLabel('Average heart rate (bpm)').fill('100');
  await expect(dlg(page).locator('#cardio-zone')).toContainText('Below');
  await dlg(page).getByLabel('Average heart rate (bpm)').fill('125');
  await expect(dlg(page).locator('#cardio-zone')).toContainText('In zone');
  await dlg(page).getByRole('button', { name: 'Save session' }).click();
  await expect(line(page)).toHaveText('30 min · 125 bpm · In zone');
  await page.reload();
  await expect(line(page)).toHaveText('30 min · 125 bpm · In zone');
  await page.locator('.cardiorow-main').first().click(); // the logged session opens to edit
  await expect(dlg(page).locator('.loggedsum')).toContainText('125 bpm · In zone');
});

test('with no max the Log sheet says to set one and shows no chip', async ({ page }) => {
  await addCardio(page);
  await page.locator('.cardiorow-main').first().click();
  await dlg(page).getByLabel('Average heart rate (bpm)').fill('125');
  await expect(dlg(page).locator('#cardio-zone')).toContainText('Set your max heart rate');
  await expect(dlg(page).locator('#cardio-zone .zchip')).toHaveCount(0);
});

test('Progress shows how many sessions stayed in the zone', async ({ page }) => {
  await addCardio(page); await setMax(page, '190');
  await page.locator('.cardiorow-main').first().click();
  await dlg(page).getByLabel('Average heart rate (bpm)').fill('125');
  await dlg(page).getByRole('button', { name: 'Save session' }).click();
  await page.click('#tab-progress');
  await expect(page.locator('.cardioprog .cp-zone')).toContainText('In Zone 2 for 1 of 1 session');
});

test('a target with no zone, or a range, looks exactly as before', async ({ page }) => {
  await addCardio(page, { target: '30 min, effort 6' }); await setMax(page, '190');
  await expect(line(page)).toHaveText('30 min · effort 6');
  await page.locator('.cardiorow-main').first().click();
  await expect(dlg(page).locator('#cardio-zone')).toHaveCount(0);
});

test('a range names no zone', async ({ page }) => {
  await addCardio(page, { target: '30 min, Zone 2 to 3' }); await setMax(page, '190');
  await expect(line(page)).toHaveText('30 min'); // the plan reads the minutes only; the range is not a zone
});
