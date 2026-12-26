import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';

// Progression steps on an exercise (brief exercise-progression-steps): a collapsed "Progression steps (optional)" block in the Add exercise form
// and in the exercise library's New / Edit exercise form, the same rows as the stretch form. Row logic is in src/shared/stretchSteps.test.ts and the
// store's saves in src/store/editorSlice.test.js; this checks the wiring, the open and closed block, the address of nothing new, layout and keyboard.
const STEPS = ['Dead hang', 'Scapular pull-up', 'Negative pull-up'];
const NAME = 'Pull-up Progression';
const dlgOf = page => page.getByRole('dialog');
const size = async (page, width) => { await page.setViewportSize({ width, height: width < 700 ? 844 : 1000 }); };
const openLibraryNew = async page => {
  await page.click('#tab-program');
  await page.getByRole('button', { name: 'Exercises', exact: true }).click();
  await page.locator('.exlib').getByRole('button', { name: '+ New exercise' }).click();
  const dlg = dlgOf(page); await dlg.waitFor(); return dlg;
};
const openLibraryEdit = async page => {
  await page.click('#tab-program');
  await page.getByRole('button', { name: 'Exercises', exact: true }).click();
  await page.getByRole('button', { name: `Edit ${NAME}` }).click();
  const dlg = dlgOf(page); await dlg.waitFor(); return dlg;
};
const bar = dlg => dlg.getByRole('button', { name: /^Progression steps \(optional\)/ });
const fill = async (dlg, names) => { for (const [i, n] of names.entries()) { if (i >= 2) await dlg.getByRole('button', { name: 'Add step' }).click(); await dlg.getByLabel(`Step ${i + 1} name`).fill(n); } };

for (const [name, width] of [['phone', 390], ['desktop', 1440]]) {
  test(`${name}: the library form's block is closed with a count, opens on tap with two blank rows, saves, and opens by itself on reopen`, async ({ page }) => {
    await size(page, width); await page.goto('/');
    const dlg = await openLibraryNew(page);
    await expect(bar(dlg)).toHaveAttribute('aria-expanded', 'false');
    await expect(bar(dlg)).toContainText('None');
    await expect(dlg.locator('.steprow')).toHaveCount(0);
    await bar(dlg).click();
    await expect(bar(dlg)).toHaveAttribute('aria-expanded', 'true');
    await expect(dlg.locator('.steprow')).toHaveCount(2); // two blank rows the first time
    await dlg.getByLabel('Name', { exact: true }).fill(NAME);
    // one named step is refused, naming the rule
    await dlg.getByLabel('Step 1 name').fill(STEPS[0]);
    await dlg.getByRole('button', { name: /^Save/ }).click();
    await expect(dlg.getByRole('alert')).toContainText('at least 2 steps');
    await fill(dlg, STEPS);
    await expect(bar(dlg)).toContainText('3 steps');
    await dlg.getByRole('button', { name: /^Save/ }).click();
    await expect(dlgOf(page)).toHaveCount(0);
    // reopen: the block opens by itself with the rows; so does it after a reload
    for (const reload of [false, true]) {
      if (reload) await page.reload();
      const again = await openLibraryEdit(page);
      await expect(bar(again)).toHaveAttribute('aria-expanded', 'true');
      await expect(bar(again)).toContainText('3 steps');
      expect(await again.locator('.steprow .stepname').evaluateAll(els => els.map(e => e.value))).toEqual(STEPS);
      await again.getByRole('button', { name: 'Cancel' }).click();
    }
  });
}

test('a link without a name and a bad link are refused naming the step; Cancel keeps nothing', async ({ page }) => {
  await size(page, 1440); await page.goto('/');
  const dlg = await openLibraryNew(page);
  await dlg.getByLabel('Name', { exact: true }).fill('Dip Progression');
  await bar(dlg).click();
  await dlg.getByLabel('Step 1 name').fill('Bench dip');
  await dlg.getByLabel('Step 2 video link').fill('https://youtu.be/abc123');
  await dlg.getByRole('button', { name: /^Save/ }).click();
  await expect(dlg.getByRole('alert')).toContainText('Give step 2 a name');
  await dlg.getByLabel('Step 2 name').fill('Parallel bar dip');
  await dlg.getByLabel('Step 2 video link').fill('not a link');
  await expect(dlg.getByRole('status').filter({ hasText: 'Step 2' })).toContainText('http');
  await dlg.getByRole('button', { name: /^Save/ }).click();
  await expect(dlg.getByRole('alert')).toContainText('Step 2');
  await dlg.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Exercises', exact: true }).waitFor();
  await expect(page.locator('.exlib').getByText('Dip Progression')).toHaveCount(0);
});

test('the Add exercise form: steps typed for a new exercise are saved onto it, and picking it again shows them', async ({ page }) => {
  await size(page, 390); await page.goto('/');
  await page.click('#tab-program');
  await page.getByRole('button', { name: '+ Add exercise', exact: true }).click();
  const dlg = dlgOf(page); await dlg.waitFor();
  await dlg.getByRole('combobox', { name: /Exercise/ }).fill(NAME);
  await expect(bar(dlg)).toContainText('None');
  await bar(dlg).click();
  await fill(dlg, STEPS);
  await page.uncheck('#slot-day-1'); await page.check('#slot-day-5');
  await dlg.getByRole('button', { name: 'Save' }).click();
  await expect(dlgOf(page)).toHaveCount(0);
  // a new Add exercise form that picks the same exercise starts from its steps, open
  await page.getByRole('button', { name: '+ Add exercise', exact: true }).click();
  const again = dlgOf(page); await again.waitFor();
  await again.getByRole('combobox', { name: /Exercise/ }).fill(NAME);
  await expect(bar(again)).toHaveAttribute('aria-expanded', 'true'); // a name that is already in the library brings its steps, open
  await expect(bar(again)).toContainText('3 steps');
  expect(await again.locator('.steprow .stepname').evaluateAll(els => els.map(e => e.value))).toEqual(STEPS);
  await again.getByRole('button', { name: 'Cancel' }).click();
  await page.reload();
  await page.click('#tab-program');
  await page.getByRole('button', { name: 'Exercises', exact: true }).click();
  await page.getByRole('button', { name: `Edit ${NAME}` }).click();
  await expect(bar(dlgOf(page))).toContainText('3 steps');
});

for (const [name, width] of [['phone', 390], ['desktop', 1440]]) {
  test(`${name}: both forms' block has a 44px bar and rows, nothing spills, and axe is clean in light and dark`, async ({ page }) => {
    await size(page, width); await page.goto('/');
    const scan = async (dlg, label) => {
      await bar(dlg).click();
      await dlg.locator('.steprow').first().waitFor();
      const boxes = await dlg.locator('.progbar, .steprow input, .steprow button, .stepadd').evaluateAll(els => els.filter(e => !e.disabled).map(e => { const r = e.getBoundingClientRect(); return [r.width, r.height]; }));
      for (const [w, h] of boxes) { expect(h).toBeGreaterThanOrEqual(43.5); expect(w).toBeGreaterThanOrEqual(43.5); }
      expect(await dlg.locator('.progblock').evaluate(el => el.scrollWidth > el.clientWidth + 1)).toBe(false);
      for (const scheme of ['light', 'dark']) {
        await page.emulateMedia({ colorScheme: scheme });
        const axe = await new AxeBuilder({ page }).include('[role=dialog]').analyze();
        expect(axe.violations, `${label} ${scheme}`).toEqual([]);
      }
      await dlg.getByRole('button', { name: 'Cancel' }).click();
    };
    await page.click('#tab-program');
    await page.getByRole('button', { name: '+ Add exercise', exact: true }).click();
    await dlgOf(page).waitFor();
    await scan(dlgOf(page), 'add');
    await scan(await openLibraryNew(page), 'library');
  });
}

test('keyboard: the bar opens with Enter, then Tab goes name, link, the buttons', async ({ page }) => {
  await size(page, 1440); await page.goto('/');
  const dlg = await openLibraryNew(page);
  await bar(dlg).focus();
  await page.keyboard.press('Enter');
  await expect(bar(dlg)).toHaveAttribute('aria-expanded', 'true');
  await dlg.getByLabel('Step 1 name').focus();
  await page.keyboard.press('Tab');
  await expect(dlg.getByLabel('Step 1 video link')).toBeFocused();
  await page.keyboard.press('Tab'); // Up is disabled on the first row
  await expect(dlg.getByRole('button', { name: 'Move step 1 down' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dlg.getByRole('button', { name: 'Remove step 1' })).toBeFocused();
});

test('steps typed in the Add form survive the name starting to match an existing exercise', async ({ page }) => {
  await size(page, 390); await page.goto('/');
  await page.click('#tab-program');
  await page.getByRole('button', { name: '+ Add exercise', exact: true }).click();
  const dlg = dlgOf(page); await dlg.waitFor();
  const ex = dlg.getByRole('combobox', { name: /Exercise/ });
  await ex.fill('Hack Squat Hold');
  await bar(dlg).click();
  await dlg.getByLabel('Step 1 name').fill('Box squat');
  await dlg.getByLabel('Step 2 name').fill('Hack squat');
  await ex.fill('Hack Squat'); // now the name of an existing exercise
  expect(await dlg.locator('.steprow .stepname').evaluateAll(els => els.map(e => e.value))).toEqual(['Box squat', 'Hack squat']);
});
