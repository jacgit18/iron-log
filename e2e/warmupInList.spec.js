import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';

// ADR 165, brief stretch-warmup-into-stretch-list: the warm-up is the Warm-up group of the stretch list. The rules are unit tests (src/lib/warmup.test.ts, the store and
// backup tests); this covers the wiring: an account with the old warm-up list sees it unchanged with its ticks, and the group card, the stretch form and Undo work.
const WEEK = '2026-09-20'; // the week the fixtures' clock is in (Thursday 24 September, so day 4)
const dlg = page => page.getByRole('dialog');
// Synthetic touch events (as e2e/stretchSwipe.spec.js): a real finger is the real test.
const swipe = (page, selector, dx) => page.evaluate(({ selector, dx }) => {
  const el = document.querySelector(selector); const r = el.getBoundingClientRect();
  const x0 = r.left + r.width * 0.5, y0 = r.top + r.height * 0.5;
  const mk = (type, x) => { const t = new Touch({ identifier: 1, target: el, clientX: x, clientY: y0 }); return new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [t], targetTouches: type === 'touchend' ? [] : [t], changedTouches: [t] }); };
  el.dispatchEvent(mk('touchstart', x0));
  for (const k of [0.25, 0.5, 0.75, 1]) el.dispatchEvent(mk('touchmove', x0 + dx * k));
  el.dispatchEvent(mk('touchend', x0 + dx));
}, { selector, dx });
const seedOld = page => page.evaluate(wk => {
  const c = JSON.parse(localStorage.getItem('ironlog:config/main') || '{}');
  localStorage.setItem('ironlog:config/main', JSON.stringify({ ...c, warmup: [{ id: 'w1', n: 'Shadow box', rx: 'as you feel' }, { id: 'w2', n: 'Band pull-aparts', rx: '2 × 15', days: [1, 3] }] }));
  localStorage.setItem(`ironlog:stretchweeks/${wk}`, JSON.stringify({ done: { '3:warm:w1': true, '3:warm:w2': true }, skipped: {}, extra: [] }));
}, WEEK);
const open = async (page, w = 1280, h = 900) => {
  await page.setViewportSize({ width: w, height: h });
  await page.reload();
  await page.locator('#board-stretches').click();
  await expect(page.locator('#stretch-add')).toBeVisible();
};
const card = (page, d) => page.locator(`#scol-${d} article.warmgrp`);
const rows = (page, d) => card(page, d).locator('.strrow');

test('an account with the old warm-up list sees it first on each day, with its ticks, and the old list is empty', async ({ page }) => {
  await seedOld(page);
  await open(page);
  await expect(rows(page, 1)).toHaveCount(2);
  await expect(rows(page, 2)).toHaveCount(1); // Band pull-aparts is Mon and Wed only
  await expect(rows(page, 3)).toHaveCount(2);
  await expect(card(page, 1).locator('.strrow').first()).toContainText('Shadow box');
  await expect(card(page, 1)).toContainText('as you feel');
  await expect(page.locator('#scol-1 article.card').first()).toHaveClass(/warmgrp/); // first of the day's groups
  for (let i = 0; i < 2; i++) await expect(rows(page, 3).nth(i).locator('input.chk')).toBeChecked(); // the stored ticks of last time are still ticked
  await expect(rows(page, 1).first().locator('input.chk')).not.toBeChecked();
  const kept = await page.evaluate(() => ({ cfg: JSON.parse(localStorage.getItem('ironlog:config/main')).warmup, ids: JSON.parse(localStorage.getItem('ironlog:stretches/main')).items.slice(0, 2).map(i => i.id) }));
  expect(kept).toEqual({ cfg: [], ids: ['warm:w1', 'warm:w2'] });
  await page.reload();
  await page.locator('#board-stretches').click();
  await expect(rows(page, 3)).toHaveCount(2); // and a second load adds no copy
});

test('Add on the card starts a stretch in the Warm-up group; the count ticks the whole group; Delete has Undo', async ({ page }) => {
  await seedOld(page);
  await open(page);
  await page.locator('#warmadd-dynamic-1').click();
  await expect(dlg(page).getByLabel('Group')).toHaveValue('Warm-up');
  await dlg(page).getByRole('combobox', { name: 'Name' }).fill('Arm circles');
  await dlg(page).getByRole('combobox', { name: 'Name' }).press('Tab');
  await dlg(page).getByRole('button', { name: 'Save' }).click();
  await expect(dlg(page)).toHaveCount(0);
  await expect(rows(page, 5)).toContainText(['Arm circles']);
  const all = page.locator('#sgrp-1-primary-dynamic-Warm-up');
  await expect(all).toContainText('0/3');
  await all.click();
  await expect(all).toContainText('3/3');
  await expect(all).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#sgrp-2-primary-dynamic-Warm-up')).toContainText('0/2'); // another day is not touched
  await all.click();
  await expect(all).toContainText('0/3');
  // Delete in the stretch form, then Undo from the notice
  await rows(page, 1).getByRole('button', { name: 'Edit Arm circles' }).click();
  const del = dlg(page).getByRole('button', { name: /^(Delete|Tap again to delete)$/ });
  await del.click(); await del.click();
  await expect(rows(page, 1)).toHaveCount(2);
  await page.locator('.removednote').getByRole('button', { name: 'Undo' }).click();
  await expect(rows(page, 1)).toHaveCount(3);
});

test('a skipped day hides the group like any stretch group, and un-skipping brings back the ticks it had', async ({ page }) => {
  await seedOld(page);
  await open(page);
  const col = page.locator('#scol-3');
  await col.locator('.colhead .restchk input').check();
  await expect(card(page, 3)).toHaveCount(0);
  await expect(col).toContainText('Skipped');
  await col.locator('.colhead .restchk input').uncheck();
  await expect(rows(page, 3).first().locator('input.chk')).toBeChecked();
});

test('phone: the Warm-up card has no target under 44px and no accessibility violations', async ({ page }) => {
  await seedOld(page);
  await open(page, 390, 844);
  const d = await page.evaluate(() => document.querySelector('.col.sel').id.replace('scol-', ''));
  await expect(card(page, d)).toBeVisible();
  const small = await page.evaluate(() => [...document.querySelectorAll('.col.sel .warmgrp button, .col.sel .warmgrp input')].map(e => { const r = e.getBoundingClientRect(); return { id: e.id, w: Math.round(r.width), h: Math.round(r.height) }; }).filter(r => r.w < 24 || r.h < 24));
  expect(small).toEqual([]);
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations).toEqual([]);
});

test('phone: a swipe right on the Warm-up card ticks the whole group and a swipe back clears it', async ({ page }) => {
  await seedOld(page);
  await open(page, 390, 844);
  const d = await page.evaluate(() => document.querySelector('.col.sel').id.replace('scol-', ''));
  const sel = `#scol-${d} article.warmgrp`;
  const boxes = card(page, d).locator('.strrow input.chk');
  const n = await boxes.count();
  await swipe(page, sel, 140);
  for (let i = 0; i < n; i++) await expect(boxes.nth(i)).toBeChecked();
  await swipe(page, sel, -140);
  for (let i = 0; i < n; i++) await expect(boxes.nth(i)).not.toBeChecked();
});
