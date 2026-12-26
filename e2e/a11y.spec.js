import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';
import { closeSupplementEditor, openDrink, openNutrition, openSupplementEditor } from './nutritionBoardHelpers.js';

// The Progress pages are hub drill-ins, which is what a window under 1280px shows (the one page is scanned in progressOnePage.spec.js).
test.use({ viewport: { width: 1100, height: 900 } });

const scan = page => new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();

// Each view is reached by clicking these in order.
for (const [name, clicks] of [
  ['workout', []], ['stretches (now on the Board; retire proposed, same page as workout)', []], ['supplements', ['#tab-daily', '#daily-supplements']],
  ['progress', ['#tab-progress']],
  ['training trends', ['#tab-progress', 'button.hubtile:has-text("Training trends")']],
  ['frequency goals', ['#tab-progress', 'button.hubtile:has-text("Frequency goals")']], ['weight goals', ['#tab-progress', 'text=Manage goals']],
  ['exercise charts', ['#tab-progress', 'text=Exercise charts']], ['program editor', ['#tab-program']],
]) {
  test(`${name} has no accessibility violations`, async ({ page }) => {
    for (const c of clicks) { await page.click(c); await page.waitForTimeout(300); }
    const { violations } = await scan(page);
    expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([]);
  });
}

test('the stretch form from the Board (How often, Pick days) has no accessibility violations', async ({ page }) => {
  await page.locator('.sday-add').first().click();
  await page.getByRole('dialog').getByLabel('How often').selectOption('days');
  await page.getByRole('dialog').getByRole('button', { name: 'Mon', exact: true }).click();
  const { violations } = await scan(page);
  expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([]);
});

test('folding a stretch group and logging water both stick', async ({ page }) => {
  const head = page.locator('#col-5 .stretchday button.grphead').first(); // Thursday is Day 5 on the Board
  await head.click();
  await expect(head).toHaveAttribute('aria-expanded', 'false');
  await openNutrition(page);
  await openDrink(page, '2026-09-24'); // the water panel moved into the drink sheet of a day
  await page.click('#water-16\\.9');
  await expect(page.getByRole('status').filter({ hasText: '16.9' }).first()).toBeVisible();
});

test('training minutes for the water goal are kept after leaving the box and shown again after a reload', async ({ page }) => {
  await openNutrition(page);
  await openDrink(page, '2026-09-24');
  await page.fill('#water-train', '45');
  await page.locator('#water-hot').focus();
  await expect(page.locator('#water-train')).toHaveValue('45');
  await page.reload();
  await openNutrition(page);
  await openDrink(page, '2026-09-24');
  await expect(page.locator('#water-train')).toHaveValue('45');
});

test('nutrition with eaten rows (Less and More) has no accessibility violations', async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem('ironlog:recipes/main', JSON.stringify({ schema: 1, items: [{ id: 'o1', n: 'Oats', cat: 'other', ing: [{ n: 'x' }], steps: ['Cook.'], kcal: 300, p: 10 }] }));
    localStorage.setItem('ironlog:diet/main', JSON.stringify({ items: [{ id: 'a', d: '2026-09-24', n: 'Oats', kcal: 450, p: 15, from: 'o1', x: 1.5 }, { id: 'b', d: '2026-09-24', n: 'Toast', kcal: 90, p: 3 }] }));
  });
  await page.reload();
  await openNutrition(page);
  await expect(page.getByRole('button', { name: 'Less Oats' })).toBeVisible();
  const { violations } = await scan(page);
  expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([]);
});

test('supplement library has no accessibility violations', async ({ page }) => {
  await page.click('#tab-daily');
  await page.click('#daily-supplements');
  await openSupplementEditor(page); // the merged supplement list in Manage
  await page.click('#suplib-add'); await page.click('#suppadd-full');
  await page.fill('#supp-name', 'Vitamin D3');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('.exlib .exrow b', { hasText: 'Vitamin D3' })).toBeVisible();
  const { violations } = await scan(page);
  expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([]);
  await closeSupplementEditor(page); // Done: the board alone, with the supplement to tick
  await expect(page.getByRole('checkbox', { name: 'Vitamin D3' }).first()).toBeVisible(); // the board shows several days at this width, each with the tick
});
