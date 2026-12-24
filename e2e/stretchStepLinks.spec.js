import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';

// Each step of a progression stretch can have its own video link (brief stretch-step-links, ADR 154 amended): the editor is the one box, one step per line with the link last, the board shows a round play button beside the current step and on each All steps line that has a link.
const NAMES = ['Box Elevated Lowering pistol squat', 'Box Elevated Raising pistol squat', 'Hand-on-wall pistol squat', 'TRX Assisted Pistol Squat', 'Barbell Pistol Squat'];
const WALL = 'https://www.youtube.com/watch?v=wall';
const TRX = 'https://youtu.be/trx';
// Step 3 and 4 have links; the first stretch is stored the old way (plain strings) in the legacy test.
const linked = NAMES.map((n, i) => ({ n, ...(i === 2 ? { url: WALL } : i === 3 ? { url: TRX } : {}) }));
const seed = (page, steps, step) => page.addInitScript(([steps, step]) => {
  if (localStorage.getItem('ironlog:stretches/main')) return;
  const items = [{ id: 'pistol', n: 'Pistol Squat Program', group: 'Squatting', tier: 'primary', url: 'https://youtu.be/whole', steps, ...(step ? { step } : {}) }];
  localStorage.setItem('ironlog:stretches/main', JSON.stringify({ items, experiments: [] }));
}, [steps, step]);
const open = async (page, width = 390) => {
  await page.setViewportSize({ width, height: width < 700 ? 844 : 1000 });
  await page.reload();
  await page.getByText('Stretches', { exact: true }).first().click();
  await expect(page.locator('.col.sel .strrow').first()).toBeVisible();
};
const marker = page => page.locator('.col.sel .stepmark');

for (const [name, width] of [['phone', 390], ['desktop', 1440]]) {
  test(`${name}: the play button shows beside a step with a link only, and each All steps line has its own`, async ({ page }) => {
    await seed(page, linked, 2);
    await open(page, width);
    const line = marker(page).locator('.stepline');
    await expect(line.locator('a.watch')).toHaveCount(0); // step 2 has no link: none
    await page.locator('.col.sel').getByRole('button', { name: /Next step/ }).click();
    await expect(marker(page).locator('.steppill')).toHaveText('Step 3 of 5 · Hand-on-wall pistol squat');
    const play = line.locator('a.watch');
    await expect(play).toHaveAttribute('href', WALL);
    await expect(play).toHaveAttribute('aria-label', 'Watch on YouTube: step 3, Hand-on-wall pistol squat (opens in a new tab)');
    expect((await play.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect((await play.boundingBox()).width).toBeGreaterThanOrEqual(44);
    await page.locator('.col.sel').getByRole('button', { name: /Next step/ }).click();
    await expect(line.locator('a.watch')).toHaveAttribute('href', TRX);
    await marker(page).getByRole('button', { name: /All steps/ }).click();
    const lis = marker(page).locator('ol li');
    await expect(lis.locator('a.watch')).toHaveCount(2);
    await expect(lis.nth(2).locator('a.watch')).toHaveAttribute('href', WALL);
    await expect(lis.nth(0).locator('a.watch')).toHaveCount(0);
    // the stretch's own link on the day row is still there
    await expect(page.locator('.col.sel .strrow').filter({ hasText: 'Pistol Squat Program' }).locator('a.watch-icon[href="https://youtu.be/whole"]')).toHaveCount(1);
  });
}

test('steps stored as plain strings (before step links) still show, with no play button', async ({ page }) => {
  await seed(page, NAMES, 2);
  await open(page);
  await expect(marker(page).locator('.steppill')).toHaveText('Step 2 of 5 · Box Elevated Raising pistol squat');
  await expect(marker(page).locator('a.watch')).toHaveCount(0);
});

test('axe is clean with links showing, in light and dark', async ({ page }) => {
  await seed(page, linked, 3);
  await open(page);
  await marker(page).getByRole('button', { name: /All steps/ }).click();
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    const axe = await new AxeBuilder({ page }).include('.col.sel').analyze();
    expect(axe.violations, scheme).toEqual([]);
  }
});

test('the editor: the link is the last word of a line, a bad link is refused, and the current step follows its name', async ({ page }) => {
  await seed(page, NAMES.map(n => ({ n })), 3);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.click('#tab-program');
  await page.getByRole('button', { name: 'Stretches', exact: true }).click();
  await page.click('#slib-pistol');
  const dlg = page.getByRole('dialog');
  const box = dlg.getByLabel('Progression steps (optional)');
  await expect(box).toHaveValue(NAMES.join('\n'));
  expect((await box.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await box.fill(NAMES.map((n, i) => (i === 2 ? `${n} ftp://nope` : n)).join('\n'));
  await dlg.getByRole('button', { name: 'Save' }).click();
  await expect(dlg.getByRole('alert')).toContainText('Step 3: video link should start with http');
  // problems that need no count show as you type: a second link, a name that is too long
  await box.fill(`one\ntwo ${WALL} ${TRX}`);
  await expect(dlg.locator('#stretch-steps-live')).toContainText('one video link per step');
  await box.fill(`one\n${'x'.repeat(61)}`);
  await expect(dlg.locator('#stretch-steps-live')).toContainText('Keep step 2 under 61');
  await box.fill(NAMES.map((n, i) => (i === 2 ? `${n} ftp://nope` : n)).join('\n'));
  // link last on the line, with a space or a bar; the third step (Hand-on-wall) moves to the top and is still the current one
  await box.fill([`${NAMES[2]} | ${WALL}`, NAMES[0], NAMES[1], `${NAMES[3]} ${TRX}`].join('\n'));
  const axe = await new AxeBuilder({ page }).include('[role=dialog]').analyze();
  expect(axe.violations).toEqual([]);
  await dlg.getByRole('button', { name: 'Save' }).click();
  await expect(dlg).toHaveCount(0);
  await page.click('#tab-board');
  await page.getByText('Stretches', { exact: true }).first().click();
  await expect(marker(page).locator('.steppill')).toHaveText('Step 1 of 4 · Hand-on-wall pistol squat');
  await expect(marker(page).locator('.stepline a.watch')).toHaveAttribute('href', WALL);
  await page.reload();
  await page.getByText('Stretches', { exact: true }).first().click();
  await expect(marker(page).locator('.steppill')).toHaveText('Step 1 of 4 · Hand-on-wall pistol squat');
  // reopening shows the links back in the box
  await page.click('#tab-program');
  await page.getByRole('button', { name: 'Stretches', exact: true }).click();
  await page.click('#slib-pistol');
  await expect(page.getByRole('dialog').getByLabel('Progression steps (optional)')).toHaveValue([`${NAMES[2]} ${WALL}`, NAMES[0], NAMES[1], `${NAMES[3]} ${TRX}`].join('\n'));
});

test('clearing the box makes it an ordinary stretch again', async ({ page }) => {
  await seed(page, linked, 2);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.reload();
  await page.click('#tab-program');
  await page.getByRole('button', { name: 'Stretches', exact: true }).click();
  await page.click('#slib-pistol');
  const dlg = page.getByRole('dialog');
  await dlg.getByLabel('Progression steps (optional)').fill('');
  await dlg.getByRole('button', { name: 'Save' }).click();
  await expect(dlg).toHaveCount(0);
  await page.click('#tab-board');
  await page.getByText('Stretches', { exact: true }).first().click();
  await expect(page.locator('.stepmark')).toHaveCount(0);
});
