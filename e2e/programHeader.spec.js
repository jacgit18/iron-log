import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';

// Program header, tabs inside the card (brief program-header-tabs-in-card, layout B). The tab logic is a node test (src/lib/programTabs.test.ts); this covers where things sit:
// one card holding the tab row, Tips and + New program above the identity row and the A | B switch, a phone with no tab row, the selected chips, and Tips and Create doing what they did.
const open = async (page, path = '/#/program') => { await page.goto(path); await expect(page.locator('.proghead')).toBeVisible(); };
const card = page => page.locator('.proghead');

test.describe('on a computer', () => {
  test.use({ viewport: { width: 1920, height: 1080 } });

  test('one card holds the tab row above the identity row, with Tips and + New program at the right', async ({ page }) => {
    await open(page);
    const tabs = card(page).getByRole('group', { name: 'Program tab view' });
    await expect(tabs.getByRole('button').locator('b')).toHaveText(['Programs', 'Saved', 'Compare']);
    const [t, id, tips, create] = [await tabs.boundingBox(), await card(page).locator('.ph-id').boundingBox(), await card(page).getByRole('button', { name: /^Tips · / }).boundingBox(), await card(page).getByRole('button', { name: '+ New program' }).boundingBox()];
    expect(t.y + t.height).toBeLessThanOrEqual(id.y);
    expect(tips.x).toBeGreaterThan(t.x + t.width);
    expect(create.x).toBeGreaterThan(tips.x);
    await expect(page.locator('.sectabs')).toHaveCount(0); // the old strip of tiles is gone
    await expect(card(page).locator('.ph-top .tipsbtn')).toHaveCount(1); // wide screens keep Tips in the top band
    await expect(card(page).locator('.ph-eyerow')).toHaveCount(0);
    await expect(card(page).getByRole('group', { name: 'Program to edit' })).toBeVisible();
  });

  for (const [tab, path] of [['Saved', /#\/program\/saved$/], ['Compare', /#\/program\/compare$/]]) {
    test(`${tab} keeps the same card; its address, Back and a reload work`, async ({ page }) => {
      await open(page);
      await card(page).getByRole('group', { name: 'Program tab view' }).getByRole('button', { name: tab, exact: true }).click();
      await expect(page).toHaveURL(path);
      await expect(card(page)).toBeVisible();
      await expect(card(page).getByRole('button', { name: tab, exact: true })).toHaveAttribute('aria-pressed', 'true');
      await expect(card(page).getByRole('button', { name: 'Programs', exact: true })).toHaveAttribute('aria-pressed', 'false');
      await page.reload();
      await expect(page).toHaveURL(path);
      await expect(card(page).getByRole('button', { name: tab, exact: true })).toHaveAttribute('aria-pressed', 'true');
    });
  }

  test('pressing a tab keeps focus on that tab: the header card is not remounted', async ({ page }) => {
    await open(page);
    const saved = card(page).getByRole('button', { name: 'Saved', exact: true });
    await saved.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#\/program\/saved$/);
    await expect(card(page).getByRole('button', { name: 'Saved', exact: true })).toBeFocused();
  });

  test('Saved opened from a saved program in the editor shows Program A at once', async ({ page }) => {
    await open(page, '/#/program/saved');
    await page.locator('#lib-name').fill('Spring cut');
    await page.getByRole('button', { name: 'Save a copy' }).click();
    await page.getByRole('button', { name: 'Edit Spring cut' }).click();
    await expect(card(page).locator('.ph-name')).toHaveText('Spring cut');
    await card(page).getByRole('button', { name: 'Saved', exact: true }).click();
    await expect(card(page).locator('.ph-name')).toHaveText('Program A');
  });

  test('the tabs and the A | B switch are not solid gold; + New program is the one gold button', async ({ page }) => {
    await open(page);
    const bg = loc => loc.evaluate(el => getComputedStyle(el).backgroundColor);
    const gold = await bg(card(page).getByRole('button', { name: '+ New program' }));
    expect(await bg(card(page).getByRole('button', { name: 'Programs', exact: true }))).not.toBe(gold);
    expect(await bg(card(page).getByRole('button', { name: 'Program A', exact: true }))).not.toBe(gold);
    const dot = await card(page).getByRole('button', { name: 'Programs', exact: true }).evaluate(el => getComputedStyle(el, '::before').backgroundColor);
    expect(dot).toBe(gold); // the gold dot marks the selected tab
  });

  test('Tips opens the Tips page and + New program opens the create sheet', async ({ page }) => {
    await open(page);
    await card(page).getByRole('button', { name: /^Tips · / }).click();
    await expect(page).toHaveURL(/#\/program\/tips$/);
    await page.goBack();
    await expect(card(page)).toBeVisible();
    await card(page).getByRole('button', { name: '+ New program' }).click();
    await expect(page.getByRole('heading', { name: 'Create a program' })).toBeVisible();
  });

  test('every control in the card keeps a 44 px target, and axe finds nothing', async ({ page }) => {
    await open(page);
    for (const b of await card(page).getByRole('button').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(43.5);
    const r = await new AxeBuilder({ page }).include('.proghead').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(r.violations).toEqual([]);
  });

  test('a saved program open in the editor shows the card with the Saved program pill', async ({ page }) => {
    await open(page, '/#/program/saved');
    await page.locator('#lib-name').fill('Spring cut');
    await page.getByRole('button', { name: 'Save a copy' }).click();
    await page.getByRole('button', { name: 'Edit Spring cut' }).click();
    await expect(card(page).locator('.ph-name')).toHaveText('Spring cut');
    await expect(card(page).getByText('Saved program', { exact: true })).toBeVisible();
    await expect(card(page).getByText('On your Board', { exact: true })).toHaveCount(0);
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('no tab row, the identity card, A | B full width, Tips in the card and Create as the floating pill', async ({ page }) => {
    await open(page);
    await expect(card(page).getByRole('group', { name: 'Program tab view' })).toHaveCount(0);
    await expect(card(page).getByRole('button', { name: /^Tips · / })).toBeVisible();
    await expect(card(page).getByRole('button', { name: '+ New program' })).toBeHidden();
    await expect(card(page).locator('.ph-top')).toHaveCount(0); // no empty top band
    await expect(page.locator('.programfab')).toBeVisible();
    const seg = await card(page).getByRole('group', { name: 'Program to edit' }).boundingBox();
    const c = await card(page).boundingBox();
    expect(seg.width).toBeGreaterThan(c.width - 40);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await card(page).getByRole('button', { name: /^Tips · / }).click();
    await expect(page).toHaveURL(/#\/program\/tips$/);
  });
});

test.describe('Tips on a phone sits in the You are editing row (option A, 2026-12-31)', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('one Tips button, level with the eyebrow at its right, 44 px tall, and the card starts with that row', async ({ page }) => {
    await open(page);
    const tips = card(page).getByRole('button', { name: /^Tips · / });
    await expect(tips).toHaveCount(1); // drawn once, not a hidden copy
    const [t, eb, c] = [await tips.boundingBox(), await card(page).locator('.ph-eyebrow').boundingBox(), await card(page).boundingBox()];
    expect(t.height).toBeGreaterThanOrEqual(43.5);
    expect(t.x).toBeGreaterThan(eb.x + eb.width); // at the right of the eyebrow
    expect(Math.abs((t.y + t.height / 2) - (eb.y + eb.height / 2))).toBeLessThanOrEqual(1); // on the same row
    expect(t.y - c.y).toBeLessThanOrEqual(24); // nothing above the row but the card padding
    await expect(card(page).locator('.ph-eyerow')).toContainText('You are editing');
  });
});
