import { test, expect } from './fixtures.js';

// Experiments: a list longer than six entries gets a search over name and note; a short one does not.
const WORKOUT = [['hack', 'try light'], ['facepull', ''], ['latpd', ''], ['chestpress', 'slow'], ['bbrow', ''], ['dbcurl', ''], ['legcurl', '']];
const sCards = page => page.locator('section.experiments:has(#sexp-h) .expcard'); // Stretches to try sits under Ideas to try on the Board, so its cards are scoped to its own section

test('searching narrows the long workout list by name or note, says when nothing matches, and forgets its text when the list gets short', async ({ page }) => {
  await page.addInitScript(items => {
    localStorage.setItem('ironlog:experiments/main', JSON.stringify({ schema: 1, items: items.map(([ex, note], i) => ({ id: 'E' + i, ex, ph: null, note })) }));
  }, WORKOUT);
  await page.goto('/');
  const cards = page.locator('.explist .expcard');
  await expect(cards).toHaveCount(7);
  await page.fill('#exp-q', 'slow'); // a note
  await expect(cards).toHaveCount(1);
  await expect(page.locator('.experiments:not(:has(#sexp-h)) [role=status]')).toContainText('1 of 7 ideas');
  await page.fill('#exp-q', 'zzz');
  await expect(cards).toHaveCount(0);
  await expect(page.locator('.experiments:not(:has(#sexp-h))')).toContainText('No idea matches');
  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(cards).toHaveCount(7);

  // Then it forgets its text when the list gets short, so it does not come back filled in.
  await page.fill('#exp-q', 'slow');
  await expect(cards).toHaveCount(1);
  await cards.first().getByRole('button', { name: /^More actions for/ }).click();
  await cards.first().getByRole('button', { name: /delete/i }).click();
  await cards.first().getByRole('button', { name: /delete/i }).click();
  await expect(page.locator('#exp-q')).toHaveCount(0); // six left: the search is gone and the whole list shows
  await expect(cards).toHaveCount(6);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(cards).toHaveCount(7);
  await expect(page.locator('#exp-q')).toHaveValue('');
});

test('the Stretches Experiments list searches too', async ({ page }) => {
  await page.addInitScript(() => {
    const items = ['Frog', 'Cossack', 'Pigeon', 'Lizard', 'Butterfly', 'Dragon', 'Child'].map((n, i) => ({ id: 'SE' + i, n: n + ' Stretch', ...(n === 'Child' ? { note: 'knees wide' } : {}) }));
    localStorage.setItem('ironlog:stretches/main', JSON.stringify({ items: [], experiments: items }));
  });
  await page.goto('/');
  const cards = sCards(page);
  await expect(cards).toHaveCount(7);
  await page.fill('#sexp-q', 'knees');
  await expect(cards).toHaveCount(1);
  await page.fill('#sexp-q', 'dragon');
  await expect(cards).toHaveCount(1);
});
