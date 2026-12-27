import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';
// Phone stretch sections are bars since brief stretch-phone-sections (default: Pre open, Post closed); these tests were written for the full sections, so both start open here. e2e/stretchPhoneSections.spec.js tests the bars.
test.beforeEach(async ({ page }) => { await page.addInitScript(() => { for (const p of ['dynamic', 'static']) if (!localStorage.getItem('ironlog:secfold:' + p)) localStorage.setItem('ironlog:secfold:' + p, 'open'); }); });

// Each step of a progression stretch can have its own video link (brief stretch-step-links, ADR 154 amended): the editor has a row per step with its own link box, the board shows a round play button beside the current step and on each All steps line that has a link.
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
// The Board column that holds the stretch: the selected day on a phone, Sunday's column on a desktop (the stretch is on every day). Stretches are edited in Program > Stretches (`#pstr-edit-pistol`).
const colOf = page => page.locator((page.viewportSize()?.width ?? 0) < 700 ? '.col.sel' : '#col-1');
const open = async (page, width = 390) => {
  await page.setViewportSize({ width, height: width < 700 ? 844 : 1000 });
  await page.reload();
  await expect(colOf(page).locator('.strrow').first()).toBeVisible();
};
const marker = page => colOf(page).locator('.stepmark');
const editPistol = async page => { await page.click('#tab-program'); await page.locator('#pstr-edit-pistol').click(); return page.getByRole('dialog'); };

for (const [name, width] of [['phone', 390], ['desktop', 1440]]) {
  test(`${name}: the play button shows beside a step with a link only, and each All steps line has its own`, async ({ page }) => {
    await seed(page, linked, 2);
    await open(page, width);
    const line = marker(page).locator('.stepline');
    await expect(line.locator('a.watch')).toHaveCount(0); // step 2 has no link: none
    await colOf(page).getByRole('button', { name: /Next step/ }).click();
    await expect(marker(page).locator('.stepcap')).toHaveText('Step 3 of 5 · Hand-on-wall pistol squat');
    const play = line.locator('a.watch');
    await expect(play).toHaveAttribute('href', WALL);
    await expect(play).toHaveAttribute('aria-label', 'Watch on YouTube: step 3, Hand-on-wall pistol squat (opens in a new tab)');
    expect((await play.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect((await play.boundingBox()).width).toBeGreaterThanOrEqual(44);
    await colOf(page).getByRole('button', { name: /Next step/ }).click();
    await expect(line.locator('a.watch')).toHaveAttribute('href', TRX);
    await marker(page).getByRole('button', { name: /All steps/ }).click();
    const lis = marker(page).locator('ol li');
    await expect(lis.locator('a.watch')).toHaveCount(2);
    await expect(lis.nth(2).locator('a.watch')).toHaveAttribute('href', WALL);
    await expect(lis.nth(0).locator('a.watch')).toHaveCount(0);
    // the stretch's own link on the day row is still there
    await expect(colOf(page).locator('.strrow').filter({ hasText: 'Pistol Squat Program' }).locator('a.watch-icon[href="https://youtu.be/whole"]')).toHaveCount(1);
  });
}

// The stretch's own video link and a step's link are the same round button: same size, and the row's and the step's end at the same right edge as the Back and Next buttons' column (layout A).
for (const [name, width] of [['phone', 390], ['desktop', 1440]]) {
  test(`${name}: the stretch's play button and a step's play button are the same size, and every video link on the Stretches board is an icon`, async ({ page }) => {
    await seed(page, linked, 3);
    await open(page, width);
    const row = colOf(page).locator('.strrow').filter({ hasText: 'Pistol Squat Program' });
    const own = await row.locator('.exname a.watch-icon').boundingBox();
    const step = await marker(page).locator('.stepline a.watch-icon').boundingBox();
    expect(Math.round(own.width)).toBe(Math.round(step.width));
    expect(Math.round(own.height)).toBe(Math.round(step.height));
    const next = await marker(page).getByRole('button', { name: /^Next step/ }).boundingBox();
    expect(Math.abs((next.x + next.width) - (own.x + own.width)), "the row's play button and Next end on the same line").toBeLessThanOrEqual(1);
    expect(step.x + step.width).toBeLessThanOrEqual(next.x + 1); // the step's play button sits just left of Back and Next on the same line
    await expect(colOf(page).locator('.stretchday a.watch-compact, .stretchday a.watch-large')).toHaveCount(0); // the workout cards' own Watch links are not stretches
  });
}

test('steps stored as plain strings (before step links) still show, with no play button', async ({ page }) => {
  await seed(page, NAMES, 2);
  await open(page);
  await expect(marker(page).locator('.stepcap')).toHaveText('Step 2 of 5 · Box Elevated Raising pistol squat');
  await expect(marker(page).locator('a.watch')).toHaveCount(0);
});

test('axe is clean with links showing, in light and dark', async ({ page }) => {
  await seed(page, linked, 3);
  await open(page);
  await marker(page).getByRole('button', { name: /All steps/ }).click();
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    const axe = await new AxeBuilder({ page }).include((page.viewportSize()?.width ?? 0) < 700 ? '.col.sel' : '#col-1').analyze();
    expect(axe.violations, scheme).toEqual([]);
  }
});

test('the editor shows each step\'s link in its own box and saves it', async ({ page }) => {
  await seed(page, linked, 3);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  const dlg = await editPistol(page);
  await expect(dlg.getByLabel('Step 3 video link')).toHaveValue(WALL);
  await expect(dlg.getByLabel('Step 4 video link')).toHaveValue(TRX);
  await expect(dlg.getByLabel('Step 1 video link')).toHaveValue('');
  await dlg.getByLabel('Step 2 video link').fill(`${WALL}`.replace('wall', 'raise'));
  await dlg.getByRole('button', { name: 'Save' }).click();
  await expect(dlg).toHaveCount(0);
  await page.click('#tab-board');
  await expect(marker(page).locator('.stepcap')).toHaveText('Step 3 of 5 · Hand-on-wall pistol squat'); // the step did not move
  await expect(marker(page).locator('.stepline a.watch')).toHaveAttribute('href', WALL);
  await marker(page).getByRole('button', { name: /All steps/ }).click();
  await expect(marker(page).locator('ol li').nth(1).locator('a.watch')).toHaveAttribute('href', 'https://www.youtube.com/watch?v=raise');
});

test('removing every step makes it an ordinary stretch again', async ({ page }) => {
  await seed(page, linked, 2);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.reload();
  const dlg = await editPistol(page);
  for (let i = 5; i >= 1; i--) await dlg.getByRole('button', { name: `Remove step ${i}` }).click();
  await dlg.getByRole('button', { name: 'Save' }).click();
  await expect(dlg).toHaveCount(0);
  await page.click('#tab-board');
  await expect(page.locator('.stepmark')).toHaveCount(0);
});
