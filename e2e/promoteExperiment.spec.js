import { test, expect, seedExperiments } from './fixtures.js';

// Ideas to try: Add, then Every week (program) and a day, opens the add-to-program sheet from the entry, and saving it takes the entry off the list; Undo puts it back.
const sCards = page => page.locator('.explist .expcard'); // the Stretches tab of the one Ideas to try section (switch to it first)

test('To program on a workout experiment adds it to the program and takes it off the list', async ({ page }) => {
  await page.goto('/');
  await seedExperiments(page, ['hack']);
  await page.goto('/');
  const card = page.locator('.explist .expcard');
  await expect(card).toHaveCount(1);
  const name = (await card.locator('.rmname').innerText()).trim();
  const boardCards = page.locator('article.card');
  const before = await boardCards.count();
  await card.getByRole('button', { name: /^Add /, exact: false }).first().click();
  await page.getByRole('button', { name: 'Every week (program)' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Day 1', exact: true }).click();
  await expect(page.locator('#slot-ex-0')).toHaveValue(name);
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(card).toHaveCount(0);
  await expect(boardCards).toHaveCount(before + 1); // the new program card is on the board
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(card).toHaveCount(1);
  await expect(boardCards).toHaveCount(before); // one Undo takes the card out again as well as bringing the entry back
});

test('To my stretches moves a stretch experiment into your stretches', async ({ page }) => {
  await page.goto('/');
  await page.click('#ideas-tab-stretches');
  await page.click('#ideas-add');
  await page.fill('#sexp-name', 'Frog Stretch');
  await page.keyboard.press('Enter'); // nothing highlighted in the picker, so Enter submits the sheet
  const card = sCards(page);
  await expect(card).toHaveCount(1);
  await card.getByRole('button', { name: /^More actions for/ }).click();
  await card.getByRole('button', { name: /to my stretches/i }).click();
  await expect(page.getByRole('dialog').getByRole('combobox', { name: 'Name' })).toHaveValue('Frog Stretch'); // the form opens filled in; saving picks How often
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(card).toHaveCount(0);
  await expect(page.locator('.col.sel .strrow').filter({ hasText: 'Frog Stretch' })).toHaveCount(1);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(card).toHaveCount(1);
});
