import { test, expect } from './fixtures.js';

// The goals page is a drill-in of the hub, which is what a window under 1280px shows.
test.use({ viewport: { width: 1100, height: 900 } });

// Progress, Weight goals: a goal on any exercise, including one with no logged set (the status maths is tested in src/lib/liftGoal.test.js).
// These cover the wiring: the picker, the goal form, the row, a later log, Remove with Undo, and a goal set from the exercise sheet.
const panel = page => page.locator('.goalspanel');
// Weight goals rows are on the Progress page; the full goals page (the old panel) opens from Manage goals.
// A reload on the goals page reopens it (screen addresses, #/progress/goals), so the button is only there when the hub is showing.
// A row is one thin line until tapped; a goal just saved opens its row (GoalsPanel.tsx), a reload closes them all.
const openRow = async (page, name) => { const head = panel(page).locator('.goalrow', { hasText: name }).locator('.gr-head'); if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click(); };
const goals = async page => {
  await page.click('#tab-progress');
  const manage = page.getByRole('button', { name: 'Manage goals' });
  await manage.or(panel(page)).first().waitFor();
  if (await manage.isVisible()) await manage.click();
};

test('a goal on an exercise with no log shows in Weight goals, fills in once a set is logged, and Remove has Undo', async ({ page }) => {
  await page.goto('/');
  await goals(page);
  await expect(panel(page)).toContainText('even one you have not logged yet');
  await panel(page).getByRole('button', { name: 'New exercise goal' }).click();
  await panel(page).getByRole('combobox', { name: 'Exercise' }).fill('Hack Squat');
  await panel(page).getByRole('option', { name: /Hack Squat/ }).first().click();
  await panel(page).getByLabel('Goal (lb)').fill('225');
  await panel(page).getByRole('button', { name: 'Save goal' }).click();
  const row = panel(page).locator('.goalrow');
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('Hack Squat');
  await expect(row).toContainText('Any phase: 225 lb');
  await expect(row).toContainText('Log a set');

  await page.evaluate(() => localStorage.setItem('ironlog:logs/hack', JSON.stringify({ schema: 1, entries: [{ id: 's1', d: '2026-09-21', w: 135, s: 3, r: 8, ph: 'hyp' }] })));
  await page.reload();
  await goals(page);
  await expect(panel(page).locator('.goalrow')).toContainText('135 lb');

  await openRow(page, 'Hack Squat');
  await panel(page).getByRole('button', { name: 'Remove Any phase goal', exact: true }).dblclick();
  await expect(panel(page).locator('.goalrow .goalitem')).toHaveCount(0);
  await panel(page).getByRole('button', { name: 'Undo' }).click();
  await expect(panel(page).locator('.goalrow .goalitem')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
});

test('cancel leaves no goal; a goal already set from the exercise sheet is listed too', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('ironlog:logs/hack', JSON.stringify({ schema: 1, entries: [{ id: 's1', d: '2026-09-21', w: 135, s: 3, r: 8, ph: 'hyp' }] }));
  });
  await page.goto('/');
  await goals(page);
  await panel(page).getByRole('button', { name: 'New exercise goal' }).click();
  await panel(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(panel(page).locator('.goalrow')).toHaveCount(0);

  await page.locator('.hubback').getByRole('button', { name: 'Progress' }).click();
  await page.locator('.mlrow', { hasText: 'Hack Squat' }).click();
  await page.getByRole('dialog').locator('.bwgoal').getByRole('button', { name: 'Set a goal' }).click();
  await page.getByRole('dialog').locator('.bwgoal').getByLabel('Goal (lb)').fill('315');
  await page.getByRole('dialog').locator('.bwgoal').getByRole('button', { name: 'Save goal' }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.mlists .mlrow', { hasText: '315 lb' })).toBeVisible();
  await page.getByRole('button', { name: 'Manage goals' }).click();
  await expect(panel(page).locator('.goalrow')).toContainText('315 lb');
});

// A goal that scales with body weight (the maths is tested in src/lib/liftGoal.test.js): the switch, the 375 lb target, and the disabled switch with no body weight.
test('the scale switch is off with no body weight logged, and a scaled goal shows the raised target', async ({ page }) => {
  await page.goto('/');
  await goals(page);
  await panel(page).getByRole('button', { name: 'New exercise goal' }).click();
  await panel(page).getByRole('combobox', { name: 'Exercise' }).fill('Hack Squat');
  await panel(page).getByRole('option', { name: /Hack Squat/ }).first().click();
  await expect(panel(page).getByLabel('Scale with my body weight')).toBeDisabled();
  await expect(panel(page)).toContainText('Log your body weight first');
});

test('300 lb set at 120 lb body weight shows 375 lb after a 150 lb weigh-in, and keeps it when weight drops', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('ironlog:body/main')) localStorage.setItem('ironlog:body/main', JSON.stringify({ entries: [{ wk: '2026-09-06', d: '2026-09-07', w: 120 }] })); // only on the first load
  });
  await page.goto('/');
  await goals(page);
  await panel(page).getByRole('button', { name: 'New exercise goal' }).click();
  await panel(page).getByRole('combobox', { name: 'Exercise' }).fill('Hack Squat');
  await panel(page).getByRole('option', { name: /Hack Squat/ }).first().click();
  await panel(page).getByLabel('Goal (lb)').fill('300');
  await panel(page).getByLabel('Scale with my body weight').check();
  await panel(page).getByRole('button', { name: 'Save goal' }).click();
  const row = panel(page).locator('.goalrow');
  await expect(row).toContainText('Any phase: 300 lb');
  await expect(row).toContainText('Scales with your body weight: 300 lb at 120 lb body weight.');

  const setBody = ws => page.evaluate(w => localStorage.setItem('ironlog:body/main', JSON.stringify({ entries: w.map(([wk, d, x]) => ({ wk, d, w: x })) })), ws);
  await setBody([['2026-09-06', '2026-09-07', 120], ['2026-09-13', '2026-09-14', 150]]);
  await page.reload(); await goals(page);
  await expect(panel(page).locator('.goalrow')).toContainText('Any phase: 375 lb');
  await setBody([['2026-09-06', '2026-09-07', 120], ['2026-09-13', '2026-09-14', 150], ['2026-09-20', '2026-09-21', 135]]);
  await page.reload(); await goals(page);
  await expect(panel(page).locator('.goalrow')).toContainText('Any phase: 375 lb');

  // Unticking the switch keeps the 375 lb shown, not the 300 lb base.
  await openRow(page, 'Hack Squat');
  await panel(page).getByRole('button', { name: 'Change Any phase goal' }).click();
  await panel(page).getByLabel('Scale with my body weight').uncheck();
  await expect(panel(page).getByLabel('Goal (lb)')).toHaveValue('375');
  await panel(page).getByRole('button', { name: 'Save goal' }).click();
  await expect(panel(page).locator('.goalrow')).toContainText('Any phase: 375 lb');
  await expect(panel(page).locator('.goalrow')).not.toContainText('Scales with');
});

test('the multiplier starts at 1.5 for an upper body lift and 2.5 for lower, fills the goal, and follows an edit either way', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('ironlog:body/main')) localStorage.setItem('ironlog:body/main', JSON.stringify({ entries: [{ wk: '2026-09-06', d: '2026-09-07', w: 120 }] }));
  });
  await page.goto('/');
  await goals(page);
  const pick = async name => {
    await panel(page).getByRole('combobox', { name: 'Exercise' }).fill(name);
    await panel(page).getByRole('option', { name: new RegExp(name) }).first().click();
  };
  await panel(page).getByRole('button', { name: 'New exercise goal' }).click();
  await pick('Hack Squat');
  await panel(page).getByLabel('Scale with my body weight').check();
  await expect(panel(page).getByLabel('Multiplier (× body weight)')).toHaveValue('2.5');
  await expect(panel(page).getByLabel('Goal (lb)')).toHaveValue('300');
  await panel(page).getByLabel('Multiplier (× body weight)').fill('3');
  await expect(panel(page).getByLabel('Goal (lb)')).toHaveValue('360');
  await panel(page).getByLabel('Goal (lb)').fill('240');
  await expect(panel(page).getByLabel('Multiplier (× body weight)')).toHaveValue('2');
  await panel(page).getByRole('button', { name: 'Cancel' }).first().click();

  await panel(page).getByRole('button', { name: 'New exercise goal' }).click();
  await pick('Lat Pulldown');
  await panel(page).getByLabel('Scale with my body weight').check();
  await expect(panel(page).getByLabel('Multiplier (× body weight)')).toHaveValue('1.5');
  await expect(panel(page).getByLabel('Goal (lb)')).toHaveValue('180');
});
