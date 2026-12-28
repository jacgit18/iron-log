import { test, expect } from './fixtures.js';

// The program mode menu is one thin line of the phone's joined week card, between the week row and the day tabs (owner picked option E from a preview, 2026-12-27, and again with Fix 2 on 2026-12-28); there is no Workout / Stretches row.
test('on a phone the mode menu is the line between the week row and the day tabs', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  const week = await page.locator('.wdc .wdc-week').boundingBox();
  const mode = await page.locator('.wdc-caption #board-mode').boundingBox();
  const tabs = await page.locator('.wdc .wdc-tabs').boundingBox();
  expect(mode.y).toBeGreaterThanOrEqual(week.y + week.height - 1);
  expect(mode.y + mode.height).toBeLessThanOrEqual(tabs.y + 1);
  expect(mode.x + mode.width).toBeLessThanOrEqual(375);
  await expect(page.locator('.wdc-head #board-mode')).toHaveCount(0);
  await expect(page.locator('.boardtabtop')).toHaveCount(0);
});

// Fix 2 (lib/pinCard.ts): the card stays pinned at a normal phone size and scrolls with the page when its pinned part is over half the screen, so the Rest timer button cannot sit on a card being tapped.
test('the week card is pinned at a normal size and scrolls with the page at 320px wide with 200% text', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  const pos = () => page.locator('.wdc').evaluate(el => getComputedStyle(el).position);
  expect(await pos()).toBe('sticky');
  await page.setViewportSize({ width: 320, height: 700 });
  await page.addStyleTag({ content: 'html{font-size:200%!important}' });
  await expect.poll(pos).toBe('static');
  await page.setViewportSize({ width: 375, height: 812 });
  await page.addStyleTag({ content: 'html{font-size:100%!important}' });
  await expect.poll(pos).toBe('sticky');
});

// The on-screen keyboard shrinks the live height; the card must not flip to scrolling while someone types in Body weight (review of PR 1175).
test('the week card stays pinned when the keyboard shrinks the screen height at a normal text size', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  const pos = () => page.locator('.wdc').evaluate(el => getComputedStyle(el).position);
  expect(await pos()).toBe('sticky');
  await page.setViewportSize({ width: 375, height: 420 }); // the keyboard is up
  await page.waitForTimeout(300);
  expect(await pos()).toBe('sticky');
});

test('the mode menu is on the Board, and Mode 2 adds the A / B switch to the week bar', async ({ page }) => {
  const mode = page.locator('#board-mode');
  await expect(mode).toBeVisible();
  await expect(page.locator('header.top .pill')).toHaveCount(0); // the program and mode pills are gone from the header
  await expect(page.getByRole('group', { name: 'Program this week' })).toHaveCount(0);
  await mode.selectOption('2');
  const sw = page.locator('.weekbar').getByRole('group', { name: 'Program this week' });
  await expect(sw).toBeVisible();
  await expect(page.locator('header.top').getByRole('group', { name: 'Program this week' })).toHaveCount(0); // not in the header any more: that row is the title, Help and the colours button
  await expect(page.locator('.weeknav').getByRole('group', { name: 'Program this week' })).toHaveCount(0); // a sibling of the week switcher, not inside it
  await expect(page.locator('#progswitch-note')).toHaveText('Set by month'); // said to a screen reader with the switch
  expect((await page.locator('#progswitch-note').boundingBox()).width).toBeLessThanOrEqual(1); // and not drawn beside it
  await expect(sw.locator('button').first()).toHaveText('A'); // a small slider that says A or B
  await expect(sw.locator('button').nth(1)).toHaveText('B');
  const pill = await sw.boundingBox();
  expect(pill.height).toBeLessThanOrEqual(34);
  expect((await sw.locator('button').first().boundingBox()).height).toBeGreaterThanOrEqual(44); // the touch target stays 44px
  await sw.locator('button[aria-pressed="false"]').click(); // the other program than the month's
  await expect(sw).toHaveAttribute('data-pos', /^[ab]$/);
  await expect(page.locator('#progswitch-note')).toContainText('Switched');
  await page.click('#tab-daily');
  await expect(page.getByRole('group', { name: 'Program this week' })).toHaveCount(0); // it acts on the Board's week, so it is only there
  await page.click('#tab-board');
  await expect(mode).toHaveValue('2');
});

test('a renamed program keeps its letter in the slider button name, and its full name on hover', async ({ page }) => {
  await page.locator('#board-mode').selectOption('2'); // saved to this browser
  await page.evaluate(() => {
    const cfg = JSON.parse(localStorage.getItem('ironlog:config/main') || '{}');
    cfg.progNames = { A: 'Upper', B: 'Lower' };
    localStorage.setItem('ironlog:config/main', JSON.stringify(cfg));
  });
  await page.reload();
  const sw = page.locator('.weekbar').getByRole('group', { name: 'Program this week' });
  await expect(sw.locator('button').first()).toHaveAttribute('aria-label', 'A: Upper');
  await expect(sw.locator('button').nth(1)).toHaveAttribute('aria-label', 'B: Lower');
  await expect(sw.locator('button').first()).toHaveAttribute('title', 'Upper');
  await expect(sw.locator('button').first()).toHaveText('A'); // what is drawn is the letter; the name above starts with it
});

// The week bar: the week switcher at the left, the A / B switch level with it at the right end. There is no progress row (Progress shows the week).
for (const [name, width] of [['phone', 375], ['desktop', 1280]]) {
  test(`${name}: the A / B switch is at the right of the week switcher's row and there is no progress row`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.locator('#board-mode').selectOption('2');
    const box = async sel => page.locator(sel).first().boundingBox();
    const nav = await box('.weekbar .weeknav');
    const sw = await box('.weekbar .progswitch');
    expect(Math.abs((sw.y + sw.height / 2) - (nav.y + 22))).toBeLessThan(14); // level with the first row of the week switcher
    expect(sw.x).toBeGreaterThan(nav.x + nav.width - 1); // to its right, not wrapped under it
    expect(sw.x + sw.width).toBeLessThanOrEqual(width - 8);
    await expect(page.locator('.weekbar .progress')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test('in Mode 1 the week bar has no switch and no progress row', async ({ page }) => {
  await expect(page.locator('.weekbar .progswitch')).toHaveCount(0);
  await expect(page.locator('.weekbar .weeknav')).toBeVisible();
  await expect(page.locator('.weekbar .progress')).toHaveCount(0);
});

// Wide screens: one bordered card holds the week switcher, the mode menu and the body weight (row 1) and the sort, equipment and injury controls (row 2);
// the notices sit under it. A phone keeps the joined week and day card with the body weight under it.
test('desktop: week, mode and body weight share row 1 of one card, filters are row 2, notices are below', async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem('ironlog:hidelocal')); // the fixture hides the local-save tip; show it so the order below is checked
  await page.reload();
  for (const width of [701, 768, 1000, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const box = async sel => page.locator(sel).first().boundingBox();
    const card = await box('.wsec');
    const nav = await box('.wsec .weeknav');
    const mode = await box('.wsec #board-mode');
    const bw = await box('.wsec .bwrow');
    const filt = await box('.wsec .filterbar');
    const inj = await box('.wsec .injsw');
    for (const b of [nav, mode, bw, filt, inj]) { expect(b.x).toBeGreaterThanOrEqual(card.x); expect(b.x + b.width).toBeLessThanOrEqual(card.x + card.width + 1); expect(b.y + b.height).toBeLessThanOrEqual(card.y + card.height + 1); }
    expect(filt.y).toBeGreaterThanOrEqual(Math.max(nav.y + nav.height, mode.y + mode.height, bw.y + bw.height) - 1); // row 2 under row 1
    expect(inj.x + inj.width).toBeGreaterThan(card.x + card.width - 40); // the injury toggle at the right end of row 2
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  const box = async sel => page.locator(sel).first().boundingBox();
  const nav = await box('.wsec .weeknav'); const bw = await box('.wsec .bwrow'); const mode = await box('.wsec #board-mode');
  expect(bw.x).toBeGreaterThan(nav.x + nav.width); // the mode menu and body weight are at the right of the week switcher
  expect(mode.x).toBeLessThan(bw.x);
  await expect(page.locator('.bwrow')).toHaveCount(1); // drawn once
  await expect(page.locator('.bwrow .bwsub')).toBeHidden(); // the shorter label
  await expect(page.locator('.boardtabtop')).toHaveCount(0); // the Workout / Stretches row is gone
  const card = await box('.wsec'); const days = await box('.board');
  const tip = page.locator('.boardroot > .notice.tip');
  await expect(tip).toBeVisible();
  const t = await tip.boundingBox(); expect(t.y).toBeGreaterThanOrEqual(card.y + card.height - 1); expect(t.y + t.height).toBeLessThanOrEqual(days.y + 1); // under the card, above the day columns
  await page.locator('.wsec .bwrow input').fill('180');
  await page.locator('.wsec .bwrow').getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('.wsec .bwrow b')).toHaveText('180 lb');
  // the widest state (a saved weight) still fits inside the card at the narrowest desktop width
  await page.setViewportSize({ width: 701, height: 900 });
  const c2 = await box('.wsec'); const r2 = await box('.wsec .bwrow');
  expect(r2.x + r2.width).toBeLessThanOrEqual(c2.x + c2.width + 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('desktop: the old Stretches address opens the Board, which has the body weight', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/#/board/stretches');
  await expect(page.locator('.bwrow')).toHaveCount(1);
});

test('phone: the body weight sits in the joined week card, not next to the mode menu', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  await expect(page.locator('.wsec .bwrow')).toHaveCount(0);
  await expect(page.locator('.wsec')).toHaveCount(0); // the desktop card is not drawn
  await expect(page.locator('.wdc-caption #board-mode')).toHaveCount(1); // the mode menu is the line above the day tabs
  await expect(page.locator('.wdc .bwrow')).toHaveCount(1);
});

// The body weight is drawn in one of two places (in the week card above 700px, under the notices below), so the form's state lives above both:
// turning a phone to landscape in the middle of an edit must not lose what was typed or close the form.
test('turning the screen across 700px in the middle of a body weight entry keeps what was typed', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  await page.locator('.wdc .bwrow input').fill('181.5');
  await page.setViewportSize({ width: 1280, height: 900 }); // landscape: the row moves into the week card
  await expect(page.locator('.wsec .bwrow input')).toHaveValue('181.5');
  await page.setViewportSize({ width: 375, height: 812 }); // and back under the notices
  await expect(page.locator('.wdc .bwrow input')).toHaveValue('181.5');
});

test('turning the screen across 700px in the middle of editing a saved body weight keeps the form open', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  await page.locator('.wdc .bwrow input').fill('180');
  await page.locator('.wdc .bwrow').getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('.wdc .bwrow b')).toHaveText('180 lb');
  await page.locator('.wdc .bwrow').getByRole('button', { name: 'Edit' }).click();
  await page.locator('.wdc .bwrow input').fill('182');
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.locator('.wsec .bwrow input')).toHaveValue('182'); // still editing, number kept
  await page.locator('.wsec .bwrow').getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('.wsec .bwrow b')).toHaveText('182 lb');
});

test('the typed body weight does not carry over to another week', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.locator('.wsec .bwrow input').fill('190');
  await page.getByRole('button', { name: 'Next week' }).click();
  await expect(page.locator('.wsec .bwrow input')).toHaveValue('');
});
