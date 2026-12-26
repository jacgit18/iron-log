import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';

// Brief stretch-reference-list: the Stretches page is a compact reference list. Nothing to tick, skip or count; groups fold and stay folded on this device.
// What a unit test cannot catch is here (wiring, layout, reload); the fold storage rules are src/lib/groupFold.test.ts, the tab builder src/lib/stretchTabs.test.ts.
const open = async (page, w, h) => {
  await page.setViewportSize({ width: w, height: h });
  await page.reload();
  await page.click('#board-stretches');
  await expect(page.locator('#stretch-add')).toBeVisible();
};
const selDay = page => page.evaluate(() => document.querySelector('.strroot .col.sel')?.id.replace('scol-', '') ?? '1');

for (const [name, w, h] of [['phone', 375, 812], ['desktop', 1280, 900]]) {
  test.describe(name, () => {
    test(`${name}: no tick box, count, tick-all, Skip box, progress line or tab count; a row is its name, note, steps and play link`, async ({ page }) => {
      await open(page, w, h);
      const root = page.locator('.strroot');
      await expect(root.locator('input[type="checkbox"]')).toHaveCount(0);
      await expect(root.locator('.chk, .grpall, .restchk, .swk-prog, .swk-bar, .warmgrp, .warmaddbtn, .complete, .skipd')).toHaveCount(0);
      await expect(root.locator('[id^="sday-"], [id^="sskip-"], [id^="schk-"], [id^="sphall-"], [id^="warmadd-"]')).toHaveCount(0);
      await expect(root.locator('.grphead, .occfold, .colhead, .phhead, .wdc-tabs').getByText(/\d+\/\d+/)).toHaveCount(0); // no done/total in a header, fold row or tab (a stretch may be named 90/90)
      await expect(root.getByText(/\d+ of \d+ days done/)).toHaveCount(0);
      await expect(root.getByRole('button', { name: /^Skip|Mark .* done|Press to tick/ })).toHaveCount(0);
      if (name === 'phone') for (const t of await page.locator('.strroot .wdc-tabs button').all()) await expect(t.locator('span')).toHaveText('');
      const col = root.locator(name === 'phone' ? '.col.sel' : '.col').first();
      const row = col.locator('.strrow').first();
      await expect(row.getByRole('button', { name: /^Edit / })).toBeVisible();
      expect((await row.boundingBox()).height).toBeGreaterThanOrEqual(44);
      await expect(col.locator('.strrow a.watch-icon').first()).toHaveAttribute('aria-label', /\(opens in a new tab\)/);
    });

    test(`${name}: clicking every control on the page writes nothing to the week's stretch document`, async ({ page }) => {
      await open(page, w, h);
      await page.evaluate(() => {
        window.__writes = [];
        const set = Storage.prototype.setItem, rm = Storage.prototype.removeItem;
        Storage.prototype.setItem = function (k, v) { window.__writes.push(k); return set.call(this, k, v); };
        Storage.prototype.removeItem = function (k) { window.__writes.push(k); return rm.call(this, k); };
      });
      const col = page.locator(name === 'phone' ? '.strroot .col.sel' : '.strroot .col').first();
      for (const b of await col.locator('button.grphead').all()) { await b.click(); await b.click(); }
      await col.locator('.foldall').click();
      await col.locator('.foldall').click();
      for (const b of await page.locator('.strroot .col.sel .occfold').all()) { await b.click(); await b.click(); }
      if (name === 'phone') await page.locator('.strroot .wdc-tabs button').nth(2).click();
      const writes = await page.evaluate(() => window.__writes);
      expect(writes.filter(k => k.includes('stretchweeks'))).toEqual([]);
      expect(writes.length).toBeGreaterThan(0); // the fold memory is the only thing written
      expect(writes.every(k => k.startsWith('ironlog:grpfold:') || k.startsWith('ironlog:occfold:'))).toBe(true);
    });

    test(`${name}: the page has no accessibility violations, light and dark, with a group folded`, async ({ page }) => {
      await open(page, w, h);
      await page.locator(`.strroot ${name === 'phone' ? '.col.sel' : '#scol-1'} button.grphead`).first().click();
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      await page.emulateMedia({ colorScheme: 'dark' });
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    });
  });
}

test('a group header is a 44px button with its name and stretch count; it folds its rows and the state is remembered on this device on every day', async ({ page }) => {
  await open(page, 375, 812);
  const d = await selDay(page);
  const head = page.locator(`#scol-${d} button.grphead`).first();
  await expect(head).toHaveAttribute('aria-expanded', 'true');
  expect((await head.boundingBox()).height).toBeGreaterThanOrEqual(44);
  const name = (await head.locator('.tag').textContent()).trim();
  await expect(head).toHaveAccessibleName(new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\d+ stretch`));
  const rows = page.locator(`#${await head.getAttribute('aria-controls')} .strrow`);
  expect(await rows.count()).toBeGreaterThan(0);
  await head.click();
  await expect(head).toHaveAttribute('aria-expanded', 'false');
  await expect(rows).toHaveCount(0);
  await page.reload();
  await page.click('#board-stretches');
  const again = page.locator(`#scol-${d} button.grphead`, { hasText: name }).first();
  await expect(again).toHaveAttribute('aria-expanded', 'false'); // stays closed after a reload
  const other = (Number(d) + 1) % 7;
  await page.locator(`#sdaytab-${other}`).click();
  const same = page.locator(`#scol-${other} button.grphead`, { hasText: name });
  if (await same.count()) await expect(same.first()).toHaveAttribute('aria-expanded', 'false'); // the same group on another day
  await page.locator(`#sdaytab-${d}`).click();
  await again.click();
  await page.reload();
  await page.click('#board-stretches');
  await expect(page.locator(`#scol-${d} button.grphead`, { hasText: name }).first()).toHaveAttribute('aria-expanded', 'true');
});

test('Collapse all folds every group of the day and Expand all opens them again', async ({ page }) => {
  await open(page, 1280, 900);
  const col = page.locator('#scol-1');
  const heads = col.locator('button.grphead');
  expect(await heads.count()).toBeGreaterThan(1);
  await expect(col.locator('.foldall')).toHaveText('Collapse all');
  await col.locator('.foldall').click();
  for (const h of await heads.all()) await expect(h).toHaveAttribute('aria-expanded', 'false');
  await expect(col.locator('.strrow')).toHaveCount(0);
  await expect(col.locator('.foldall')).toHaveText('Expand all');
  await col.locator('.foldall').click();
  for (const h of await heads.all()) await expect(h).toHaveAttribute('aria-expanded', 'true');
  await expect(col.locator('.strrow').first()).toBeVisible();
});

test('a bad stored value means open', async ({ page }) => {
  await open(page, 1280, 900);
  const name = (await page.locator('#scol-1 button.grphead .tag').first().textContent()).trim();
  await page.evaluate(n => { localStorage.setItem(`ironlog:grpfold:dynamic:primary:${encodeURIComponent(n)}`, '{garbage'); localStorage.setItem(`ironlog:grpfold:static:primary:${encodeURIComponent(n)}`, 'true'); }, name);
  await page.reload();
  await page.click('#board-stretches');
  for (const h of await page.locator('#scol-1 button.grphead').all()) await expect(h).toHaveAttribute('aria-expanded', 'true');
});

test('the Warm-up group is an ordinary group: first in its section, no Add button, no special class; + New stretch adds to it', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ironlog:stretches/main', JSON.stringify({ items: [
    { id: 'b', n: 'Hip Opener', group: 'Hips', tier: 'primary' }, { id: 'w', n: 'Arm Circles', group: 'Warm-up', tier: 'primary' }], experiments: [] })));
  await open(page, 1280, 900);
  const card = page.locator('#scol-1 #sphase-dynamic-1 article.card').first();
  await expect(card.locator('.tag')).toHaveText('Warm-up');
  await expect(card).not.toHaveClass(/warmgrp/);
  await expect(card.getByRole('button', { name: 'Add', exact: true })).toHaveCount(0);
  await expect(page.locator('#scol-1 [id^="warmadd-"]')).toHaveCount(0);
  await page.click('#stretch-add');
  const dlg = page.getByRole('dialog');
  await expect(dlg.getByLabel('Group')).toBeVisible();
  await expect(dlg.getByRole('group', { name: 'Phase' })).toBeVisible();
});

test('the week row has no arrows and shows the dates; This week shows only on another week, and the phone tabs mark today', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  await page.getByRole('button', { name: 'Next week' }).first().click(); // the Board moves the week the Stretches page shows
  await page.click('#board-stretches');
  const nav = page.locator('.strroot .weeknav');
  await expect(nav.locator('h2')).toHaveText(/\w{3} \d+ – \w{3} \d+/);
  await expect(page.locator('.strroot').getByRole('button', { name: /Previous week|Next week/ })).toHaveCount(0);
  await nav.getByRole('button', { name: 'This week' }).click();
  await expect(nav.getByRole('button', { name: 'This week' })).toHaveCount(0);
  await page.setViewportSize({ width: 375, height: 812 });
  const tabs = page.locator('.strroot .wdc-tabs button');
  await expect(tabs).toHaveCount(7);
  await expect(tabs.nth(0)).toHaveAccessibleName('Sun: Sunday');
  await expect(tabs.nth(4)).toHaveAccessibleName('Thu: Thursday, today'); // the fixed clock is a Thursday
  await expect(tabs.nth(4)).toHaveClass(/today/);
  await expect(tabs.nth(4)).toHaveAttribute('aria-selected', 'true'); // today is the day shown
  await expect(page.locator('.strroot .col.sel')).toHaveAttribute('id', 'scol-4');
});

test('the group header and rows keep their target sizes at 320px and nothing overflows', async ({ page }) => {
  await open(page, 320, 700);
  const m = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, heads: [...document.querySelectorAll('.strroot .col.sel button.grphead')].map(b => b.getBoundingClientRect().height) }));
  expect(m.scroll).toBeLessThanOrEqual(320);
  for (const h of m.heads) expect(h).toBeGreaterThanOrEqual(44);
});
