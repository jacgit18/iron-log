// Retire proposed (brief merged-board part 2): it checks the Stretches page week bar and day header, which are gone; the Board week card has its own specs. Skipped, not deleted, until the owner says yes.
import { test, expect } from './fixtures.js';

// The Stretches tab reuses the Board's `.weekbar` class. The Board's grid rules (WeekBar.css) must not reach it: on a phone the date is one line
// and stays inside the screen. The week arrows and the progress line are gone (brief stretch-reference-list); This week shows only on another week.
for (const w of [320, 375, 430]) {
  test.skip(`phone ${w}: the Stretches week bar keeps the date on one line, with no arrows`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 812 });
    await page.reload();
    await page.click('#board-stretches');
    const nav = page.locator('.weekbar .weeknav');
    await expect(nav).toBeVisible();
    await expect(page.locator('.weekbar [aria-label="Previous week"], .weekbar [aria-label="Next week"]')).toHaveCount(0);
    const m = await page.evaluate(() => {
      const h = document.querySelector('.weekbar .weeknav h2');
      return { lines: Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight)), navRight: document.querySelector('.weekbar .weeknav').getBoundingClientRect().right };
    });
    expect(m.lines, 'the date is one line').toBe(1);
    expect(m.navRight, 'the nav stays inside the viewport').toBeLessThanOrEqual(w);
  });
}

// The day header under the tabs has no date line and no count, and no Skip box.
test.skip('phone: the Stretches day header has no date line, no count and no Skip box', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  await page.click('#board-stretches');
  const col = page.locator('.col.sel');
  await expect(col.locator('.colhead h3')).toBeVisible();
  await expect(col.locator('.colhead .daydate')).toHaveCount(0);
  await expect(col.locator('.colhead .count')).toHaveCount(0);
  await expect(col.locator('.colhead .restchk')).toHaveCount(0);
});

// The Board's week bar grid must not leak to the Stretches bar (it reuses `.weekbar`), and the Board keeps its grid.
test.skip('desktop: the Board week row (in its card) is not the old grid, the Stretches week bar is not either', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  const display = (sel) => page.evaluate(s => getComputedStyle(document.querySelector(s)).display, sel);
  expect(await display('.boardroot .wsec > .weekbar')).toBe('flex'); // the Board's week card row (WeekSection.css)
  await page.click('#board-stretches');
  await expect(page.locator('.strroot > .swk')).toBeVisible();
  expect(await display('.strroot > .swk')).not.toBe('grid');
});

// Desktop: the week's dates and + New stretch are one bordered card (no arrows, no progress line); nothing overflows from 701 px up.
for (const w of [701, 768, 1000, 1280, 1440, 1920]) {
  test.skip(`desktop ${w}: the Stretches week row is one card with the dates and + New stretch, nothing overflows`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.reload();
    await page.click('#board-stretches');
    const card = page.locator('.strroot > .swk');
    await expect(card).toBeVisible();
    await expect(card.getByRole('button', { name: /Previous week|Next week/ })).toHaveCount(0);
    await expect(card.getByRole('status')).toHaveCount(0);
    await expect(card.locator('.swk-prog, .swk-bar')).toHaveCount(0);
    await expect(card.getByRole('button', { name: '+ New stretch' })).toBeVisible();
    await expect(page.locator('.strroot > .weekbar')).toHaveCount(0);
    const m = await page.evaluate(() => {
      const q = s => document.querySelector(s);
      const c = q('.strroot > .swk').getBoundingClientRect();
      const kids = ['.swk .weeknav', '#stretch-add'].map(s => q(s).getBoundingClientRect());
      const h = q('.swk .weeknav h2');
      const cs = getComputedStyle(q('.strroot > .swk'));
      return { c, kids, border: cs.borderTopWidth, lines: Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight)), scroll: document.documentElement.scrollWidth };
    });
    expect(m.border).toBe('1px');
    expect(m.lines, 'the date is one line').toBe(1);
    for (const r of m.kids) { expect(r.left).toBeGreaterThanOrEqual(m.c.left); expect(r.right).toBeLessThanOrEqual(m.c.right + 0.5); }
    expect(m.scroll, 'no horizontal page scroll').toBeLessThanOrEqual(w);
  });
}

// The phone keeps the joined card and has no desktop card or progress line.
test.skip('phone: no desktop week card on Stretches', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  await page.click('#board-stretches');
  await expect(page.locator('.strroot .wdc')).toBeVisible();
  await expect(page.locator('.strroot .swk')).toHaveCount(0);
});

// On a phone the week row sits in the joined card (`.wdc .weekbar`): the Board's grid must not reach it on the Board or on Stretches.
test.skip('phone: the week row in the card is not a grid on the Board or on Stretches', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  const display = (sel) => page.evaluate(s => getComputedStyle(document.querySelector(s)).display, sel);
  expect(await display('.boardroot .wdc .weekbar')).not.toBe('grid');
  await page.click('#board-stretches');
  await expect(page.locator('.strroot .wdc .weekbar')).toBeVisible();
  expect(await display('.strroot .wdc .weekbar')).not.toBe('grid');
});
