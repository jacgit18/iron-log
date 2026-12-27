import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';
// Phone stretch sections are bars since brief stretch-phone-sections (default: Pre open, Post closed); these tests were written for the full sections, so both start open here. e2e/stretchPhoneSections.spec.js tests the bars.
test.beforeEach(async ({ page }) => { await page.addInitScript(() => { for (const p of ['dynamic', 'static']) if (!localStorage.getItem('ironlog:secfold:' + p)) localStorage.setItem('ironlog:secfold:' + p, 'open'); }); });

// Brief stretch-warmup-group-occasional. What a unit test cannot catch: the Occasional groups' pill from 700 px, their closed fold row on a phone, and the word itself.
// The tallies and labels are unit tests in src/lib/warmup.test.ts. The warm-up card's own wiring is e2e/warmupEdit.spec.js.
const dlg = page => page.getByRole('dialog');
const addOccasional = async (page, name) => {
  await page.click('#sday-add-dynamic-1'); // Monday's Pre-workout section on the Board (the form opens with that phase)
  await dlg(page).getByRole('combobox', { name: 'Name' }).fill(name);
  await dlg(page).getByRole('combobox', { name: 'Name' }).press('Tab'); // closes the picker's list
  await dlg(page).getByLabel('How often').selectOption('sometimes');
  await dlg(page).getByRole('button', { name: 'Save' }).click();
  await expect(dlg(page)).toHaveCount(0);
};
const openBoard = async page => { await page.goto('/'); await expect(page.locator('.stretchday').first()).toBeVisible(); };

test.describe('desktop (700 px and wider): a pill, nothing hidden', () => {
  test.use({ viewport: { width: 1280, height: 900 } });
  test('an Occasional group shows with an Occasional pill beside its name, with no fold and no divider, and the word is Occasional everywhere', async ({ page }) => {
    await openBoard(page);
    await addOccasional(page, 'Hip Opener');
    const card = page.locator('#col-2 .stretchday article.card', { hasText: 'Hip Opener' }); // Day 2 is Monday
    await expect(card.locator('.occpill')).toHaveText('Occasional');
    await expect(card).toHaveAttribute('aria-label', /, Occasional$/); // the card is announced with the word on the screen, not the stored tier
    await expect(page.locator('#col-2 .stretchday .occfold')).toHaveCount(0);
    await expect(page.locator('#col-2 .stretchday .sect')).toHaveCount(0);
    await expect(page.getByText('Once in a while')).toHaveCount(0);
    await page.click('#sday-add-dynamic-1');
    await expect(dlg(page).getByLabel('How often').locator('option')).toHaveText(['Every day', 'Occasional', 'Pick days']);
  });
});

test.describe('phone: one closed fold row', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  // The starting stretch list already has Occasional stretches, so these tests use them as they are.
  const openPhone = async page => {
    await openBoard(page);
    await expect(page.locator('.col.sel')).toHaveCount(1);
    const d = await page.evaluate(() => Number(document.querySelector('.col.sel').id.replace('col-', '')) - 1); // the weekday: Day 1 is Sunday
    return { d, fold: page.locator(`#socc-btn-static-${d}`), list: page.locator(`#socc-static-${d}`) };
  };
  test('the groups sit behind an Occasional row that shows how many stretches it holds, opens and closes, and carries no pill inside', async ({ page }) => {
    const { d, fold, list } = await openPhone(page);
    await expect(fold).toHaveAttribute('aria-expanded', 'false');
    await expect(fold).toContainText('Occasional');
    await expect(fold).toContainText(/\d+/);
    await expect(fold).not.toContainText(/\d+\/\d+/); // a count of stretches, never done/total
    await expect(list.locator('article.card')).toHaveCount(0); // closed: its groups are not drawn
    await expect(page.locator(`#col-${d + 1} .stretchday .occpill`)).toHaveCount(0);
    await fold.click();
    await expect(fold).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator(`#socc-btn-static-${(Number(d) + 1) % 7}`)).toHaveAttribute('aria-expanded', 'false'); // opening one day does not open the others
    await expect(list.locator('article.card').first()).toBeVisible();
    await expect(list.locator('.occpill')).toHaveCount(0);
    await expect(list.locator('.strrow input.chk')).toHaveCount(0);
    await fold.click();
    await expect(fold).toHaveAttribute('aria-expanded', 'false');
    await expect(fold).toContainText(/\d+/); // the fold keeps the count when it closes
  });
  test('an open fold stays open after a reload on this device, each day on its own, and a corrupt stored value means closed', async ({ page }) => {
    const { d, fold } = await openPhone(page);
    const other = (Number(d) + 1) % 7;
    await fold.click();
    await expect(fold).toHaveAttribute('aria-expanded', 'true');
    await page.reload();
    await expect(page.locator(`#socc-btn-static-${d}`)).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator(`#socc-btn-static-${other}`)).toHaveAttribute('aria-expanded', 'false');
    await page.evaluate(day => localStorage.setItem(`ironlog:occfold:static:${day}`, '{garbage'), d);
    await page.reload();
    await expect(page.locator(`#socc-btn-static-${d}`)).toHaveAttribute('aria-expanded', 'false');
  });
  test('the fold row is a 44px target and the open board has no accessibility violations', async ({ page }) => {
    const { fold } = await openPhone(page);
    const box = await fold.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
    await fold.click();
    const r = await new AxeBuilder({ page }).analyze();
    expect(r.violations).toEqual([]);
  });
});
