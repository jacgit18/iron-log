import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';

// The Stretches warm-up: empty for a new account, name and description change in place, and each item shows on the days it is set to (Every day by default).
// The list rules are in src/lib/warmup.test.ts and the store test; this covers the wiring: the editor, the chips, the day columns and a reload.
const open = async (page, w = 1280, h = 900) => {
  await page.setViewportSize({ width: w, height: h });
  await page.reload();
  await page.locator('#board-stretches').click();
  await expect(page.locator('#warmedit-0')).toBeVisible();
};
const addItem = async (page, name, rx = '') => {
  await page.locator('#warmedit-0').click();
  await page.locator('#warmname-0').fill(name);
  if (rx) await page.locator('#warmrx-0').fill(rx);
  await page.locator('#warmadd-0').click();
  await page.locator('#warmedit-0').click(); // Done
};

test('a new account has an empty warm-up: no Shadow box, and a line that says how to add one', async ({ page }) => {
  await open(page);
  await expect(page.getByText('Shadow box')).toHaveCount(0);
  await expect(page.locator('.col').first().locator('.warm')).toContainText('No warm-up yet');
});

test('an added item is on every day; renaming keeps its tick; unticking a day takes it off that day only, and a reload keeps it all', async ({ page }) => {
  await open(page);
  await addItem(page, 'Shadow box', 'as you feel');
  for (const d of [0, 3, 6]) await expect(page.locator(`#scol-${d} .warmrow`)).toContainText('Shadow box');
  await page.locator('#scol-3 .warmrow input.chk').check();
  // rename in place (on Sunday's editor): Wednesday's tick stays
  await page.locator('#warmedit-0').click();
  const name = page.locator('#scol-0 .warmedit input[aria-label="Warm-up exercise name"]');
  await name.fill('Jump rope');
  await name.press('Enter');
  await expect(page.locator('#scol-0 .warmedit .note')).toHaveText('Shows on every day');
  // Wednesday off
  await page.getByRole('button', { name: 'Wed', exact: true }).first().click();
  await expect(page.locator('#scol-0 .warmedit .note')).toHaveText('Shows on Sun, Mon, Tue, Thu, Fri, Sat');
  await page.locator('#warmedit-0').click();
  await expect(page.locator('#scol-3 .warm')).toContainText('Nothing on Wednesday');
  await expect(page.locator('#scol-3 .warmrow')).toHaveCount(0);
  await expect(page.locator('#scol-1 .warmrow')).toContainText('Jump rope');
  await expect(page.locator('#scol-1 .warmrow')).toContainText('as you feel');
  await expect(page.getByText('Shadow box')).toHaveCount(0);
  // back on Wednesday: the tick made before the rename is still there
  await page.locator('#warmedit-0').click();
  await page.locator('#scol-0 .warmedit').getByRole('button', { name: 'Every day' }).click();
  await page.locator('#warmedit-0').click();
  await expect(page.locator('#scol-3 .warmrow input.chk')).toBeChecked();
  // chosen days survive a reload
  await page.locator('#warmedit-0').click();
  await page.getByRole('button', { name: 'Mon', exact: true }).first().click();
  await page.locator('#warmedit-0').click();
  await page.reload();
  await page.locator('#board-stretches').click();
  await expect(page.locator('#scol-1 .warmrow')).toHaveCount(0);
  await expect(page.locator('#scol-2 .warmrow')).toContainText('Jump rope');
});

test('the last day cannot be unticked, and an empty name goes back to the old one', async ({ page }) => {
  await open(page);
  await addItem(page, 'Skipping');
  await page.locator('#warmedit-0').click();
  const row = page.locator('#scol-0 .warmedit');
  for (const d of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']) await row.getByRole('button', { name: d, exact: true }).click();
  await expect(row.locator('.note')).toHaveText('Shows on Sun');
  await row.getByRole('button', { name: 'Sun', exact: true }).click();
  await expect(row.locator('.note')).toHaveText('Shows on Sun'); // still there
  const name = row.locator('input[aria-label="Warm-up exercise name"]');
  await name.fill('   ');
  await name.press('Enter');
  await expect(name).toHaveValue('Skipping');
});

test('phone: the editor has no target under 44px and no accessibility violations', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.locator('#board-stretches').click();
  const col = page.locator('.col.sel');
  await col.locator('.warmhead button').click();
  await col.locator('.warmadd input').first().fill('Shadow box');
  await col.locator('.warmadd button').click();
  await expect(col.locator('.warmedit')).toHaveCount(1);
  const small = await page.evaluate(() => [...document.querySelectorAll('.col.sel .warm button, .col.sel .warm input[type=text]')].map(e => { const r = e.getBoundingClientRect(); return { id: e.id, w: Math.round(r.width), h: Math.round(r.height) }; }).filter(r => r.w < 44 || r.h < 44));
  expect(small).toEqual([]);
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations).toEqual([]);
});

// Skip shows the warm-up done without storing anything: the rule is in src/lib/warmup.test.ts; this covers the wiring (the Skip box, the locked ticks, Undo skip).
test('a skipped day shows its warm-up ticked, dimmed and locked, and unticking Skip brings back the ticks it had', async ({ page }) => {
  await open(page);
  await addItem(page, 'Jump rope');
  await addItem(page, 'Arm circles');
  const col = page.locator('#scol-2');
  const ticks = col.locator('.warmrow input.chk');
  await ticks.first().check(); // only the first is ticked before the skip
  await col.locator('.colhead .restchk input').check();
  await expect(col.locator('.warmskip')).toHaveText('Skipped with the day');
  for (const i of [0, 1]) { await expect(ticks.nth(i)).toBeChecked(); await expect(ticks.nth(i)).toBeDisabled(); }
  await col.locator('.colhead .restchk input').uncheck();
  await expect(col.locator('.warmskip')).toHaveCount(0);
  await expect(ticks.nth(0)).toBeChecked();
  await expect(ticks.nth(1)).not.toBeChecked(); // it was never ticked: the skip did not store a tick
  await expect(ticks.nth(1)).toBeEnabled();
});
