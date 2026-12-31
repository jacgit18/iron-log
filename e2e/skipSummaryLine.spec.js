import { test, expect } from './fixtures.js';

// Progress > Exercises: a card shows one muted "Skipped N of the last M weeks" line when its exercise was skipped in 2 or more of the last 8 weeks (brief skip-summary-line).
// The fixed clock is Thu 2026-09-24, so this week starts Sun 2026-09-20; the window reaches back to Sun 2026-08-02.
const seed = (page, skipWeeks) => page.addInitScript(weeks => {
  if (localStorage.getItem('ironlog:seeded')) return;
  localStorage.setItem('ironlog:seeded', '1');
  const real = { id: 'r1', d: '2026-07-01', wk: '2026-06-28', w: 100, s: 3, r: 8, ph: 'hyp' };
  const skips = weeks.map((wk, i) => ({ id: `s${i}`, d: wk, wk, auto: true, n: 'Skipped' }));
  localStorage.setItem('ironlog:logs/hack', JSON.stringify({ entries: [real, ...skips] }));
}, skipWeeks);
const card = page => page.locator('.pcard', { has: page.getByRole('heading', { name: 'Hack Squat' }) });
const open = async page => { await page.goto('/#/progress/lifts'); await page.reload(); await expect(card(page)).toBeVisible(); };

test('two skipped weeks show one summary line and leave Last and Sessions alone', async ({ page }) => {
  await seed(page, ['2026-09-20', '2026-09-06']);
  await open(page);
  await expect(card(page).locator('.note', { hasText: 'Skipped 2 of the last 8 weeks' })).toHaveCount(1);
  await expect(card(page).locator('.pstats')).toContainText('Sessions 1'); // the skip marks are not sessions
});

test('one skipped week shows no line', async ({ page }) => {
  await seed(page, ['2026-09-13']);
  await open(page);
  await expect(card(page).locator('.pstats')).toContainText('Sessions 1'); // the card is drawn with its stats, so the missing line is not a missing card
  await expect(card(page)).not.toContainText('Skipped');
});

test('several skips in one week count as one week', async ({ page }) => {
  await seed(page, ['2026-09-13', '2026-09-13', '2026-09-13']);
  await open(page);
  await expect(card(page).locator('.pstats')).toContainText('Sessions 1'); // the card is drawn with its stats, so the missing line is not a missing card
  await expect(card(page)).not.toContainText('Skipped');
});

test('a skip older than the eight-week window is not counted', async ({ page }) => {
  await seed(page, ['2026-07-26', '2026-09-13']); // 2026-07-26 is nine weeks back
  await open(page);
  await expect(card(page).locator('.pstats')).toContainText('Sessions 1'); // the card is drawn with its stats, so the missing line is not a missing card
  await expect(card(page)).not.toContainText('Skipped');
});
