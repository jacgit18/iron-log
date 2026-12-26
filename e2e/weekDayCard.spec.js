import { test, expect } from './fixtures.js';
import { box, openNutrition } from './nutritionBoardHelpers.js';

// The phone's week and day selectors are one underlined card (brief week-day-joined-tabs). A unit test cannot catch where it sits, that it stays pinned, or that nothing scrolls sideways.
// The card is pinned by `position: sticky`; an ancestor with its own overflow would stop that, so check the chain on every screen that draws the card.
const pinnable = page => page.locator('.wdc').first().evaluate(e => {
  const blockers = []; for (let n = e.parentElement; n && n !== document.documentElement; n = n.parentElement) { const o = getComputedStyle(n).overflow; if (o !== 'visible') blockers.push(`${n.className || n.tagName}: ${o}`); }
  return { position: getComputedStyle(e).position, blockers };
});
const noSideScroll = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

for (const w of [320, 375, 430]) {
  test(`phone ${w}: the Board card holds the filter row, the week row, D1 to D7 and Body weight, and it stays pinned`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 812 });
    await page.reload();
    await expect(page.locator('.col.sel article.card').first()).toBeVisible();
    await expect(page.locator('.boardroot > .weekbar')).toHaveCount(0); // no separate week bar above
    await expect(page.locator('.wdc .weeknav')).toBeVisible();
    await expect(page.locator('.wdc-tabs [role="tab"]')).toHaveCount(7);
    const card = await box(page, '.wdc'), head = await box(page, '.wdc-head'), bw = await box(page, '.wdc .bwrow'); // brief board-card-filters-weight: both sit inside the card
    expect(head.y).toBeGreaterThanOrEqual(card.y - 1);
    expect(bw.b).toBeLessThanOrEqual(card.b + 1);
    await expect(page.locator('.boardroot > .bwrow')).toHaveCount(0);
    expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
    await page.evaluate(() => window.scrollTo(0, 900)); // past the card, whatever notices sit above it
    const pinned = await box(page, '.wdc');
    expect(pinned.y).toBeLessThan(2);
    await expect(page.locator('.wdc-tabs [role="tab"][aria-selected="true"]')).toBeInViewport();
  });
}

test('phone: the day tabs move with the arrow keys, Home and End, and a tab name starts with its visible text', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  const tabs = page.locator('.wdc-tabs [role="tab"]');
  await tabs.nth(1).click();
  await page.evaluate(() => window.scrollTo(0, 300));
  await page.keyboard.press('ArrowRight');
  await expect(tabs.nth(2)).toHaveAttribute('aria-selected', 'true');
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100); // a key moves the day, a tap also returns to the top, a key does not
  await expect(tabs.nth(2)).toBeFocused();
  await page.keyboard.press('End');
  await expect(tabs.nth(6)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowRight'); // wraps
  await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Home');
  await expect(tabs.nth(0)).toBeFocused();
  for (const t of await tabs.all()) {
    const [name, text] = await Promise.all([t.getAttribute('aria-label'), t.evaluate(e => e.textContent.trim().replace(/\s+/g, ' '))]);
    expect(name.startsWith(text.split(' ')[0])).toBe(true);
    expect((await t.boundingBox()).height).toBeGreaterThanOrEqual(43.5);
  }
});

// Retire proposed (brief merged-board part 2): the Stretches card is gone with the Stretches page. Skipped, not deleted, until the owner says yes.
test.skip('phone: the Stretches card has Sun to Sat with counts, no progress line, and the week row on one line', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  await page.click('#board-stretches');
  const tabs = page.locator('.wdc-tabs [role="tab"]');
  await expect(tabs).toHaveCount(7);
  await expect(tabs.first().locator('b')).toHaveText('Sun');
  await expect(tabs.last().locator('b')).toHaveText('Sat');
  await expect(page.locator('.strroot .progress')).toHaveCount(0);
  const h = await page.locator('.wdc .weeknav h2').evaluate(e => e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight));
  expect(Math.round(h)).toBe(1);
  expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
  expect(await pinnable(page)).toEqual({ position: 'sticky', blockers: [] });
});

test('phone: Nutrition has the week row and seven tabs in one card, Manage at the right end of its row', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openNutrition(page);
  await expect(page.locator('.wdc-tabs [role="tab"]')).toHaveCount(7);
  const m = await box(page, '#nb-manage'), c = await box(page, '.wdc');
  expect(m.x + m.w).toBeGreaterThan(c.x + c.w - 12); // right end of the card
  expect(await pinnable(page)).toEqual({ position: 'sticky', blockers: [] });
});

test('above 700 px the Board keeps its own desktop week card; Nutrition draws the card with day tabs up to 1439 px and without them from 1440 px', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  await expect(page.locator('.boardroot > .wsec > .weekbar')).toBeVisible(); // the desktop week card (boardSwitch.spec.js), not the joined phone card
  await expect(page.locator('.wdc')).toHaveCount(0);
  await openNutrition(page);
  await expect(page.locator('.wdc .wdc-tabs [role="tab"]')).toHaveCount(7);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator('.wdc .wdc-tabs')).toHaveCount(0); // the seven columns are the day control (brief week-day-joined-tabs: the card stays, without tabs)
  await expect(page.locator('.wdc .nb-weeksw')).toBeVisible();
});

// The local-mode tip is the notice these two tests look at: the fixture hides it, so the test shows it again before the page loads.
const showTip = page => page.addInitScript(() => localStorage.removeItem('ironlog:hidelocal'));
const TIP = '.boardroot > .notice.tip';
for (const [name, width, height, order] of [
  ['phone: the tip sits under the card (filter row and Body weight are inside it)', 375, 812, ['.wdc', TIP]],
  ['desktop: the tip sits under the week card (its filter row is inside it), above the day columns', 1280, 900, ['.wsec', TIP, '.board']],
]) {
  test(name, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await showTip(page);
    await page.reload();
    await expect(page.locator(TIP)).toBeVisible();
    const boxes = [];
    for (const sel of order) boxes.push(await box(page, sel));
    boxes.slice(1).forEach((b, k) => expect(boxes[k].b, `${order[k]} ends above ${order[k + 1]}`).toBeLessThanOrEqual(b.y + 1));
  });
}

// Retire proposed (brief merged-board part 2): the Stretches tabs are gone; the Board's tabs are covered above. Skipped until the owner says yes.
test.skip('phone: a key move on the Stretches tabs leaves the page where it was', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  await page.click('#board-stretches');
  const tabs = page.locator('.wdc-tabs [role="tab"]');
  await tabs.nth(1).click();
  await page.evaluate(() => window.scrollTo(0, 300));
  await page.keyboard.press('ArrowRight');
  await expect(tabs.nth(2)).toHaveAttribute('aria-selected', 'true');
  await expect(tabs.nth(2)).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
});
