import { test, expect } from './fixtures.js';

// Progress, Weight goals as thin rows (brief progress-goals-and-tips-cleanup, part 1). The open/reached split is unit tested in src/lib/goalRows.test.ts;
// these cover what a node test cannot: the row height, tap to open, the Reached fold and the Undo after a Remove.
const ids = Array.from({ length: 14 }, (_, i) => `c:t${i + 1}`);
const REACHED = ids.slice(0, 3); // a set at the goal weight: all their goals are reached
const seed = page => page.addInitScript(([ids, reached]) => {
  if (localStorage.getItem('ironlog:seeded-goals')) return; // only on the first load, so a reload keeps what the test did
  localStorage.setItem('ironlog:seeded-goals', '1');
  const ex = {}; const liftGoals = {};
  ids.forEach((id, i) => { ex[id] = { n: `Test Lift ${String(i + 1).padStart(2, '0')}` }; liftGoals[id] = { any: { w: 200 + i } }; });
  liftGoals[ids[3]].hyp = { w: 150 }; // two goals on one exercise
  liftGoals[ids[0]].hyp = { w: 100 }; liftGoals[ids[1]].hyp = { w: 100 }; liftGoals[ids[2]].hyp = { w: 100 };
  localStorage.setItem('ironlog:config/main', JSON.stringify({ ex, liftGoals }));
  reached.forEach((id, i) => localStorage.setItem(`ironlog:logs/${id}`, JSON.stringify({ schema: 1, entries: [{ id: 's' + i, d: '2026-09-21', w: 400, s: 3, r: 5, ph: 'hyp' }] })));
}, [ids, REACHED]);
const panel = page => page.locator('.goalspanel');
const open = async page => { await page.goto('/#/progress/goals'); await page.reload(); await panel(page).waitFor(); };

for (const [label, width] of [['phone', 390], ['desktop', 1440]]) {
  test(`${label}: 14 exercises are thin rows, three reached sit in a closed fold`, async ({ page }) => {
    await seed(page);
    await page.setViewportSize({ width, height: 900 });
    await open(page);
    const rows = panel(page).locator('.goalrow');
    await expect(rows).toHaveCount(14);
    await expect(panel(page).locator('.gr-fold > .goalrow')).toHaveCount(3);
    await expect(panel(page).locator('.gr-fold')).not.toHaveAttribute('open', '');
    await expect(panel(page).getByText('Reached (3)')).toBeVisible();
    const h = await panel(page).locator('.gr-head').first().evaluate(el => el.getBoundingClientRect().height);
    expect(h).toBeGreaterThanOrEqual(48);
    expect(h).toBeLessThanOrEqual(56);
    const all = await panel(page).locator('.goalrow > .gr-head:visible').evaluateAll(els => els.map(el => el.getBoundingClientRect().height));
    expect(all).toHaveLength(11);
    expect(Math.max(...all)).toBeLessThanOrEqual(56);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  });
}

test('tapping a row opens its goals with Change, Remove and Add a phase goal; tapping again closes it', async ({ page }) => {
  await seed(page);
  await open(page);
  const row = panel(page).locator('.goalrow', { hasText: 'Test Lift 04' });
  const head = row.locator('.gr-head');
  await expect(head).toHaveAttribute('aria-expanded', 'false');
  await expect(head).toContainText('2 goals');
  await expect(row.getByRole('button', { name: 'Add a phase goal' })).toBeHidden();
  await head.click();
  await expect(head).toHaveAttribute('aria-expanded', 'true');
  await expect(row.getByRole('button', { name: 'Change Any phase goal' })).toBeVisible();
  await expect(row.getByRole('button', { name: 'Remove Hypertrophy goal' })).toBeVisible();
  await expect(row.getByRole('button', { name: 'Add a phase goal' })).toBeVisible();
  await head.click();
  await expect(head).toHaveAttribute('aria-expanded', 'false');
  await expect(row.getByRole('button', { name: 'Add a phase goal' })).toBeHidden();
});

test('Remove still asks twice, the row stays for Undo, and the fold opens to its rows', async ({ page }) => {
  await seed(page);
  await open(page);
  const row = panel(page).locator('.goalrow', { hasText: 'Test Lift 05' });
  await row.locator('.gr-head').click();
  const remove = row.getByRole('button', { name: 'Remove Any phase goal', exact: true });
  await remove.click();
  await expect(row.getByRole('button', { name: 'Tap again to remove' })).toBeVisible(); // one tap only arms it
  await expect(row.locator('.goalitem')).toHaveCount(1);
  await row.getByRole('button', { name: 'Tap again to remove' }).click();
  await expect(panel(page).getByRole('button', { name: 'Undo' })).toBeVisible();
  await panel(page).getByRole('button', { name: 'Undo' }).click();
  await expect(row.locator('.goalitem')).toHaveCount(1);

  await panel(page).getByText('Reached (3)').click();
  await expect(panel(page).locator('.gr-fold > .goalrow').first().locator('.gr-head')).toBeVisible();
});

test('removing the last goal of a reached row keeps its Undo notice (the row stays in the fold)', async ({ page }) => {
  await seed(page);
  await open(page);
  await panel(page).getByText('Reached (3)').click();
  const row = panel(page).locator('.gr-fold > .goalrow', { hasText: 'Test Lift 01' });
  await row.locator('.gr-head').click();
  for (const name of ['Remove Any phase goal', 'Remove Hypertrophy goal']) {
    await row.getByRole('button', { name, exact: true }).click();
    await row.getByRole('button', { name: 'Tap again to remove' }).click();
  }
  await expect(panel(page).getByRole('button', { name: 'Undo' })).toBeVisible();
});
