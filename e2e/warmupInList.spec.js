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
  await expect(page.locator('.stretchday').first()).toBeVisible();
};
const col = d => `#col-${d + 1}`; // the Board column of weekday d (Day 1 is Sunday)
const card = (page, d) => page.locator(`${col(d)} .stretchday article.card`).filter({ has: page.locator('.tag', { hasText: /^Warm-up$/ }) }); // an ordinary group card named Warm-up
const rows = (page, d) => card(page, d).locator('.strrow');

test('an account with the old warm-up list sees it first on each day, with its ticks, and the old list is empty', async ({ page }) => {
  await seedOld(page);
  await open(page);
  await expect(rows(page, 1)).toHaveCount(2);
  await expect(rows(page, 2)).toHaveCount(1); // Band pull-aparts is Mon and Wed only
  await expect(rows(page, 3)).toHaveCount(2);
  await expect(card(page, 1).locator('.strrow').first()).toContainText('Shadow box');
  await expect(card(page, 1)).toContainText('as you feel');
  await expect(page.locator('#col-2 .stretchday article.card').first().locator('.tag')).toHaveText('Warm-up'); // first of the day's groups
  await expect(page.locator('#col-2 .stretchday article.card').first()).not.toHaveClass(/warmgrp/); // an ordinary group, no special class
  await expect(page.locator('#col-2 .stretchday input[type="checkbox"]')).toHaveCount(0); // nothing to tick, and the stored ticks of last time are kept untouched
  expect(await page.evaluate(wk => JSON.parse(localStorage.getItem(`ironlog:stretchweeks/${wk}`)).done, WEEK)).toEqual({ '3:warm:w1': true, '3:warm:w2': true });
  const kept = await page.evaluate(() => ({ cfg: JSON.parse(localStorage.getItem('ironlog:config/main')).warmup, ids: JSON.parse(localStorage.getItem('ironlog:stretches/main')).items.slice(0, 2).map(i => i.id) }));
  expect(kept).toEqual({ cfg: [], ids: ['warm:w1', 'warm:w2'] });
  await page.reload();
  await expect(rows(page, 3)).toHaveCount(2); // and a second load adds no copy
});

test('Add stretch with the group Warm-up adds to the group (the card has no Add button of its own); Delete in the Program tab has Undo', async ({ page }) => {
  await seedOld(page);
  await open(page);
  await expect(card(page, 1).getByRole('button', { name: 'Add', exact: true })).toHaveCount(0);
  await page.locator('#sday-add-dynamic-1').click(); // Monday's Pre-workout section; the form opens with that phase
  await dlg(page).getByLabel('Group').fill('Warm-up');
  await dlg(page).getByRole('combobox', { name: 'Name' }).fill('Arm circles');
  await dlg(page).getByRole('combobox', { name: 'Name' }).press('Tab');
  await dlg(page).getByRole('button', { name: 'Save' }).click();
  await expect(dlg(page)).toHaveCount(0);
  await expect(rows(page, 5)).toContainText(['Arm circles']);
  await expect(card(page, 1).locator('.grpn')).toContainText('3'); // the header says how many it holds
  // The Board rows have no edit button any more: Delete in the stretch form of the Program tab's Stretches section (Sunday is its first day), then Undo from the notice
  await page.click('#tab-program');
  await page.click('#pstr-edit-arm-circles');
  await dlg(page).getByRole('button', { name: 'Delete' }).click();
  await dlg(page).getByRole('button', { name: 'Tap again to delete' }).click();
  await expect(page.locator('.pstr .pstr-row').filter({ has: page.locator('#pstr-edit-arm-circles') })).toHaveCount(0);
  await page.locator('.pstr .removednote').getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('.pstr .pstr-row').filter({ has: page.locator('#pstr-edit-arm-circles') })).toHaveCount(1);
  await page.click('#tab-board');
  await expect(rows(page, 1)).toHaveCount(3);
});

test('a day skipped in old data is ignored: the Warm-up group shows on it as on any day', async ({ page }) => {
  await seedOld(page);
  await page.evaluate(wk => localStorage.setItem(`ironlog:stretchweeks/${wk}`, JSON.stringify({ done: {}, skipped: { 3: true }, extra: [] })), WEEK);
  await open(page);
  await expect(rows(page, 3)).toHaveCount(2);
  await expect(page.locator('#col-4 .stretchday').filter({ hasText: 'Skipped' })).toHaveCount(0);
});

test('phone: the Warm-up card has no target under 44px and no accessibility violations', async ({ page }) => {
  await seedOld(page);
  await open(page, 390, 844);
  const d = await page.evaluate(() => Number(document.querySelector('.col.sel').id.replace('col-', '')) - 1);
  await expect(card(page, d)).toBeVisible();
  const small = await page.evaluate(() => [...document.querySelectorAll('.col.sel .stretchday article.card button')].map(e => { const r = e.getBoundingClientRect(); return { id: e.id, w: Math.round(r.width), h: Math.round(r.height) }; }).filter(r => r.w < 24 || r.h < 24));
  expect(small).toEqual([]);
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations).toEqual([]);
});

test('phone: a swipe on the Warm-up card does nothing and writes nothing (it used to tick the group)', async ({ page }) => {
  await seedOld(page);
  await open(page, 390, 844);
  const d = await page.evaluate(() => Number(document.querySelector('.col.sel').id.replace('col-', '')) - 1);
  await expect(card(page, d)).toBeVisible();
  const before = await page.evaluate(wk => localStorage.getItem(`ironlog:stretchweeks/${wk}`), WEEK);
  await swipe(page, `${col(d)} .stretchday .strrow`, 140);
  await swipe(page, `${col(d)} .stretchday .strrow`, -140);
  expect(await page.evaluate(wk => localStorage.getItem(`ironlog:stretchweeks/${wk}`), WEEK)).toBe(before);
  await expect(page.locator(`${col(d)} .stretchday .card.done`)).toHaveCount(0);
});
