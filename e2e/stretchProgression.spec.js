import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';
// Phone stretch sections are bars since brief stretch-phone-sections (default: Pre open, Post closed); these tests were written for the full sections, so both start open here. e2e/stretchPhoneSections.spec.js tests the bars.
test.beforeEach(async ({ page }) => { await page.addInitScript(() => { for (const p of ['dynamic', 'static']) if (!localStorage.getItem('ironlog:secfold:' + p)) localStorage.setItem('ironlog:secfold:' + p, 'open'); }); });

// A stretch with progression steps shows "Step n of N · name", a segmented track, round Back and Next, and an All steps list (brief stretches-board-consistency, part 2).
// The editor is where the steps are typed; the day's tick box is unaffected.
const FIVE = ['Box Elevated Lowering pistol squat', 'Box Elevated Raising pistol squat', 'Hand-on-wall pistol squat', 'TRX Assisted Pistol Squat', 'Barbell Pistol Squat'];
const seed = (page, steps = FIVE, step) => page.addInitScript(([steps, step]) => {
  if (localStorage.getItem('ironlog:stretches/main')) return; // keep what the app saved across a reload
  const items = [{ id: 'pistol', n: 'Pistol Squat Program', group: 'Squatting', tier: 'primary', steps, ...(step ? { step } : {}) }, { id: 'plain', n: 'Plain Stretch', group: 'Squatting', tier: 'primary' }];
  localStorage.setItem('ironlog:stretches/main', JSON.stringify({ items, experiments: [] }));
}, [steps, step]);
const open = async (page, width = 390) => {
  await page.setViewportSize({ width, height: width < 700 ? 844 : 1000 });
  await page.reload();
  await expect(page.locator('.col.sel .stretchday .strrow').first()).toBeVisible();
};
const marker = page => page.locator('.col.sel .stepmark');

for (const [name, width] of [['phone', 390], ['desktop', 1440]]) {
  test(`${name}: the marker shows the step, moves back and forward, stops at the ends, and survives a reload`, async ({ page }) => {
    await seed(page);
    await open(page, width);
    await expect(marker(page)).toHaveCount(1); // only the stretch with steps has one
    await expect(marker(page).locator('.stepcap')).toHaveText('Step 1 of 5 · Box Elevated Lowering pistol squat');
    const back = marker(page).getByRole('button', { name: /^Back one step/ });
    const next = marker(page).getByRole('button', { name: /^Next step/ });
    await expect(back).toHaveAttribute('aria-disabled', 'true');
    await next.click();
    await next.click();
    await expect(marker(page).locator('.stepcap')).toHaveText('Step 3 of 5 · Hand-on-wall pistol squat');
    await page.reload();
    await expect(marker(page).locator('.stepcap')).toHaveText('Step 3 of 5 · Hand-on-wall pistol squat');
    await next.click(); await next.click();
    await expect(marker(page).locator('.stepcap')).toHaveText('Step 5 of 5 · Barbell Pistol Squat');
    await expect(next).toHaveAttribute('aria-disabled', 'true');
    await next.focus(); await page.keyboard.press('Enter'); // at the last step: nothing moves and focus stays on the button
    await expect(next).toBeFocused();
    await expect(marker(page).locator('.stepcap')).toHaveText('Step 5 of 5 · Barbell Pistol Squat');
    await back.click();
    await expect(marker(page).locator('.stepcap')).toHaveText('Step 4 of 5 · TRX Assisted Pistol Squat');
    for (const b of [back, next, marker(page).getByRole('button', { name: /All steps/ })]) expect((await b.boundingBox()).height, 'touch target').toBeGreaterThanOrEqual(44);
  });
}

test('All steps lists every step with the current one marked, and the marker has no tick box beside it', async ({ page }) => {
  await seed(page, FIVE, 4);
  await open(page);
  const all = marker(page).locator('.stepall'); // one stable name, aria-expanded carries the state
  await expect(all).toHaveText('All steps');
  await expect(all).toHaveAttribute('aria-label', 'All steps, Pistol Squat Program');
  await expect(all).toHaveAttribute('aria-expanded', 'false');
  await all.click();
  await expect(all).toHaveAttribute('aria-expanded', 'true');
  await expect(all).toHaveAttribute('aria-label', 'All steps, Pistol Squat Program');
  await expect(marker(page).locator('li.dn .vh').first()).toHaveText('Done: ');
  await expect(marker(page).locator('li[aria-current="step"]')).toHaveCount(1);
  const items = marker(page).locator('ol li .steptx');
  await expect(items).toHaveText(FIVE.map((n, i) => (i < 3 ? 'Done: ' : '') + n)); // steps before the current one carry hidden "Done: " text for screen readers
  await expect(marker(page).locator('li[aria-current="step"] .steptx')).toHaveText('TRX Assisted Pistol Squat');
  await expect(page.locator('.col.sel .stretchday .strrow').filter({ hasText: 'Pistol Squat Program' }).locator('input.chk')).toHaveCount(0);
  await expect(marker(page).locator('.stepcap')).toHaveText('Step 4 of 5 · TRX Assisted Pistol Squat');
  const axe = await new AxeBuilder({ page }).include('.col.sel').analyze();
  expect(axe.violations).toEqual([]);
});

test('a stretch without steps looks as it did: no marker, no extra controls', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ironlog:stretches/main', JSON.stringify({ items: [{ id: 'plain', n: 'Plain Stretch', group: 'Squatting', tier: 'primary' }], experiments: [] })));
  await open(page);
  await expect(page.locator('.stepmark')).toHaveCount(0);
});

test('the stretch editor takes a row per step, rejects one step, and the board shows them', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.click('#tab-board');
  await page.locator('#sday-add-dynamic-1').click(); // Monday's Pre-workout section on the Board; the form opens with that phase
  const dlg = page.getByRole('dialog');
  await dlg.getByRole('combobox', { name: 'Name' }).fill('Pistol Squat Program');
  await dlg.getByRole('combobox', { name: 'Name' }).press('Tab'); // closes the picker's list, which would take the first tap
  await dlg.getByRole('button', { name: 'Add step' }).click();
  await dlg.getByLabel('Step 1 name').fill('Only one');
  await dlg.getByRole('button', { name: 'Save' }).click();
  await expect(dlg.getByRole('alert')).toContainText('at least 2');
  for (const [i, n] of FIVE.entries()) {
    if (i) await dlg.getByRole('button', { name: 'Add step' }).click();
    await dlg.getByLabel(`Step ${i + 1} name`).fill(n);
  }
  await dlg.getByRole('button', { name: 'Save' }).click();
  await expect(dlg).toHaveCount(0);
  await page.click('#tab-program'); // the Board rows have no edit button: edit in the Program tab's Stretches section (Sunday shows an every-day stretch)
  await page.locator('.pstr .pstr-row').filter({ hasText: 'Pistol Squat Program' }).getByRole('button', { name: 'Edit Pistol Squat Program' }).click();
  const again = page.getByRole('dialog');
  for (const [i, n] of FIVE.entries()) await expect(again.getByLabel(`Step ${i + 1} name`)).toHaveValue(n);
  await again.getByRole('button', { name: 'Cancel' }).click();
  await page.click('#tab-board');
  await expect(page.locator('.col.sel .stepmark .stepcap')).toHaveText('Step 1 of 5 · Box Elevated Lowering pistol squat');
});
