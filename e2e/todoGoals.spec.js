import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';

// Brief todo-goals: the To-do goals panel (its own Progress section and page, `progress/todo`). The rules (open and done order, overdue, step line, clean-up) are unit tests
// (src/lib/todoGoals.test.ts, src/store/goalListSlice.test.ts); this checks the wiring: type and Enter, reload, tick with Undo, the edit sheet,
// Add to Ideas to try, the step line from the exercise's own steps, and its own address and tile on a phone.
test.use({ viewport: { width: 1100, height: 900 } });
const panel = page => page.locator('.todogoals');
const open = async page => { await page.goto('/#/progress/todo'); await panel(page).waitFor(); };
const add = async (page, t) => { await page.getByLabel('New goal').fill(t); await page.getByLabel('New goal').press('Enter'); };

test('type a title and press Enter: it is added at the top and survives a reload', async ({ page }) => {
  await open(page);
  await expect(panel(page)).toContainText('Type a goal above');
  await add(page, 'Strict pull-up'); await add(page, 'Jump rope');
  await expect(panel(page).locator('.tg-row .tg-title')).toHaveText(['Jump rope', 'Strict pull-up']);
  await page.reload(); await panel(page).waitFor();
  await expect(panel(page).locator('.tg-row .tg-title')).toHaveText(['Jump rope', 'Strict pull-up']);
});

test('ticking moves a goal to Done with Undo; unticking reopens it', async ({ page }) => {
  await open(page); await add(page, 'Jump rope');
  await panel(page).getByRole('checkbox', { name: 'Jump rope', exact: true }).click();
  await expect(panel(page)).toContainText('Nothing open');
  await expect(panel(page).locator('.removednote')).toContainText('Jump rope');
  await panel(page).getByRole('button', { name: 'Undo' }).click();
  await expect(panel(page).getByRole('checkbox', { name: 'Jump rope', exact: true })).toBeVisible();
  await panel(page).getByRole('checkbox', { name: 'Jump rope', exact: true }).click();
  await panel(page).locator('.tg-done summary').click();
  await expect(panel(page).locator('.tg-done summary')).toHaveText('Done (1)');
  await panel(page).getByRole('checkbox', { name: 'Jump rope', exact: true }).click();
  await expect(panel(page).locator('.tg-done')).toHaveCount(0);
});

test('the edit sheet saves, refuses an empty title, and Delete takes two taps with Undo', async ({ page }) => {
  await open(page); await add(page, 'Kettlebell swings');
  await panel(page).getByRole('button', { name: 'Edit: Kettlebell swings' }).click();
  await page.getByLabel('Goal', { exact: true }).fill('');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('alert')).toContainText('title');
  await page.getByLabel('Goal', { exact: true }).fill('Kettlebell swings 24 kg');
  await page.getByLabel('Note').fill('see https://example.com/kb for form');
  await page.getByLabel('Target date (optional)').fill('2020-01-01');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(panel(page).locator('.tg-title')).toHaveText('Kettlebell swings 24 kg');
  await expect(panel(page)).toContainText('Overdue');
  await expect(panel(page).getByRole('link', { name: 'https://example.com/kb' })).toHaveAttribute('href', 'https://example.com/kb');
  await panel(page).getByRole('button', { name: /^Edit:/ }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('button', { name: 'Tap again to delete' })).toBeVisible();
  await page.getByRole('button', { name: 'Tap again to delete' }).click();
  await expect(panel(page).locator('.tg-row')).toHaveCount(0);
  await panel(page).getByRole('button', { name: 'Undo' }).click();
  await expect(panel(page).locator('.tg-row')).toHaveCount(1);
});

test('a goal with an exercise adds it to Ideas to try once, and shows the exercise step line only for an exercise with steps', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem('ironlog:config/main') || '{}');
    localStorage.setItem('ironlog:config/main', JSON.stringify({ ...c, ex: { ...(c.ex || {}), grip: { ...((c.ex || {}).grip || {}), prog: [{ n: 'Towel hold' }, { n: 'Trainer, light' }], progAt: 2 } } }));
  });
  await page.reload(); await open(page); await add(page, 'Grip strength'); await add(page, 'Hack squats');
  for (const [title, ex] of [['Grip strength', 'Grip'], ['Hack squats', 'Hack Squat']]) {
    await panel(page).getByRole('button', { name: `Edit: ${title}` }).click();
    await page.getByRole('combobox', { name: /Exercise/ }).fill(ex);
    await page.getByRole('option', { name: new RegExp(ex) }).first().click();
    await page.getByRole('button', { name: 'Save' }).click();
  }
  const grip = panel(page).locator('.tg-row', { hasText: 'Grip strength' });
  await expect(grip.locator('.tg-step')).toContainText('Step 2 of 2 · Trainer, light');
  await expect(panel(page).locator('.tg-row', { hasText: 'Hack squats' }).locator('.tg-step')).toHaveCount(0);
  await grip.getByRole('button', { name: 'Add to Ideas to try' }).click();
  await expect(grip).toContainText('In Ideas to try');
  await expect(grip.getByRole('button', { name: 'Add to Ideas to try' })).toHaveCount(0);
});

test('on a phone the hub has a To-do goals tile with the open count, and it opens the page; Weight goals has no switch', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/#/progress');
  await page.getByRole('button', { name: /^To-do goals 0 open$/ }).click();
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#/progress/todo');
  await expect(panel(page)).toBeVisible();
  await add(page, 'Jump rope');
  await page.goBack();
  await expect(page.getByRole('button', { name: /^To-do goals 1 open$/ })).toBeVisible();
  await page.goto('/#/progress/goals');
  await expect(page.locator('.goalspanel')).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Goal type' })).toHaveCount(0);
});

for (const scheme of ['light', 'dark']) {
  test(`the panel has no accessibility violations with open, overdue and done goals (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await open(page); await add(page, 'Strict pull-up'); await add(page, 'Jump rope');
    await panel(page).getByRole('button', { name: 'Edit: Jump rope' }).click();
    await page.getByLabel('Target date (optional)').fill('2020-01-01');
    await page.getByRole('button', { name: 'Save' }).click();
    await panel(page).getByRole('checkbox', { name: 'Strict pull-up', exact: true }).click();
    await panel(page).locator('.tg-done summary').click();
    const r = await new AxeBuilder({ page }).include('.todogoals').analyze();
    expect(r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(' ')}`)).toEqual([]);
  });
}
