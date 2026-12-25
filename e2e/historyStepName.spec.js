import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';

// The exercise history table (Progress > Exercise charts > a lift) shows the progression step each entry was done on (brief history-step-name, ADR 158).
// The display rule is in src/lib/historyStep.test.ts; this checks the wiring and the layout: a Step column only on a lift with a stepped entry, text not markup,
// a phone entry card that fits, and the plain table on a desktop.
const LONG = 'Band-assisted pull-up with a very long step name to wrap'; // 56 characters; the stored limit is 60
const ENTRIES = [
  { id: 's1', d: '2026-09-01', w: 135, s: 3, r: 8, ph: 'hyp' },
  { id: 's2', d: '2026-09-08', w: 135, s: 3, r: 8, ph: 'hyp', stepName: 'Negative pull-up' },
  { id: 's3', d: '2026-09-15', w: 135, s: 3, r: 8, ph: 'hyp', stepName: LONG },
  { id: 's4', d: '2026-09-18', w: 135, s: 3, r: 8, ph: 'hyp', stepName: '<b>Pull-up</b>' },
];
const seed = (page, id, entries) => page.addInitScript(([k, list]) => { localStorage.setItem('ironlog:logs/' + k, JSON.stringify({ schema: 1, entries: list })); }, [id, entries]);
const openDetail = async (page, n) => {
  await page.goto('/');
  await page.click('#tab-progress');
  const charts = page.getByRole('button', { name: 'Exercise charts' }); // Progress is one page from 1280 px, with the lift cards already on it
  const cards = page.locator('button.pcard');
  await charts.or(cards.first()).first().waitFor();
  if (await charts.count()) await charts.click();
  await page.locator('button.pcard').nth(n).click();
  await expect(page.locator('.sheet table.hist tbody tr').first()).toBeVisible();
};

for (const [name, width] of [['phone', 390], ['desktop', 1440]]) {
  test(`${name}: a lift with stepped entries shows each entry's step, blank where it has none, and shows markup as text`, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 700 ? 844 : 1000 });
    await seed(page, 'hack', ENTRIES);
    await openDetail(page, 0);
    const rows = page.locator('.sheet table.hist tbody tr'); // newest first
    await expect(rows).toHaveCount(4);
    await expect(rows.nth(0).locator('td.c-step')).toHaveText('<b>Pull-up</b>');
    await expect(rows.nth(1).locator('td.c-step')).toHaveText(LONG);
    await expect(rows.nth(2).locator('td.c-step')).toHaveText('Negative pull-up');
    await expect(rows.nth(3).locator('td.c-step')).toHaveText('');
    await expect(page.locator('.sheet table.hist th.c-step')).toHaveText('Step');
    await expect(rows.nth(0).locator('td.c-step b')).toHaveCount(0);
    const m = await page.evaluate(() => { const s = document.querySelector('.sheet'); const r = s.getBoundingClientRect(); return { fit: s.scrollWidth <= s.clientWidth, over: Math.max(...[...s.querySelectorAll('table.hist button')].map(b => b.getBoundingClientRect().right - r.right)) }; });
    expect(m.fit).toBe(true);
    expect(m.over).toBeLessThanOrEqual(0);
  });
}

test('phone: the step sits on the second line of the entry card, before the phase', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page, 'hack', ENTRIES);
  await openDetail(page, 0);
  const row = page.locator('.sheet table.hist tbody tr').nth(2);
  const [date, step, phase] = await Promise.all(['c-date', 'c-step', 'c-ph'].map(c => row.locator('td.' + c).evaluate(el => { const r = el.getBoundingClientRect(); return { top: r.top, left: r.left }; })));
  expect(step.top).toBeGreaterThan(date.top);
  expect(Math.abs(step.top - phase.top)).toBeLessThan(6);
  expect(step.left).toBeLessThan(phase.left);
  await expect(page.locator('.sheet table.hist tbody tr').nth(3).locator('td.c-step')).toBeHidden(); // an unstepped entry adds no empty item or gap
});

test('a lift with no stepped entry keeps today\'s table: no Step column, no empty cell', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await seed(page, 'hack', ENTRIES.slice(0, 1).concat([{ id: 's9', d: '2026-09-10', w: 140, s: 3, r: 8, ph: 'hyp', stepName: '   ' }]));
  await openDetail(page, 0);
  await expect(page.locator('.sheet table.hist th')).toHaveCount(6);
  await expect(page.locator('.sheet table.hist td.c-step')).toHaveCount(0);
});

test('the Detail sheet with a Step column has no accessibility violations on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page, 'hack', ENTRIES);
  await openDetail(page, 0);
  const r = await new AxeBuilder({ page }).include('.sheet').analyze();
  expect(r.violations).toEqual([]);
});
