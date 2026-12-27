import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';
// Phone stretch sections are bars since brief stretch-phone-sections (default: Pre open, Post closed); these tests were written for the full sections, so both start open here. e2e/stretchPhoneSections.spec.js tests the bars.
test.beforeEach(async ({ page }) => { await page.addInitScript(() => { for (const p of ['dynamic', 'static']) if (!localStorage.getItem('ironlog:secfold:' + p)) localStorage.setItem('ironlog:secfold:' + p, 'open'); }); });

// Brief stretch-row-edit: the name of a stretch on a Board day is a button that opens its Edit stretch form. What a unit test cannot catch is here (wiring, focus, layout, the delete reaching every day);
// the opener is one line, so there is no lib file to test.
const seed = (page, items) => page.addInitScript(i => localStorage.setItem('ironlog:stretches/main', JSON.stringify({ items: i, experiments: [] })), items);
const ITEMS = [
  { id: 'crab', n: 'Crab Position', group: 'Hips', tier: 'primary' },
  { id: 'cat', n: 'Cat Cow', group: 'Back', tier: 'primary', catalogId: 'c:stretch:cat-cow' },
  { id: 'rare', n: 'Rare One', group: 'Hips', tier: 'secondary' },
];
const dlg = page => page.getByRole('dialog');
const open = async (page, w, h, day = 1) => {
  await seed(page, ITEMS);
  await page.setViewportSize({ width: w, height: h });
  await page.reload();
  if (w < 700) await page.locator(`#daytab-${day}`).click();
  await expect(page.locator(`#col-${day}`)).toBeVisible();
};
const rowOn = (page, day, name) => page.locator(`#col-${day} .strrow`).filter({ hasText: name });

// A one-day "Added for this day" stretch is not editable here: its name stays plain text (it keeps Remove).
test('a one-day "Added for this day" row has no Edit button', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ironlog:stretchweeks/2026-09-20', JSON.stringify({ done: {}, skipped: {}, extra: [{ id: 'x1', n: 'Frog Stretch', day: 2 }] })));
  await open(page, 1280, 900);
  const row = rowOn(page, 3, 'Frog Stretch');
  await expect(row).toHaveCount(1);
  await expect(row.getByRole('button', { name: /^Edit / })).toHaveCount(0);
});

for (const [name, w, h] of [['phone', 375, 812], ['desktop', 1280, 900]]) {
  test.describe(name, () => {
    test(`${name}: tapping a name opens Edit stretch filled in; Cancel changes nothing, Save updates every day it shows on`, async ({ page }) => {
      await open(page, w, h);
      const btn = rowOn(page, 1, 'Crab Position').getByRole('button', { name: 'Edit Crab Position' });
      await btn.click();
      await expect(dlg(page).getByRole('heading')).toHaveText('Edit stretch');
      await expect(dlg(page).getByRole('textbox', { name: 'Name' })).toHaveValue('Crab Position');
      await dlg(page).getByRole('textbox', { name: 'Name' }).fill('Crab Changed');
      await dlg(page).getByRole('button', { name: 'Cancel' }).click();
      await expect(dlg(page)).toHaveCount(0);
      await expect(btn).toBeFocused(); // Sheet returns focus to the opener
      await expect(rowOn(page, 1, 'Crab Position')).toHaveCount(1);
      await btn.click();
      await dlg(page).getByRole('textbox', { name: 'Name' }).fill('Crab Changed');
      await dlg(page).getByLabel('Group').fill('Core');
      await dlg(page).getByRole('button', { name: 'Save' }).click();
      await expect(dlg(page)).toHaveCount(0);
      await expect(rowOn(page, 1, 'Crab Changed')).toHaveCount(1);
      await expect(rowOn(page, 1, 'Crab Position')).toHaveCount(0);
      if (w >= 700) await expect(rowOn(page, 3, 'Crab Changed')).toHaveCount(1); // every day it shows on
    });

    test(`${name}: a catalog stretch opens with its name fixed; Occasional groups edit too`, async ({ page }) => {
      await open(page, w, h);
      await rowOn(page, 1, 'Cat Cow').getByRole('button', { name: 'Edit Cat Cow' }).click();
      await expect(dlg(page).getByRole('heading')).toHaveText('Cat Cow');
      await expect(dlg(page).getByRole('textbox', { name: 'Name' })).toHaveCount(0);
      await expect(dlg(page).getByText('its name stays')).toBeVisible();
      await dlg(page).getByRole('button', { name: 'Cancel' }).click();
      const fold = page.locator(`${w < 700 ? '.col.sel' : '#col-1'} .occfold`).first();
      if (await fold.count()) { if (await fold.getAttribute('aria-expanded') === 'false') await fold.click(); }
      const rare = rowOn(page, 1, 'Rare One').getByRole('button', { name: 'Edit Rare One' });
      await rare.first().click();
      await expect(dlg(page).getByRole('heading')).toHaveText('Edit stretch');
    });

    test(`${name}: Delete takes two taps and removes the stretch from every day and from Program > Stretches`, async ({ page }) => {
      await open(page, w, h);
      await rowOn(page, 1, 'Crab Position').getByRole('button', { name: 'Edit Crab Position' }).click();
      await dlg(page).getByRole('button', { name: 'Delete' }).click();
      await expect(dlg(page)).toBeVisible(); // the first tap only arms it
      await dlg(page).getByRole('button', { name: 'Tap again to delete' }).click();
      await expect(dlg(page)).toHaveCount(0);
      await expect(rowOn(page, 1, 'Crab Position')).toHaveCount(0);
      if (w >= 700) await expect(rowOn(page, 2, 'Crab Position')).toHaveCount(0);
      await page.click('#tab-program');
      await expect(page.locator('#pstr-title')).toBeVisible();
      await expect(page.locator('.pstr .pstr-row').filter({ hasText: 'Crab Position' })).toHaveCount(0);
    });

    test(`${name}: the name button stays inside its row (no taller than the 44px row, so it never covers a group header)`, async ({ page }) => {
      await open(page, w, h);
      for (const r of await page.locator(`${w < 700 ? '.col.sel' : '#col-1'} .strrow`).all()) {
        const row = await r.boundingBox(), b = await r.getByRole('button', { name: /^Edit / }).boundingBox();
        expect(b.height).toBeGreaterThanOrEqual(43.5);
        expect(b.y).toBeGreaterThanOrEqual(row.y - 0.5);
        expect(b.y + b.height).toBeLessThanOrEqual(row.y + row.height + 0.5);
      }
    });

    test(`${name}: after a move to another group focus goes to the old group's header, or the section when the group is gone; after Delete it is on Undo, never the page`, async ({ page }) => {
      await seed(page, [...ITEMS, { id: 'frog', n: 'Frog Hop', group: 'Hips', tier: 'primary' }, { id: 'solo', n: 'Solo Reach', group: 'Neck', tier: 'primary' }]);
      await page.setViewportSize({ width: w, height: h });
      await page.reload();
      if (w < 700) await page.locator('#daytab-1').click();
      const col = page.locator(w < 700 ? '.col.sel' : '#col-1');
      const edit = nm => col.locator('.strrow').filter({ hasText: nm }).getByRole('button', { name: `Edit ${nm}` }).click();
      const moveTo = async (nm, group) => {
        await edit(nm);
        await dlg(page).getByLabel('Group').fill(group);
        await dlg(page).getByRole('button', { name: 'Save' }).click();
        await expect(dlg(page)).toHaveCount(0);
      };
      await moveTo('Frog Hop', 'Core'); // Hips still holds Crab Position: its header takes focus
      await expect(col.locator('button.grphead[id*="-Hips"]').first()).toBeFocused();
      await moveTo('Solo Reach', 'Core'); // the Neck group is gone with it: the section takes focus
      await expect(col.locator('#sphase-static-0')).toBeFocused();
      // Delete leaves focus on the removed notice's Undo button, never the page
      await edit('Crab Position');
      await dlg(page).getByRole('button', { name: 'Delete' }).click();
      await dlg(page).getByRole('button', { name: 'Tap again to delete' }).click();
      await expect(dlg(page)).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Undo' })).toBeFocused();
    });

    test(`${name}: the button's name holds its text, the row stays 44px, and axe passes light and dark`, async ({ page }) => {
      await open(page, w, h);
      const row = rowOn(page, 1, 'Crab Position');
      await expect(row.getByRole('button', { name: 'Edit Crab Position' })).toBeVisible();
      expect((await row.boundingBox()).height).toBeGreaterThanOrEqual(44);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      await page.emulateMedia({ colorScheme: 'dark' });
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    });
  });
}
