import { test, expect } from './fixtures.js';
import { openDayCol, openNutrition, todayCol } from './nutritionBoardHelpers.js';

// Brief quick-water-supplement-log: one-tap water chips on the Hydration card and Take all per time of day in Supplements, each with an Undo notice.
// The rules (chip list, Take all label and ids, Undo check) are node tests (quickWater.test.ts, quickSupp.test.ts); this covers the wiring. The fixed clock is Thursday 2026-09-24.
const TODAY = '2026-09-24';
const seed = (page, { taken = {}, water = {} } = {}) => page.evaluate(([t, w]) => localStorage.setItem('ironlog:supplements/main', JSON.stringify({
  waterGoal: 64, waterMode: 'fixed', water: w, boost: {}, taken: t,
  items: [{ id: 'm1', n: 'Vitamin D', slot: 'morning' }, { id: 'm2', n: 'Magnesium', slot: 'morning' }, { id: 'n1', n: 'Zinc', slot: 'night' }],
})), [taken, water]);
const boot = async (page, opts) => { await openNutrition(page); await seed(page, opts); await page.reload(); await openNutrition(page); };
const chip = (col, name) => col.getByRole('group', { name: /^Quick water/ }).getByRole('button', { name });
const takeAll = (col, slot) => col.getByRole('button', { name: new RegExp(`(Take all|Undo all).*${slot}$`) });
const water = page => page.evaluate(d => JSON.parse(localStorage.getItem('ironlog:supplements/main') || '{}').water?.[d] ?? [], TODAY);
const takenIds = page => page.evaluate(d => Object.keys(JSON.parse(localStorage.getItem('ironlog:supplements/main') || '{}').taken?.[d] ?? {}).sort(), TODAY);

test('a water chip logs the drink in one tap, the text updates and Undo takes back that drink', async ({ page }) => {
  await boot(page);
  const col = todayCol(page);
  await expect(col.locator('.nb-hstatus')).toHaveText('64 oz to go');
  await expect(col.locator('.ql-chip').first()).toHaveText('+16 oz your usual');
  await chip(col, /^\+16 oz your usual/).click();
  await expect(col.locator('.nb-hstatus')).toHaveText('48 oz to go');
  await expect(page.getByText('Added 16 oz of water.')).toBeVisible();
  await chip(col, /^\+8 oz/).click();
  await expect(col.locator('.nb-hstatus')).toHaveText('40 oz to go');
  await expect(page.getByText('Added 8 oz of water.')).toBeVisible(); // the second action replaces the first notice
  await expect(page.getByText('Added 16 oz of water.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(col.locator('.nb-hstatus')).toHaveText('48 oz to go');
  expect(await water(page)).toEqual([16]);
});

test('the last size used is the usual chip the next time the board opens, and Other opens the drink sheet', async ({ page }) => {
  await boot(page);
  await chip(todayCol(page), /^\+24 oz/).click();
  await expect(todayCol(page).locator('.ql-chip').first()).toHaveText('+16 oz your usual'); // the order holds until the board is opened again
  await page.reload(); await openNutrition(page);
  await expect(todayCol(page).locator('.ql-chip').first()).toHaveText('+24 oz your usual');
  await chip(todayCol(page), /^Other/).click();
  await expect(page.getByRole('dialog')).toContainText('Add a drink');
});

test('a day ahead has no water chips, but Take all still works there; a past day keeps its fold', async ({ page }) => {
  await boot(page);
  const ahead = page.locator('.nb-col[data-day="2026-09-25"]');
  await expect(ahead).toBeVisible();
  await expect(ahead.locator('.ql-chip')).toHaveCount(0);
  await expect(ahead.locator('.ql-now')).toHaveCount(0);
  await takeAll(ahead, 'Morning').click();
  await expect(takeAll(ahead, 'Morning')).toHaveText('Undo all');
  await openDayCol(page, '2026-09-23');
  const past = page.locator('.nb-col[data-day="2026-09-23"]'); // Wednesday: its supplements stay one folded line, so Take all is not drawn until it is opened
  await expect(past.locator('.nb-fold')).toHaveAttribute('aria-expanded', 'false');
  await expect(past.locator('.ql-all:visible')).toHaveCount(0);
});

test('Take all ticks the untaken items of a time, reads Undo all, and the notice Undo reverses only that', async ({ page }) => {
  await boot(page, { taken: { [TODAY]: { m1: true } } });
  const col = todayCol(page);
  await expect(takeAll(col, 'Morning')).toHaveText('Take all (1)'); // only the untaken one counts
  await takeAll(col, 'Morning').click();
  await expect(takeAll(col, 'Morning')).toHaveText('Undo all');
  expect(await takenIds(page)).toEqual(['m1', 'm2']);
  await expect(page.getByText('Took 1 supplement (Morning).')).toBeVisible();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  expect(await takenIds(page)).toEqual(['m1']);
  await expect(takeAll(col, 'Morning')).toHaveText('Take all (1)');
  await takeAll(col, 'Night').click();
  await takeAll(col, 'Night').click(); // Undo all
  expect(await takenIds(page)).toEqual(['m1']);
});

test('the Now tag shows on today only, on one time of day, and the new targets are 44 px', async ({ page }) => {
  await boot(page);
  await expect(todayCol(page).locator('.ql-now')).toHaveCount(1);
  await expect(page.locator('.nb-col:not(.today) .ql-now')).toHaveCount(0);
  for (const b of await todayCol(page).locator('.ql-chip, .ql-all').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
});

test('a chip tap leaves the page where it is: the Undo notice does not take focus', async ({ page }) => {
  await boot(page);
  await chip(todayCol(page), /^\+16 oz your usual/).click();
  await expect(page.getByText('Added 16 oz of water.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).not.toBeFocused();
});

test('the Undo notice sits in the same day column as the tap, for a chip and for Take all', async ({ page }) => {
  await boot(page);
  const col = todayCol(page);
  await chip(col, /^\+8 oz/).click();
  await expect(col.getByText('Added 8 oz of water.')).toBeVisible();
  await takeAll(col, 'Night').click();
  await expect(col.getByText('Took 1 supplement (Night).')).toBeVisible();
  await expect(col.getByText('Added 8 oz of water.')).toHaveCount(0); // one Undo at a time: the second action replaces the first, whichever section it came from
  await col.getByRole('button', { name: 'Undo', exact: true }).click();
  expect(await takenIds(page)).toEqual([]);
});

test('a Take all notice and its expiry move nothing: the water chips and the card keep their place', async ({ page }) => {
  await boot(page);
  const col = todayCol(page);
  const first = col.locator('.ql-chip').first();
  const offset = async () => (await first.boundingBox()).y - (await col.boundingBox()).y; // the page scrolls to the tapped button, so measure inside the column
  const height = async () => (await col.boundingBox()).height;
  const before = [await offset(), await height()];
  await takeAll(col, 'Night').click();
  await expect(col.getByText('Took 1 supplement (Night).')).toBeVisible();
  expect([await offset(), await height()]).toEqual(before);
  await col.getByRole('button', { name: 'Dismiss' }).click(); // what expiry does
  await expect(col.getByText('Took 1 supplement (Night).')).toHaveCount(0);
  expect([await offset(), await height()]).toEqual(before);
});

// Where each tap target sits inside the day column, so a scroll cannot fake a move.
const spots = col => col.evaluate(c => {
  const top = c.getBoundingClientRect().top;
  const at = sel => { const e = c.querySelector(sel); return e ? Math.round((e.getBoundingClientRect().top - top) * 10) / 10 : null; };
  return { chip: at('.ql-chip'), drink: at('.nb-drink'), all: at('.ql-all'), height: Math.round(c.getBoundingClientRect().height * 10) / 10 };
});

test('a notice appearing, being replaced or going away moves no chip, Take all or + Drink button', async ({ page }) => {
  await boot(page);
  const col = todayCol(page);
  const before = await spots(col);
  await takeAll(col, 'Morning').click();
  await expect(col.getByText(/^Took /)).toBeVisible();
  expect(await spots(col)).toEqual(before);
  await chip(col, /^\+8 oz/).click();
  await expect(col.getByText('Added 8 oz of water.')).toBeVisible();
  expect(await spots(col)).toEqual(before);
  await col.getByRole('button', { name: 'Dismiss', exact: true }).click();
  await expect(col.locator('.removednote')).toHaveCount(0);
  expect(await spots(col)).toEqual(before);
});

test('in the seven day columns the notice, with Undo and Dismiss, fits its column without overflow or overlap', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await boot(page);
  await expect(page.locator('.nb-col')).toHaveCount(7);
  const col = todayCol(page);
  for (const act of [() => takeAll(col, 'Morning').click(), () => chip(col, /^\+8 oz/).click()]) {
    await act();
    const note = col.locator('.removednote');
    await expect(note).toBeVisible();
    const g = await note.evaluate(n => {
      const c = n.closest('.nb-col').getBoundingClientRect(), r = n.getBoundingClientRect();
      const b = [...n.querySelectorAll('button')].map(x => x.getBoundingClientRect());
      return { inside: r.left >= c.left - 0.5 && r.right <= c.right + 0.5, noScroll: n.scrollWidth <= n.clientWidth && n.closest('.nb-col').scrollWidth <= n.closest('.nb-col').clientWidth + 1, buttons: b.length, apart: b.every((x, i) => b.every((y, j) => i === j || x.right <= y.left || y.right <= x.left || x.bottom <= y.top || y.bottom <= x.top)), inCol: b.every(x => x.left >= c.left - 0.5 && x.right <= c.right + 0.5) };
    });
    expect(g).toEqual({ inside: true, noScroll: true, buttons: 2, apart: true, inCol: true });
  }
});
