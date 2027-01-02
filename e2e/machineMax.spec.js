import { test, expect } from './fixtures.js';

// The Machine max of an exercise (brief machine-max-weight): set from the Log sheet or the exercise's Edit sheet, kept for the exercise, a warning
// (never a block) when a logged weight is above it, and an At max badge with one advice line on the Board card once the weight is at it.
// The numbers (clamp, rep goal, advice wording, Stalled) are unit tests in machineMax.test.ts and machineMaxBoard.test.ts; this covers the wiring.
const CARD = 'A-d1s1';

// The max box is behind the Log sheet's Exercise setup fold.
const openLog = async page => {
  await page.click(`#log-${CARD}-0`);
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: /^Exercise setup/ }).click();
  return sheet;
};
const logSet = async (sheet, w, r) => {
  await sheet.locator('input[aria-label^="Set 1 weight"]').fill(String(w));
  await sheet.locator('input[aria-label^="Set 1 reps"]').fill(String(r));
};

test('logging above the max warns, Raise max sets it, and the log still saves; the max is kept for the exercise', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const sheet = await openLog(page);
  const name = (await sheet.getByRole('heading').first().textContent()).trim();
  const max = sheet.getByRole('textbox', { name: 'Machine max (lb)' });
  await expect(max).toBeVisible();
  await expect(max).toHaveAttribute('placeholder', 'No limit');
  await max.fill('90');
  await logSet(sheet, 100, 8);
  const note = sheet.getByRole('status').filter({ hasText: 'Above your machine max (90 lb)' });
  await expect(note).toBeVisible();
  await note.getByRole('button', { name: 'Raise max to 100 lb' }).click();
  await expect(max).toHaveValue('100');
  await expect(note).toHaveCount(0);
  await sheet.getByRole('button', { name: 'Save set' }).click();
  await expect(sheet).toHaveCount(0);

  await page.reload();
  await page.goto('/#/settings/exercises');
  await page.getByRole('button', { name: `Edit ${name}`, exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('textbox', { name: 'Machine max (lb)' })).toHaveValue('100');
});

test('a weight above the max still saves without raising it', async ({ page }) => {
  const sheet = await openLog(page);
  await sheet.getByRole('textbox', { name: 'Machine max (lb)' }).fill('90');
  await logSet(sheet, 100, 8);
  await expect(sheet.getByRole('status').filter({ hasText: 'Above your machine max' })).toBeVisible();
  await sheet.getByRole('button', { name: 'Save set' }).click();
  await expect(sheet).toHaveCount(0);
});

test('at the max the card shows At max and one advice line, and clearing the max removes them', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const sheet = await openLog(page);
  const name = (await sheet.getByRole('heading').first().textContent()).trim();
  const card = page.getByRole('article', { name, exact: true });
  await expect(card.locator('.atmax')).toHaveCount(0);
  await sheet.getByRole('textbox', { name: 'Machine max (lb)' }).fill('100');
  await logSet(sheet, 100, 8);
  await sheet.getByRole('checkbox', { name: /^Check off/ }).uncheck(); // a ticked card folds into the Finished bar; this one stays in the open list
  await sheet.getByRole('button', { name: 'Save set' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(card.locator('.atmax')).toHaveText('At max');
  await expect(card.locator('.tw.up')).toHaveCount(0); // no "↑ suggested" at the max
  await expect(card.locator('.atmaxline, .stall').first()).toContainText(/machine max \(100 lb\)|Back off/);

  await page.goto('/#/settings/exercises');
  await page.getByRole('button', { name: `Edit ${name}`, exact: true }).click();
  const dlg = page.getByRole('dialog');
  await dlg.getByRole('textbox', { name: 'Machine max (lb)' }).fill('');
  await dlg.getByRole('button', { name: /^Save/ }).click();
  await expect(dlg).toHaveCount(0);
  await page.click('#tab-board');
  await expect(card.locator('.atmax')).toHaveCount(0);
});

test('a bad max is refused and nothing is saved', async ({ page }) => {
  const sheet = await openLog(page);
  const max = sheet.getByRole('textbox', { name: 'Machine max (lb)' });
  await max.fill('abc');
  await expect(sheet.getByRole('alert').filter({ hasText: 'up to 2000' })).toBeVisible();
  await logSet(sheet, 100, 8);
  await sheet.getByRole('button', { name: 'Save set' }).click();
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('#log-err')).toContainText('up to 2000');
});
