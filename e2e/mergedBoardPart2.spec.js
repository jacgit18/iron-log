import { test, expect } from './fixtures.js';

// Brief merged-board, part 2: the Workout | Stretches switch and the Stretches page are gone. What a unit test cannot catch (the address table is src/lib/route.test.ts):
// the three old addresses open the Board, the mode menu sits in the phone's filter row, Stretches to try is below the days, and the stored documents are read the same and left alone.
const WEEK = '2026-09-20'; // the week the fixtures' clock is in
const hash = page => page.evaluate(() => location.hash);
const stretchDocs = page => page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('ironlog:stretchweeks/') || k.startsWith('ironlog:stretches/')));

for (const addr of ['#/board', '#/board/stretches', '#/program/stretches']) {
  test(`${addr} opens the Board with no switch and the bar shows #/board/workout`, async ({ page }) => {
    await page.goto(`/${addr}`);
    await expect(page.locator('.boardroot')).toBeVisible();
    await expect.poll(() => hash(page)).toBe('#/board/workout');
    await expect(page.locator('#board-workout, #board-stretches, .boardtabtop')).toHaveCount(0);
    await expect(page.getByRole('button', { name: '+ New stretch' })).toHaveCount(0);
    await expect(page.locator('.strrow button.strname')).toHaveCount(0); // a stretch's name is plain text; editing is in Program
  });
}

test('phone: the mode menu is the last row of the filter row, and Mode 2 still adds the A / B switch', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  await expect(page.locator('.wdc-head .wdc-sort')).toBeVisible();
  await page.locator('.wdc-head #board-mode').selectOption('2');
  await expect(page.getByRole('group', { name: 'Program this week' })).toBeVisible();
});

test('Ideas to try (one section, no Stretches to try) is below the last Board day, and a stretch idea adds from a weekday sheet', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  const days = await page.locator('.board').boundingBox();
  const exp = await page.locator('section.experiments').boundingBox();
  expect(exp.y).toBeGreaterThanOrEqual(days.y + days.height - 1);
  await page.click('#ideas-tab-stretches');
  await page.click('#ideas-add');
  await page.fill('#sexp-name', 'Frog Stretch');
  await page.keyboard.press('Enter');
  await page.locator('section.experiments .expcard').getByRole('button', { name: 'Add Frog Stretch', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('group', { name: 'Day' })).toBeVisible(); // the weekday sheet replaces the old day select
});

test('old ticks, skips and extras are read as before and the stretch documents are left untouched by loading and folding', async ({ page }) => {
  await page.addInitScript(wk => localStorage.setItem(`ironlog:stretchweeks/${wk}`, JSON.stringify({ done: { '2:a': true }, skipped: { 2: true }, extra: [{ id: 'x1', n: 'Frog Stretch', day: 2 }] })), WEEK);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  await expect(page.locator('#col-3').getByText('Frog Stretch')).toBeVisible(); // the extra on Tuesday (weekday 2) shows
  await expect(page.locator('#col-3 .stretchday').first()).not.toContainText('Skipped'); // the old skip is ignored
  const before = await stretchDocs(page);
  await page.locator('#col-3 button.grphead').first().click();
  await page.goto('/#/board/stretches');
  await expect(page.locator('.boardroot')).toBeVisible();
  expect(await stretchDocs(page)).toEqual(before);
  expect(JSON.parse(before.find(([k]) => k.includes('stretchweeks'))[1]).done).toEqual({ '2:a': true });
});
