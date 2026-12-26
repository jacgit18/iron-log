import { test, expect } from './fixtures.js';

// Brief stretches-in-program-tab. What a unit test cannot catch: the section mounting under the Program day panel (and the Day tabs, stepper staying put),
// each row control reaching the one shared stretch list, and the change showing on the Stretches board and surviving a reload. The rules are unit tests in src/lib/programStretches.test.ts.
const dlg = page => page.getByRole('dialog');
const sec = (page, phase) => page.locator(`.pstr [aria-labelledby="pstr-h-${phase}"]`);
const openProgram = async page => { await page.click('#tab-program'); await expect(page.locator('#pstr-title')).toBeVisible(); };
const addTo = async (page, phase, name, how = 'every') => {
  await page.click(`#pstr-add-${phase}`);
  await dlg(page).getByRole('combobox', { name: 'Name' }).fill(name);
  await dlg(page).getByRole('combobox', { name: 'Name' }).press('Tab');
  await dlg(page).getByLabel('How often').selectOption(how);
  await dlg(page).getByRole('button', { name: 'Save' }).click();
  await expect(dlg(page)).toHaveCount(0);
};
const onBoard = async (page, phase, day) => { await page.click('#tab-board'); return page.locator(`#col-${day + 1} #sphase-${phase}-${day}`); }; // the Board's day column holds the section (Day 1 is Sunday)

test.describe('desktop', () => {
  test.use({ viewport: { width: 1280, height: 1000 } });

  test('Day 1 is Sunday: the section names the weekday, the shared note, Pre and Post; the Day tabs stay', async ({ page }) => {
    await openProgram(page);
    await expect(page.locator('#pstr-title')).toHaveText('Stretches · Sunday');
    await expect(page.locator('.pstr')).toContainText('Shared by every program: a change here changes them all.');
    await expect(sec(page, 'dynamic').getByText('Nothing pre-workout on Sunday')).toBeVisible();
    await expect(sec(page, 'static').getByText('Scarecrow')).toBeVisible();
    await expect(page.getByRole('group', { name: 'Jump to day' })).toBeVisible();
    await page.getByRole('group', { name: 'Jump to day' }).getByRole('button', { name: /Day 2/ }).click();
    await expect(page.locator('#pstr-title')).toHaveText('Stretches · Monday');
  });

  test('add in Pre-workout, edit, move to Post and back, reorder, remove with Undo; board and reload agree', async ({ page }) => {
    await openProgram(page);
    await addTo(page, 'dynamic', 'Hip Opener');
    await expect(sec(page, 'dynamic').getByText('Hip Opener')).toBeVisible();
    await expect(page.locator('#sphase-dynamic-0')).toHaveCount(0); // not on the Board's screen yet
    // the board shows it in Pre-workout
    await expect(await onBoard(page, 'dynamic', 0)).toContainText('Hip Opener');
    await page.click('#tab-program');
    // edit opens the existing form
    await page.click('#pstr-edit-hip-opener');
    await expect(dlg(page).getByRole('heading')).toHaveText('Edit stretch');
    await dlg(page).getByRole('button', { name: 'Cancel' }).click();
    // move to post-workout, then back
    await page.click('#pstr-phase-hip-opener');
    await expect(sec(page, 'static').getByText('Hip Opener')).toBeVisible();
    await expect(sec(page, 'dynamic').getByText('Hip Opener')).toHaveCount(0);
    await expect(page.locator('#pstr-phase-hip-opener')).toBeFocused();
    await expect(await onBoard(page, 'static', 0)).toContainText('Hip Opener');
    await page.click('#tab-program');
    // up and down within its group: Hip Opener is the last of the group it is in
    const names = () => sec(page, 'static').locator('.pstr-group', { has: page.locator('#pstr-edit-hip-opener') }).locator('.pstr-name').allTextContents();
    const before = await names();
    await expect(page.locator('#pstr-down-hip-opener')).toBeDisabled();
    expect(before.length).toBeGreaterThan(1); // it joins the default group with the other stretches in it
    await page.click('#pstr-up-hip-opener'); expect((await names())[before.length - 2]).toBe('Hip Opener');
    // remove through the form's armed Delete, then Undo
    await page.click('#pstr-edit-hip-opener');
    await dlg(page).getByRole('button', { name: 'Delete' }).click();
    await dlg(page).getByRole('button', { name: 'Tap again to delete' }).click();
    await expect(page.locator('.pstr .pstr-row').filter({ hasText: 'Hip Opener' })).toHaveCount(0);
    await expect(page.locator('.pstr .removednote')).toContainText('Hip Opener');
    await page.locator('.pstr .removednote').getByRole('button', { name: 'Undo' }).click();
    await expect(page.locator('.pstr .pstr-row').filter({ hasText: 'Hip Opener' })).toHaveCount(1);
    // reload keeps it
    await page.reload(); await page.click('#tab-program');
    await expect(page.locator('.pstr .pstr-row').filter({ hasText: 'Hip Opener' })).toHaveCount(1);
  });

  test('a Pick days stretch shows only on its weekday; Occasional shows on every day', async ({ page }) => {
    await openProgram(page);
    await page.click('#pstr-add-static');
    await dlg(page).getByRole('combobox', { name: 'Name' }).fill('Monday Only');
    await dlg(page).getByRole('combobox', { name: 'Name' }).press('Tab');
    await dlg(page).getByLabel('How often').selectOption('days');
    await dlg(page).getByRole('button', { name: 'Mon', exact: true }).click();
    await dlg(page).getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('.pstr').getByText('Monday Only')).toHaveCount(0); // Day 1 is Sunday
    await page.getByRole('group', { name: 'Jump to day' }).getByRole('button', { name: /Day 2/ }).click();
    await expect(page.locator('.pstr').getByText('Monday Only')).toBeVisible();
    await expect(page.locator('.pstr .pstr-pill').first()).toHaveText('Occasional');
  });
});

test.describe('phone', () => {
  test.use({ viewport: { width: 375, height: 800 }, hasTouch: true, isMobile: true });

  test('the stepper changes the weekday; Occasional is a closed fold that opens', async ({ page }) => {
    await openProgram(page);
    await expect(page.locator('#pstr-title')).toHaveText('Stretches · Sunday');
    await page.getByRole('button', { name: 'Next day' }).click();
    await expect(page.locator('#pstr-title')).toHaveText('Stretches · Monday');
    const fold = page.locator('#pstr-fold-static');
    await expect(fold).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#pstr-occ-static')).toBeHidden();
    await fold.click();
    await expect(page.locator('#pstr-occ-static').getByText('Scorpion Stretch')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});
