import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';
// Phone stretch sections are bars since brief stretch-phone-sections (default: Pre open, Post closed); these tests were written for the full sections, so both start open here. e2e/stretchPhoneSections.spec.js tests the bars.
test.beforeEach(async ({ page }) => { await page.addInitScript(() => { for (const p of ['dynamic', 'static']) if (!localStorage.getItem('ironlog:secfold:' + p)) localStorage.setItem('ironlog:secfold:' + p, 'open'); }); });

// The stretch editor's progression steps are a row per step (brief stretch-step-rows, ADR 154 amended): a name, an optional link, Up, Down and Remove.
// Logic (row moves, the current step following its row, the checks) is in src/shared/stretchSteps.test.ts; this checks the wiring, layout and keyboard.
const NAMES = ['Box Elevated Lowering pistol squat', 'Box Elevated Raising pistol squat', 'Hand-on-wall pistol squat', 'TRX Assisted Pistol Squat', 'Barbell Pistol Squat'];
const WALL = 'https://www.youtube.com/watch?v=wall';
const seed = (page, steps, step) => page.addInitScript(([steps, step]) => {
  if (localStorage.getItem('ironlog:stretches/main')) return;
  const items = [{ id: 'pistol', n: 'Pistol Squat Program', group: 'Squatting', tier: 'primary', steps, ...(step ? { step } : {}) }];
  localStorage.setItem('ironlog:stretches/main', JSON.stringify({ items, experiments: [] }));
}, [steps, step]);
const openEditor = async (page, width) => {
  await page.setViewportSize({ width, height: width < 700 ? 844 : 1000 });
  await page.reload();
  await page.click('#tab-program'); // stretches are edited in Program > Stretches (merged Board part 2)
  await page.locator('#pstr-edit-pistol').click();
  const dlg = page.getByRole('dialog');
  await dlg.waitFor(); // the sheet loads lazily; a slow runner must not measure or scan before it is there
  return dlg;
};
const names = async dlg => { await dlg.locator('.steprow').first().waitFor(); return dlg.locator('.steprow .stepname').evaluateAll(els => els.map(e => e.value)); };
const board = async page => {
  await page.click('#tab-board');
  return page.locator((page.viewportSize()?.width ?? 0) < 700 ? '.col.sel .stepmark' : '#col-1 .stepmark');
};

for (const [name, width] of [['phone', 390], ['desktop', 1440]]) {
  test(`${name}: add, name and link, move, remove, save, reopen, and the board shows the play button`, async ({ page }) => {
    await seed(page, NAMES.slice(0, 3).map(n => ({ n })), 2);
    const dlg = await openEditor(page, width);
    expect(await names(dlg)).toEqual(NAMES.slice(0, 3));
    // add a fourth step with a link
    await dlg.getByRole('button', { name: 'Add step' }).click();
    await expect(dlg.getByLabel('Step 4 name')).toBeFocused();
    await page.keyboard.type(NAMES[3]);
    await dlg.getByLabel('Step 4 video link').fill(WALL);
    // move the current step (2) down, then the new one up past it: the current step is still the Raising one
    await dlg.getByRole('button', { name: 'Move step 2 down' }).click();
    await expect(dlg.getByRole('button', { name: 'Move step 3 down' })).toBeFocused(); // focus follows the moved row
    await dlg.getByRole('button', { name: 'Move step 4 up' }).click();
    expect(await names(dlg)).toEqual([NAMES[0], NAMES[2], NAMES[3], NAMES[1]]);
    // remove the first step
    await dlg.getByRole('button', { name: 'Remove step 1' }).click();
    expect(await names(dlg)).toEqual([NAMES[2], NAMES[3], NAMES[1]]);
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(dlg).toHaveCount(0);
    const mark = await board(page);
    await expect(mark.locator('.stepcap')).toHaveText(`Step 3 of 3 · ${NAMES[1]}`);
    await mark.getByRole('button', { name: /All steps/ }).click();
    await expect(mark.locator('ol li').nth(1).locator('a.watch')).toHaveAttribute('href', WALL);
    await page.reload();
    const again = await openEditor(page, width);
    expect(await names(again)).toEqual([NAMES[2], NAMES[3], NAMES[1]]);
    await expect(again.getByLabel('Step 2 video link')).toHaveValue(WALL);
  });
}

test('the name is limited to 60 characters as you type, a bad link names its step, empty rows are ignored', async ({ page }) => {
  await seed(page, NAMES.slice(0, 3).map(n => ({ n })));
  const dlg = await openEditor(page, 390);
  const first = dlg.getByLabel('Step 1 name');
  await first.fill('x'.repeat(80));
  await expect(first).toHaveValue('x'.repeat(60));
  await first.fill(NAMES[0]);
  await dlg.getByLabel('Step 2 video link').fill('ftp://nope');
  await expect(dlg.locator('#stretch-steps-live')).toContainText('Step 2: video link should start with http');
  await dlg.getByRole('button', { name: 'Save' }).click();
  await expect(dlg.getByRole('alert')).toContainText('Step 2: video link should start with http');
  await dlg.getByLabel('Step 2 video link').fill('');
  await dlg.getByLabel('Step 2 name').fill(`see ${WALL}`);
  await expect(dlg.locator('#stretch-steps-live')).toContainText('Step 2: put the video link in its own box');
  await dlg.getByLabel('Step 2 name').fill(NAMES[1]);
  await dlg.getByRole('button', { name: 'Add step' }).click(); // an empty row
  await dlg.getByRole('button', { name: 'Save' }).click();
  await expect(dlg).toHaveCount(0);
  await page.click('#tab-program');
  await page.locator('#pstr-edit-pistol').click();
  await expect(page.getByRole('dialog').locator('.steprow')).toHaveCount(3);
});

test('the Add button stops at 12 steps and the first and last rows cannot move out', async ({ page }) => {
  await seed(page, NAMES.map(n => ({ n })));
  const dlg = await openEditor(page, 390);
  for (let i = 6; i <= 12; i++) await dlg.getByRole('button', { name: 'Add step' }).click();
  await expect(dlg.locator('.steprow')).toHaveCount(12);
  await expect(dlg.getByRole('button', { name: 'Add step' })).toBeDisabled();
  await expect(dlg.getByRole('button', { name: 'Move step 1 up' })).toBeDisabled();
  await expect(dlg.getByRole('button', { name: 'Move step 12 down' })).toBeDisabled();
});

for (const [name, width] of [['phone', 390], ['desktop', 1440]]) {
  test(`${name}: the rows have 44px targets and axe is clean in light and dark`, async ({ page }) => {
    await seed(page, NAMES.map((n, i) => ({ n, ...(i === 2 ? { url: WALL } : {}) })), 3);
    const dlg = await openEditor(page, width);
    await dlg.locator('.steprow').first().waitFor(); // evaluateAll does not wait, so wait for the rows first
    const boxes = await dlg.locator('.steprow input, .steprow button, .stepadd').evaluateAll(els => els.filter(e => !e.disabled).map(e => { const r = e.getBoundingClientRect(); return [r.width, r.height]; }));
    for (const [w, h] of boxes) { expect(h).toBeGreaterThanOrEqual(43.5); expect(w).toBeGreaterThanOrEqual(43.5); }
    // nothing spills past the sheet
    const over = await dlg.locator('.steprow').evaluateAll((els, sheet) => els.some(e => e.scrollWidth > e.clientWidth + 1), null);
    expect(over).toBe(false);
    for (const scheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: scheme });
      const axe = await new AxeBuilder({ page }).include('[role=dialog]').analyze();
      expect(axe.violations, scheme).toEqual([]);
    }
  });
}

test('keyboard: Tab goes name, link, then the buttons; Enter on a button moves the row', async ({ page }) => {
  await seed(page, NAMES.slice(0, 3).map(n => ({ n })));
  const dlg = await openEditor(page, 1440);
  await dlg.getByLabel('Step 2 name').focus();
  await page.keyboard.press('Tab');
  await expect(dlg.getByLabel('Step 2 video link')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dlg.getByRole('button', { name: 'Move step 2 up' })).toBeFocused();
  await page.keyboard.press('Enter');
  expect(await names(dlg)).toEqual([NAMES[1], NAMES[0], NAMES[2]]);
  await expect(dlg.getByRole('button', { name: 'Move step 1 down' })).toBeFocused(); // the row moved; focus stays on its button (its up is now disabled)
});

test('removing the current step keeps its number counted without empty rows above it', async ({ page }) => {
  await seed(page, NAMES.map(n => ({ n })), 2); // on step 2
  const dlg = await openEditor(page, 1440);
  await dlg.getByRole('button', { name: 'Add step' }).click();
  for (let i = 6; i > 1; i--) await dlg.getByRole('button', { name: `Move step ${i} up` }).click(); // an empty row now leads the list
  expect(await names(dlg)).toEqual(['', ...NAMES]);
  await dlg.getByRole('button', { name: 'Remove step 3' }).click(); // the current step's row
  await dlg.getByRole('button', { name: 'Save' }).click();
  await expect(dlg).toHaveCount(0);
  const mark = await board(page);
  await expect(mark.locator('.stepcap')).toHaveText(`Step 2 of 4 · ${NAMES[2]}`); // the step that took its place, not one further on
});

test('a link pasted into the name box moves to the link box, and a too-long name is never cut silently', async ({ page }) => {
  await seed(page, NAMES.slice(0, 3).map(n => ({ n })));
  const dlg = await openEditor(page, 390);
  const paste = (loc, text) => loc.evaluate((el, t) => { const dt = new DataTransfer(); dt.setData('text', t); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }, text);
  const long = 'https://www.youtube.com/watch?v=' + 'abcdefghij'.repeat(8);
  await dlg.getByLabel('Step 2 name').fill('');
  await paste(dlg.getByLabel('Step 2 name'), long);
  await expect(dlg.getByLabel('Step 2 video link')).toHaveValue(long); // whole, past the 60 the name field allows
  await expect(dlg.getByLabel('Step 2 name')).toHaveValue('');
  await dlg.getByLabel('Step 2 name').fill('Wall');
  await paste(dlg.getByLabel('Step 2 name'), ' slow https://youtu.be/x');
  await expect(dlg.getByLabel('Step 2 name')).toHaveValue('Wall slow');
  await expect(dlg.getByLabel('Step 2 video link')).toHaveValue('https://youtu.be/x');
  await dlg.getByLabel('Step 1 name').fill('');
  await paste(dlg.getByLabel('Step 1 name'), 'y'.repeat(50) + ' https://youtu.be/y ' + 'z'.repeat(20));
  await expect(dlg.locator('#stretch-steps-live')).toContainText('Keep step 1 under 61'); // kept whole, with its error
  expect((await dlg.getByLabel('Step 1 name').inputValue()).length).toBe(50 + 1 + 20);
  await dlg.getByLabel('Step 1 name').fill(NAMES[0]);
  await dlg.getByLabel('Step 3 video link').fill('Https://youtu.be/cap'); // a phone's capital H
  await dlg.getByRole('button', { name: 'Save' }).click();
  await expect(dlg).toHaveCount(0);
});
