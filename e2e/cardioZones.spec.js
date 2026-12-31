import AxeBuilder from '@axe-core/playwright';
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

// Review nit 4 of PR 1225: the Settings box follows a max heart rate changed from outside (another tab or a synced device) while nobody is typing in it.
test('the Max heart rate box follows a changed saved max (and clears when it is removed)', async ({ page }) => {
  await page.click('#tab-settings');
  await page.locator('#mh-max').fill('190');
  const remote = v => page.evaluate(val => {
    const cfg = JSON.parse(localStorage.getItem('ironlog:config/main') || '{}');
    if (val == null) delete cfg.hrZones; else cfg.hrZones = { ...(cfg.hrZones || {}), maxHr: val };
    const raw = JSON.stringify(cfg); localStorage.setItem('ironlog:config/main', raw);
    window.dispatchEvent(new StorageEvent('storage', { key: 'ironlog:config/main', newValue: raw }));
  }, v);
  await remote(177);
  await expect(page.locator('#mh-max')).toHaveValue('177');
  await expect(page.locator('#mh-msg')).toHaveText('Using 177.');
  await remote(null);
  await expect(page.locator('#mh-max')).toHaveValue('');
  await expect(page.locator('#mh-msg')).toContainText('Not set');
});

// The equality guard in MaxHrRow: a remote value equal to what the box already says leaves the typed text alone (a padded " 190" would become "190" if the box were reset).
test('the Max heart rate box keeps its text when a remote change says the same number', async ({ page }) => {
  await page.click('#tab-settings');
  await page.locator('#mh-max').evaluate(el => el.removeAttribute('maxlength')); // so the padded text fits the box
  await page.locator('#mh-max').fill(' 190');
  await page.evaluate(() => {
    const cfg = JSON.parse(localStorage.getItem('ironlog:config/main') || '{}'); cfg.hrZones = { maxHr: 190 };
    const raw = JSON.stringify(cfg); localStorage.setItem('ironlog:config/main', raw);
    window.dispatchEvent(new StorageEvent('storage', { key: 'ironlog:config/main', newValue: raw }));
  });
  await expect(page.locator('#mh-msg')).toHaveText('Using 190.');
  await expect(page.locator('#mh-max')).toHaveValue(' 190');
});

// Review nit 6 of PR 1225: the In zone / Above / Below chip text in the Log sheet keeps 4.5:1 on the sheet, light and dark (measured with the tokens: lowest 6.65:1).
for (const scheme of ['light', 'dark']) {
  test(`the Log sheet chip text passes the colour contrast check for every verdict (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await addCardio(page); await setMax(page, '190');
    await page.locator('.cardiorow-main').first().click();
    for (const hr of ['100', '125', '145']) {
      await dlg(page).getByLabel('Average heart rate (bpm)').fill(hr);
      await expect(dlg(page).locator('.zchip')).toBeVisible();
      const r = await new AxeBuilder({ page }).include('[role="dialog"]').withRules(['color-contrast']).analyze();
      expect(r.violations, `color-contrast at ${hr} bpm`).toEqual([]);
      expect(JSON.stringify(r.incomplete), `axe could not resolve the chip at ${hr} bpm`).not.toContain('zchip'); // an unresolved pair is not a pass
    }
    // the history line: the same session reopened reads its chip in the line's own colour
    await dlg(page).getByLabel('Average heart rate (bpm)').fill('125');
    await dlg(page).getByRole('button', { name: 'Save session' }).click();
    await page.locator('.cardiorow-main').first().click();
    await expect(dlg(page).locator('.loggedsum')).toContainText('In zone');
    const h = await new AxeBuilder({ page }).include('.loggedsum').withRules(['color-contrast']).analyze();
    expect(h.violations, 'color-contrast of the history line').toEqual([]);
    expect(h.incomplete, 'axe could not resolve the history line').toEqual([]);
  });
}
