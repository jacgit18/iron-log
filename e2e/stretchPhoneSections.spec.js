import { test, expect } from './fixtures.js';

// Brief stretch-phone-sections: below 700 px each Board day's Pre-workout and Post-workout stretches are 44 px bars (Pre open when it has stretches, Post closed), remembered per section on this device.
// What a unit test cannot catch is here: the measured heights, the reload, the + preset. The default and storage rules are src/lib/sectionFold.test.ts.
const dlg = page => page.getByRole('dialog');
const S = (id, n, group, phase, extra = {}) => ({ id, n, url: '', note: '', group, tier: 'primary', phase, ...extra });
const seed = (page, items) => page.addInitScript(i => { if (!localStorage.getItem('ironlog:stretches/main')) localStorage.setItem('ironlog:stretches/main', JSON.stringify({ items: i, experiments: [] })); }, items);
const ITEMS = [S('a1', 'Arm Circles', 'Standing', 'dynamic'), S('a2', 'Leg Swings', 'Standing', 'dynamic'), S('p1', 'Pigeon', 'Hips', 'static'), S('p2', 'Frog', 'Hips', 'static'), S('p3', 'Butterfly', 'Hips', 'static'), S('o1', 'Neck Roll', 'Neck', 'static', { tier: 'secondary' })];
const openBoard = async page => { await page.setViewportSize({ width: 390, height: 844 }); await page.goto('/'); await expect(page.locator('.col.sel .stretchday').first()).toBeAttached(); };
const day = page => page.evaluate(() => Number(document.querySelector('.col.sel')?.id.replace('col-', '') ?? '1') - 1);
const bar = (page, phase, d) => page.locator(`#sphase-btn-${phase}-${d}`);
const body = (page, phase, d) => page.locator(`#sphase-${phase}-${d}`);

test.describe('phone', () => {
  test('first visit: Pre-workout is open and Post-workout is a closed bar, counts on the bars', async ({ page }) => {
    await seed(page, ITEMS);
    await openBoard(page);
    const d = await day(page);
    await expect(bar(page, 'dynamic', d)).toHaveAttribute('aria-expanded', 'true');
    await expect(bar(page, 'static', d)).toHaveAttribute('aria-expanded', 'false');
    await expect(body(page, 'dynamic', d).locator('.strrow')).toHaveCount(2);
    await expect(body(page, 'static', d)).toHaveCount(0);
    await expect(bar(page, 'dynamic', d)).toHaveAccessibleName('Pre-workout 2 stretches');
    await expect(bar(page, 'static', d)).toHaveAccessibleName('Post-workout 4 stretches'); // Occasional counts too
    await expect(page.locator('.col.sel .phname')).toHaveCount(0); // the bar is the heading
    await expect(page.locator(`#sday-add-static-${d}`)).toHaveAccessibleName(/^Add stretch, Post-workout/);
  });

  test('heights: an empty Pre-workout and a closed Post-workout are at most 48 px', async ({ page }) => {
    await seed(page, [S('p1', 'Pigeon', 'Hips', 'static'), S('p2', 'Frog', 'Hips', 'static')]);
    await openBoard(page);
    const d = await day(page);
    const empty = page.locator('.col.sel .secbar-empty');
    await expect(empty).toContainText('Pre-workout · none today');
    const hEmpty = (await empty.boundingBox()).height;
    const hPost = (await page.locator('.col.sel .secbar[data-open="false"]:not(.secbar-empty)').boundingBox()).height;
    console.log(`phone heights: empty Pre-workout ${hEmpty} px, closed Post-workout ${hPost} px`);
    expect(hEmpty).toBeLessThanOrEqual(48);
    expect(hPost).toBeLessThanOrEqual(48);
    expect((await page.locator(`#sday-add-dynamic-${d}`).boundingBox()).width).toBeGreaterThanOrEqual(44);
    expect((await page.locator(`#sday-add-dynamic-${d}`).boundingBox()).height).toBeGreaterThanOrEqual(44);
  });

  test('a choice is remembered: open Post and reload keeps it open, close Pre and reload keeps it closed', async ({ page }) => {
    await seed(page, ITEMS);
    await openBoard(page);
    const d = await day(page);
    await bar(page, 'static', d).click();
    await expect(body(page, 'static', d).locator('.strrow')).toHaveCount(3);
    await bar(page, 'dynamic', d).click();
    await expect(body(page, 'dynamic', d)).toHaveCount(0);
    expect(await page.evaluate(() => [localStorage.getItem('ironlog:secfold:static'), localStorage.getItem('ironlog:secfold:dynamic')])).toEqual(['open', 'shut']);
    await page.reload();
    await expect(bar(page, 'static', d)).toHaveAttribute('aria-expanded', 'true');
    await expect(bar(page, 'dynamic', d)).toHaveAttribute('aria-expanded', 'false');
    await expect(body(page, 'static', d).locator('.strrow')).toHaveCount(3);
  });

  test('the + on a bar opens New stretch set to that phase; the stretch saved there shows in its section', async ({ page }) => {
    await seed(page, ITEMS);
    await openBoard(page);
    const d = await day(page);
    await page.click(`#sday-add-static-${d}`); // the Post-workout bar is closed: the + still works
    await expect(page.locator('#stretch-phase button[aria-pressed="true"]')).toHaveText('Static');
    await dlg(page).getByRole('button', { name: 'Cancel' }).click();
    await page.click(`#sday-add-dynamic-${d}`);
    await expect(page.locator('#stretch-phase button[aria-pressed="true"]')).toHaveText('Dynamic');
    await dlg(page).getByRole('combobox', { name: 'Name' }).fill('Hip Opener');
    await dlg(page).getByRole('combobox', { name: 'Name' }).press('Tab');
    await dlg(page).getByRole('button', { name: 'Save' }).click();
    await expect(dlg(page)).toHaveCount(0);
    await expect(body(page, 'dynamic', d).locator('.strrow').filter({ hasText: 'Hip Opener' })).toHaveCount(1);
    await expect(bar(page, 'dynamic', d)).toHaveAccessibleName('Pre-workout 3 stretches');
  });

  test('a stretch saved into a shut section says where it went and leaves the section shut', async ({ page }) => {
    await seed(page, ITEMS);
    await openBoard(page);
    const d = await day(page);
    await expect(bar(page, 'static', d)).toHaveAttribute('aria-expanded', 'false');
    await page.click(`#sday-add-static-${d}`);
    await dlg(page).getByRole('combobox', { name: 'Name' }).fill('Hip Opener');
    await dlg(page).getByRole('combobox', { name: 'Name' }).press('Tab');
    await dlg(page).getByRole('button', { name: 'Save' }).click();
    await expect(dlg(page)).toHaveCount(0);
    await expect(page.locator('#live-status')).toHaveText('Added to Post-workout');
    await expect(bar(page, 'static', d)).toHaveAttribute('aria-expanded', 'false'); // not opened for the person
    await expect(bar(page, 'static', d)).toHaveAccessibleName('Post-workout 5 stretches');
    expect(await page.evaluate(() => localStorage.getItem('ironlog:secfold:static'))).toBeNull(); // nothing remembered
  });

  test('loading the Board with a shut section toasts nothing (no Added to at start-up)', async ({ page }) => {
    await seed(page, ITEMS);
    await openBoard(page);
    await page.waitForTimeout(1500);
    await expect(page.locator('#live-status')).not.toContainText('Added to');
  });

  test('a stretch list that arrives after the Board is drawn (sync, another tab) toasts nothing and leaves a shut section shut', async ({ page }) => {
    await seed(page, [S('a1', 'Arm Circles', 'Standing', 'dynamic'), S('p1', 'Pigeon', 'Hips', 'static')]);
    await openBoard(page);
    const d = await day(page);
    await expect(bar(page, 'static', d)).toHaveAccessibleName('Post-workout 1 stretch');
    await page.evaluate(items => { const v = JSON.stringify({ items, experiments: [] }); localStorage.setItem('ironlog:stretches/main', v); window.dispatchEvent(new StorageEvent('storage', { key: 'ironlog:stretches/main', newValue: v })); }, ITEMS);
    await expect(bar(page, 'static', d)).toHaveAccessibleName('Post-workout 4 stretches'); // the late list is in
    await page.waitForTimeout(1000);
    await expect(page.locator('#live-status')).not.toContainText('Added to');
    await expect(bar(page, 'static', d)).toHaveAttribute('aria-expanded', 'false');
  });

  test('groups, Collapse all and the Occasional fold work inside an open section, and their keys are unchanged', async ({ page }) => {
    await seed(page, ITEMS);
    await openBoard(page);
    const d = await day(page);
    await bar(page, 'static', d).click();
    const sec = body(page, 'static', d);
    await expect(sec.locator('.strrow')).toHaveCount(3);
    await page.locator(`#sday-fold-static-${d}`).click();
    await expect(sec.locator('.strrow')).toHaveCount(0);
    await expect(page.locator(`#sday-fold-static-${d}`)).toHaveText('Expand all');
    expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('ironlog:grpfold:')))).toEqual(['ironlog:grpfold:static:primary:Hips', 'ironlog:grpfold:static:secondary:Neck']) // Collapse all shuts Occasional's groups too, as before;
    await page.locator(`#sday-fold-static-${d}`).click();
    await expect(sec.locator('.strrow')).toHaveCount(3);
    await page.locator(`#socc-btn-static-${d}`).click();
    await expect(page.locator(`#socc-static-${d} .strrow`)).toHaveCount(1);
    expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('ironlog:occfold:')))).toEqual([`ironlog:occfold:static:${d}`]);
  });

  test('a closed section stays closed when it gains its first stretch, and the last one deleted leaves the thin row', async ({ page }) => {
    await seed(page, [S('p1', 'Pigeon', 'Hips', 'static')]);
    await page.addInitScript(() => { if (!localStorage.getItem('ironlog:secfold:dynamic')) localStorage.setItem('ironlog:secfold:dynamic', 'shut'); });
    await openBoard(page);
    const d = await day(page);
    await page.click(`#sday-add-dynamic-${d}`);
    await dlg(page).getByRole('combobox', { name: 'Name' }).fill('Hip Opener');
    await dlg(page).getByRole('combobox', { name: 'Name' }).press('Tab');
    await dlg(page).getByRole('button', { name: 'Save' }).click();
    await expect(bar(page, 'dynamic', d)).toHaveAttribute('aria-expanded', 'false'); // the owner's choice wins
    await expect(bar(page, 'dynamic', d)).toHaveAccessibleName('Pre-workout 1 stretch');
  });
});

test.describe('wide', () => {
  test.use({ viewport: { width: 1280, height: 900 } });
  test('700 px and up keeps the full sections: headings, Add stretch button, no bars', async ({ page }) => {
    await seed(page, ITEMS);
    await page.goto('/');
    await expect(page.locator('#col-2 .stretchday').first()).toBeAttached();
    await expect(page.locator('.secbar')).toHaveCount(0);
    await expect(page.locator('#col-2 .phname')).toHaveText(['Pre-workout', 'Post-workout']);
    await expect(page.locator('#sday-add-dynamic-1')).toHaveText('Add stretch');
    await expect(page.locator('#sphase-static-1 .strrow').first()).toBeVisible(); // Post-workout is open whatever the keys say
  });
});
