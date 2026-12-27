import { test, expect, seedExperiments } from './fixtures.js';

// The Workout card (Status-forward, ⋯ menu) and the Stretches card: Delete needs a second tap (the card is marked while armed), and Undo brings it back.
const sCards = page => page.locator('.explist .expcard'); // the Stretches tab of the one Ideas to try section (switch to it first)

test('a workout experiment card arms Delete, deletes on the second tap and Undo brings it back', async ({ page }) => {
  await page.goto('/');
  await seedExperiments(page, ['hack']);
  await page.goto('/');
  const card = page.locator('.explist .expcard');
  await expect(card).toHaveCount(1);
  await expect(card.getByRole('button', { name: /^(Edit|Delete)/ })).toHaveCount(1); // Edit by name; Delete is behind the ⋯ menu
  await card.getByRole('button', { name: /^More actions for/ }).click();
  await card.getByRole('button', { name: /delete/i }).click();
  await expect(card).toHaveClass(/removing/);
  await expect(card.locator('.rmtag')).toContainText('tap Delete again');
  await card.getByRole('button', { name: /delete/i }).click();
  await expect(card).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(card).toHaveCount(1);
  await expect(card).not.toHaveClass(/removing/);
});

test('a stretch experiment card adds to a day, arms Delete, deletes and Undo brings it back', async ({ page }) => {
  await page.goto('/');
  await page.click('#ideas-tab-stretches');
  await page.click('#ideas-add');
  await page.fill('#sexp-name', 'Frog Stretch');
  await page.keyboard.press('Enter');
  const card = sCards(page);
  await expect(card).toHaveCount(1);
  await card.getByRole('button', { name: 'Add Frog Stretch', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Wednesday' }).click();
  await expect(page.locator('#col-4')).toContainText('Frog Stretch'); // Wednesday is Day 4 on the Board
  await card.getByRole('button', { name: /^More actions for/ }).click();
  await card.getByRole('button', { name: /delete frog stretch/i }).click();
  await expect(card).toHaveClass(/removing/);
  await card.getByRole('button', { name: /delete frog stretch/i }).click();
  await expect(card).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(card).toHaveCount(1);
});
