import { test, expect, seedExperiments } from './fixtures.js';

// Brief ideas-to-try-one-section. What a unit test cannot catch: one section with a switch, the stretch idea drawn with the exercise idea card
// (computed style), the weekday sheet, the remembered tab, and the add forms per tab. Text rules are in src/lib/ideaKinds.test.ts.
const seedStretchIdeas = (page, items) => page.addInitScript(list => {
  localStorage.setItem('ironlog:stretches/main', JSON.stringify({ items: [], experiments: list }));
}, items);
const IDEA = { id: 'SE1', n: 'Frog Stretch', group: 'Hips', url: 'https://youtu.be/abc123', note: 'hold for a minute' };

for (const [name, size] of [['phone', { width: 375, height: 812 }], ['desktop', { width: 1280, height: 900 }]]) {
  test.describe(name, () => {
    test.use({ viewport: size });

    test('one Ideas to try section with a switch that shows both counts and changes the list', async ({ page }) => {
      await page.goto('/');
      await seedExperiments(page, ['hack', 'facepull']);
      await seedStretchIdeas(page, [IDEA]);
      await page.goto('/');
      await expect(page.getByRole('heading', { name: 'Ideas to try' })).toHaveCount(1);
      await expect(page.getByRole('heading', { name: 'Stretches to try' })).toHaveCount(0);
      await expect(page.locator('#ideas-tab-exercises')).toHaveText('Exercises · 2');
      await expect(page.locator('#ideas-tab-stretches')).toHaveText('Stretches · 1');
      await expect(page.locator('.explist .expcard')).toHaveCount(2);
      await page.click('#ideas-tab-stretches');
      await expect(page.locator('#ideas-tab-stretches')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('.explist .expcard')).toHaveCount(1);
      expect((await page.locator('#ideas-tab-stretches').boundingBox()).height).toBeGreaterThanOrEqual(44);
    });

    test('a stretch idea is drawn with the exercise idea card', async ({ page }) => {
      await page.goto('/');
      await seedExperiments(page, ['hack']);
      await seedStretchIdeas(page, [IDEA]);
      await page.goto('/');
      const read = card => card.evaluate(el => {
        const cs = getComputedStyle(el);
        const w = el.getBoundingClientRect().width;
        return { w: Math.round(w), pad: cs.padding, radius: cs.borderRadius, bg: cs.backgroundColor, border: cs.border, cls: [...el.classList].filter(c => c !== 'removing').sort().join(' '),
          parts: ['.ideastatus', '.ideaname', '.ideafoot', '.ideaadd', '.ideamore'].map(q => !!el.querySelector(q)) };
      });
      const ex = await read(page.locator('.explist .expcard'));
      await page.click('#ideas-tab-stretches');
      const card = page.locator('.explist .expcard');
      const st = await read(card);
      expect(st).toEqual(ex);
      await expect(card.locator('.ideastatus')).toHaveText('Not on a day yet');
      await expect(card.locator('.ideachip')).toHaveText('Hips');
      await expect(card.locator('.ideanote')).toHaveText('hold for a minute');
      await expect(card.locator('a.watch-large')).toBeVisible();
      await expect(card.getByRole('button', { name: 'Edit Frog Stretch', exact: true })).toBeVisible();
    });
  });
}

test('Add, This week only, a weekday: the stretch is on that day and the status says so', async ({ page }) => {
  await page.goto('/');
  await seedStretchIdeas(page, [IDEA]);
  await page.goto('/');
  await page.click('#ideas-tab-stretches');
  const card = page.locator('.explist .expcard');
  await card.getByRole('button', { name: 'Add Frog Stretch', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Thursday' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(card.locator('.ideastatus')).toHaveText('On Thu this week');
  await expect(page.locator('#col-5')).toContainText('Frog Stretch'); // Thursday is Day 5
  await card.getByRole('button', { name: 'Add Frog Stretch', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Thursday' })).toContainText('On'); // marked
});

test('Add, Every week opens the New stretch form filled from the idea; saving takes it off the list', async ({ page }) => {
  await page.goto('/');
  await seedStretchIdeas(page, [IDEA]);
  await page.goto('/');
  await page.click('#ideas-tab-stretches');
  const card = page.locator('.explist .expcard');
  await card.getByRole('button', { name: 'Add Frog Stretch', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Every week' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Continue' }).click();
  const dlg = page.getByRole('dialog');
  await expect(dlg.getByRole('combobox', { name: 'Name' })).toHaveValue('Frog Stretch');
  await expect(dlg.getByLabel('Note (optional)')).toHaveValue('hold for a minute');
  await dlg.getByRole('button', { name: 'Save' }).click();
  await expect(card).toHaveCount(0);
  await expect(page.locator('#ideas-tab-stretches')).toHaveText('Stretches · 0');
});

test('+ Add idea opens the form of the picked kind; Edit and two-tap Delete work on a stretch idea', async ({ page }) => {
  await page.goto('/');
  await seedStretchIdeas(page, [IDEA]);
  await page.goto('/');
  await page.click('#ideas-add');
  await expect(page.getByRole('dialog').locator('#exp-ex')).toBeVisible(); // the exercise form
  await page.keyboard.press('Escape');
  await page.click('#ideas-tab-stretches');
  await page.click('#ideas-add');
  await expect(page.locator('#sexp-name')).toBeVisible(); // the stretch idea form
  await page.keyboard.press('Escape');
  const card = page.locator('.explist .expcard');
  await card.getByRole('button', { name: 'Edit Frog Stretch', exact: true }).click();
  await expect(page.locator('#sexp-name')).toHaveValue('Frog Stretch');
  await page.keyboard.press('Escape');
  await card.getByRole('button', { name: /^More actions for/ }).click();
  await card.getByRole('button', { name: /delete frog stretch/i }).click();
  await expect(card).toHaveClass(/removing/);
  await card.getByRole('button', { name: /delete frog stretch/i }).click();
  await expect(card).toHaveCount(0);
  await expect(page.locator('.experiments')).toContainText('Stretches you saw somewhere'); // the empty note
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(card).toHaveCount(1);
});

test('the switch remembers the last tab on this device', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#ideas-tab-exercises')).toHaveAttribute('aria-pressed', 'true'); // Exercises the first time
  await page.click('#ideas-tab-stretches');
  await page.reload();
  await expect(page.locator('#ideas-tab-stretches')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.experiments')).toContainText('Stretches you saw somewhere');
});

test('switching tabs keeps the exercise search text and the Undo notice of a deleted idea', async ({ page }) => {
  await page.addInitScript(() => {
    const ex = ['hack', 'facepull', 'latpd', 'chestpress', 'bbrow', 'dbcurl', 'legcurl'];
    localStorage.setItem('ironlog:experiments/main', JSON.stringify({ schema: 1, items: ex.map((e, i) => ({ id: 'E' + i, ex: e, ph: null, note: i === 3 ? 'slow' : '' })) }));
    localStorage.setItem('ironlog:stretches/main', JSON.stringify({ items: [], experiments: [{ id: 'SE1', n: 'Frog Stretch' }] }));
  });
  await page.goto('/');
  await page.fill('#exp-q', 'slow');
  await expect(page.locator('.explist .expcard')).toHaveCount(1);
  await page.click('#ideas-tab-stretches');
  await page.click('#ideas-tab-exercises');
  await expect(page.locator('#exp-q')).toHaveValue('slow'); // the filter survives the switch
  await expect(page.locator('.explist .expcard')).toHaveCount(1);
  await page.click('#ideas-tab-stretches');
  const card = page.locator('.explist .expcard');
  await card.getByRole('button', { name: /^More actions for/ }).click();
  await card.getByRole('button', { name: /delete frog stretch/i }).click();
  await card.getByRole('button', { name: /delete frog stretch/i }).click();
  await page.click('#ideas-tab-exercises');
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible(); // the notice does not belong to a tab
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.click('#ideas-tab-stretches');
  await expect(card).toHaveCount(1);
});

test('a search is forgotten when its list gets short, with no React warning about updating during render', async ({ page }) => {
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => {
    const ex = ['hack', 'facepull', 'latpd', 'chestpress', 'bbrow', 'dbcurl', 'legcurl'];
    localStorage.setItem('ironlog:experiments/main', JSON.stringify({ schema: 1, items: ex.map((e, i) => ({ id: 'E' + i, ex: e, ph: null, note: i === 3 ? 'slow' : '' })) }));
    const st = ['Frog', 'Cossack', 'Pigeon', 'Lizard', 'Butterfly', 'Dragon', 'Child'].map((n, i) => ({ id: 'SE' + i, n: n + ' Stretch', ...(n === 'Child' ? { note: 'knees wide' } : {}) }));
    localStorage.setItem('ironlog:stretches/main', JSON.stringify({ items: [], experiments: st }));
  });
  await page.goto('/');
  const cards = page.locator('.explist .expcard');
  await page.fill('#exp-q', 'slow');
  await expect(cards).toHaveCount(1);
  await cards.first().getByRole('button', { name: /^More actions for/ }).click();
  await cards.first().getByRole('button', { name: /delete/i }).click();
  await cards.first().getByRole('button', { name: /delete/i }).click();
  await expect(page.locator('#exp-q')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('#exp-q')).toHaveValue('');
  await page.click('#ideas-tab-stretches');
  await page.fill('#sexp-q', 'knees');
  await expect(cards).toHaveCount(1);
  await cards.first().getByRole('button', { name: /^More actions for/ }).click();
  await cards.first().getByRole('button', { name: /delete/i }).click();
  await cards.first().getByRole('button', { name: /delete/i }).click();
  await expect(page.locator('#sexp-q')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('#sexp-q')).toHaveValue('');
  expect(errors.filter(e => /while rendering|Cannot update/.test(e))).toEqual([]);
});
