// Retire proposed (brief merged-board part 2): a swipe on the Board changes the day and the stretch rows have no tick; mergedBoard.spec.js checks the stretch half writes nothing. Skipped, not deleted, until the owner says yes.
import { test, expect } from './fixtures.js';

// Swipe a stretch group card: right ticks the whole group, either way puts a done group back, left on an open one does nothing
// (skipping is per day). Synthetic touch events: a real finger is the real test.
const swipe = (page, selector, dx, dy = 0) => page.evaluate(({ selector, dx, dy }) => {
  const el = document.querySelector(selector);
  const r = el.getBoundingClientRect();
  const x0 = r.left + r.width * 0.5, y0 = r.top + r.height * 0.5;
  const mk = (type, x, y) => {
    const t = new Touch({ identifier: 1, target: el, clientX: x, clientY: y });
    return new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [t], targetTouches: type === 'touchend' ? [] : [t], changedTouches: [t] });
  };
  el.dispatchEvent(mk('touchstart', x0, y0));
  for (const k of [0.25, 0.5, 0.75, 1]) el.dispatchEvent(mk('touchmove', x0 + dx * k, y0 + dy * k));
  el.dispatchEvent(mk('touchend', x0 + dx, y0 + dy));
}, { selector, dx, dy });

const open = async page => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.getByRole('button', { name: 'Stretches', exact: true }).click().catch(() => page.getByText('Stretches', { exact: true }).first().click());
  await expect(page.locator('.col.sel article.card').first()).toBeVisible();
  const label = await page.locator('.col.sel article.card').first().getAttribute('aria-label');
  return `.col.sel article.card[aria-label="${label}"]`;
};
const weekDocs = page => page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('ironlog:stretchweeks/')));

// A stretch group used to tick on a swipe right (brief stretch-reference-list: nothing on the Stretches page is ticked any more). A swipe in any direction now does nothing and writes nothing.
test.skip('a swipe on a stretch group, either way, short or vertical, ticks nothing and writes nothing', async ({ page }) => {
  const sel = await open(page);
  const before = await weekDocs(page);
  await swipe(page, sel, 140);
  await swipe(page, sel, -140);
  await swipe(page, sel, 40);
  await swipe(page, sel, 20, 160);
  await expect(page.locator(sel)).not.toHaveClass(/done|skipped|swiping/);
  expect(await weekDocs(page)).toEqual(before);
});
