import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';

// The Stretches warm-up, drawn as a group card: empty for a new account, items added and edited in a small sheet (name, description, the days it shows on),
// and each item shows on the days it is set to (Every day by default). The list rules are in src/lib/warmup.test.ts and the store test; this covers the wiring:
// the Add button, the sheet, the card's rows, the day columns and a reload.
const open = async (page, w = 1280, h = 900) => {
  await page.setViewportSize({ width: w, height: h });
  await page.reload();
  await page.locator('#board-stretches').click();
  await expect(page.locator('#warmadd-0')).toBeVisible();
};
const dlg = page => page.getByRole('dialog');
const addItem = async (page, name, rx = '', day = 0) => {
  await page.locator(`#warmadd-${day}`).click();
  await dlg(page).locator('#warmup-name').fill(name);
  if (rx) await dlg(page).locator('#warmup-rx').fill(rx);
  await dlg(page).getByRole('button', { name: 'Save' }).click();
  await expect(dlg(page)).toHaveCount(0);
};
const rows = (page, d) => page.locator(`#scol-${d} .warmgrp .strrow`);

test('a new account has an empty warm-up: no Shadow box, and a line that says how to add one', async ({ page }) => {
  await open(page);
  await expect(page.getByText('Shadow box')).toHaveCount(0);
  await expect(page.locator('.col').first().locator('.warmgrp')).toContainText('No warm-up yet');
});

test('an added item is on every day; renaming keeps its tick; unticking a day takes it off that day only, and a reload keeps it all', async ({ page }) => {
  await open(page);
  await addItem(page, 'Shadow box', 'as you feel');
  for (const d of [0, 3, 6]) await expect(rows(page, d)).toContainText('Shadow box');
  await expect(rows(page, 0)).toContainText('as you feel');
  await rows(page, 3).locator('input.chk').check();
  // rename in the sheet (opened from Sunday): Wednesday's tick stays
  await rows(page, 0).getByRole('button', { name: 'Edit Shadow box' }).click();
  await dlg(page).locator('#warmup-name').fill('Jump rope');
  await dlg(page).getByRole('button', { name: 'Save' }).click();
  await expect(rows(page, 3)).toContainText('Jump rope');
  await expect(rows(page, 3).locator('input.chk')).toBeChecked();
  // Wednesday off: Pick days, tick every day but Wednesday
  await rows(page, 0).getByRole('button', { name: 'Edit Jump rope' }).click();
  await dlg(page).locator('#warmup-how').selectOption('days');
  for (const n of ['Sun', 'Mon', 'Tue', 'Thu', 'Fri', 'Sat']) await dlg(page).getByRole('button', { name: n, exact: true }).click(); // every day but Wednesday
  await dlg(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('#scol-3 .warmgrp')).toContainText('Nothing on Wednesday');
  await expect(rows(page, 3)).toHaveCount(0);
  await expect(rows(page, 1)).toContainText('Jump rope');
  await expect(page.getByText('Shadow box')).toHaveCount(0);
  // chosen days survive a reload
  await page.reload();
  await page.locator('#board-stretches').click();
  await expect(rows(page, 3)).toHaveCount(0);
  await expect(rows(page, 2)).toContainText('Jump rope');
});

test('Pick days needs a day; an empty name is refused; Remove has Undo on the day it was opened from', async ({ page }) => {
  await open(page);
  await addItem(page, 'Skipping');
  await rows(page, 0).getByRole('button', { name: 'Edit Skipping' }).click();
  await dlg(page).locator('#warmup-how').selectOption('days');
  await dlg(page).getByRole('button', { name: 'Save' }).click();
  await expect(dlg(page).getByRole('alert')).toHaveText('Pick at least one day.');
  await dlg(page).locator('#warmup-how').selectOption('every');
  await dlg(page).locator('#warmup-name').fill('   ');
  await dlg(page).getByRole('button', { name: 'Save' }).click();
  await expect(dlg(page).getByRole('alert')).toHaveText('Enter a name.');
  await dlg(page).locator('#warmup-name').fill('Skipping');
  await dlg(page).locator('#warmup-remove').click(); // armed
  await dlg(page).locator('#warmup-remove').click(); // confirmed
  await expect(dlg(page)).toHaveCount(0);
  await expect(rows(page, 0)).toHaveCount(0);
  await expect(page.locator('#scol-0 .removednote')).toContainText('Skipping');
  await page.locator('#scol-0 .removednote').getByRole('button', { name: 'Undo' }).click();
  await expect(rows(page, 0)).toContainText('Skipping');
});

test('the count ticks and clears the whole warm-up of that day', async ({ page }) => {
  await open(page);
  await addItem(page, 'Arm circles');
  await addItem(page, 'Cat-cow');
  const all = page.locator('#swarm-0');
  await expect(all).toContainText('0/2');
  await all.click();
  await expect(all).toContainText('2/2');
  await expect(all).toHaveAttribute('aria-pressed', 'true');
  await expect(rows(page, 0).locator('input.chk').first()).toBeChecked();
  await expect(page.locator('#swarm-1')).toContainText('0/2'); // another day is not touched
  await all.click();
  await expect(all).toContainText('0/2');
});

test('phone: the warm-up card has no target under 44px and no accessibility violations', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.locator('#board-stretches').click();
  await expect(page.locator('.col.sel')).toHaveCount(1);
  const d = await page.evaluate(() => document.querySelector('.col.sel').id.replace('scol-', ''));
  await addItem(page, 'Shadow box', 'as you feel', d);
  const small = await page.evaluate(() => [...document.querySelectorAll('.col.sel .warmgrp button, .col.sel .warmgrp input')].map(e => { const r = e.getBoundingClientRect(); return { id: e.id, w: Math.round(r.width), h: Math.round(r.height) }; }).filter(r => r.w < 44 || r.h < 44));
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
  const ticks = rows(page, 2).locator('input.chk');
  await ticks.first().check(); // only the first is ticked before the skip
  await col.locator('.colhead .restchk input').check();
  await expect(col.locator('.warmskip')).toHaveText('Skipped with the day');
  for (const i of [0, 1]) { await expect(ticks.nth(i)).toBeChecked(); await expect(ticks.nth(i)).toBeDisabled(); }
  await expect(page.locator('#swarm-2')).toBeDisabled();
  await col.locator('.colhead .restchk input').uncheck();
  await expect(col.locator('.warmskip')).toHaveCount(0);
  await expect(ticks.nth(0)).toBeChecked();
  await expect(ticks.nth(1)).not.toBeChecked(); // it was never ticked: the skip did not store a tick
  await expect(ticks.nth(1)).toBeEnabled();
});
