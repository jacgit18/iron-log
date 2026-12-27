import { test, expect } from './fixtures.js';
// Phone stretch sections are bars since brief stretch-phone-sections (default: Pre open, Post closed); these tests were written for the full sections, so both start open here. e2e/stretchPhoneSections.spec.js tests the bars.
test.beforeEach(async ({ page }) => { await page.addInitScript(() => { for (const p of ['dynamic', 'static']) if (!localStorage.getItem('ironlog:secfold:' + p)) localStorage.setItem('ironlog:secfold:' + p, 'open'); }); });

// Brief stretch-phase-field (ADR 166), ported to the merged Board (part 2: Monday is Board column 2, stretches are edited in Program > Stretches). What a unit test cannot catch: the Phase field in the form, the two sections on the board and the one fold per section.
// The rules (phaseOf, the cleaner, move rules, tallies, the fold key) are unit tests in src/lib/stretchPhase.test.ts and occFoldOpen.test.ts.
const dlg = page => page.getByRole('dialog');
const openBoard = async page => { await page.goto('/'); await expect(page.locator('#sday-add-dynamic-1')).toBeAttached(); };
// Edit a stretch through the Program tab's Stretches section (a desktop's Day 2 is Monday), by its row's Edit button.
const editInProgram = async (page, rowText, day = 2) => {
  await page.click('#tab-program');
  await expect(page.locator('#pstr-title')).toBeVisible();
  await page.getByRole('group', { name: 'Jump to day' }).getByRole('button', { name: new RegExp(`Day ${day}`) }).click();
  await page.locator('.pstr .pstr-row').filter({ hasText: rowText }).first().getByRole('button', { name: /^Edit / }).click();
  await expect(dlg(page)).toBeVisible();
};
const addStretch = async (page, name, phase) => {
  await page.click('#sday-add-dynamic-1');
  await dlg(page).getByRole('combobox', { name: 'Name' }).fill(name);
  await dlg(page).getByRole('combobox', { name: 'Name' }).press('Tab'); // closes the picker's list
  if (phase) await dlg(page).getByRole('group', { name: 'Phase' }).getByRole('button', { name: phase, exact: true }).click();
  await dlg(page).getByRole('button', { name: 'Save' }).click();
  await expect(dlg(page)).toHaveCount(0);
};
const pre = (page, d = 1) => page.locator(`#sphase-dynamic-${d}`);
const post = (page, d = 1) => page.locator(`#sphase-static-${d}`);

test.describe('desktop', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test('each day is Pre-workout then Post-workout, no Dynamic or Static word, and an empty section says so', async ({ page }) => {
    await openBoard(page);
    const col = page.locator('#col-2 .stretchday');
    await expect(col.locator('.phname')).toHaveText(['Pre-workout', 'Post-workout']);
    expect((await col.allTextContents()).join(' ')).not.toMatch(/dynamic|static/i);
    await expect(pre(page)).toContainText('Nothing pre-workout on Monday'); // the starting list has no Warm-up group
    await expect(post(page).locator('article.card').first()).toBeVisible();
  });

  test('a new stretch defaults to Dynamic and shows under Pre-workout; Static moves it to Post-workout, and a reload keeps it', async ({ page }) => {
    await openBoard(page);
    await page.click('#sday-add-dynamic-1');
    const phase = dlg(page).getByRole('group', { name: 'Phase' });
    await expect(phase.getByRole('button', { name: 'Dynamic', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(phase.getByRole('button', { name: 'Static', exact: true })).toHaveAttribute('aria-pressed', 'false');
    await dlg(page).getByRole('button', { name: 'Cancel' }).click();
    await addStretch(page, 'Hip Opener');
    await expect(pre(page).locator('.strrow').filter({ hasText: 'Hip Opener' })).toHaveCount(1);
    await expect(pre(page)).not.toContainText('Nothing pre-workout');
    await editInProgram(page, 'Hip Opener');
    await dlg(page).getByRole('group', { name: 'Phase' }).getByRole('button', { name: 'Static', exact: true }).click();
    await dlg(page).getByRole('button', { name: 'Save' }).click();
    await expect(dlg(page)).toHaveCount(0);
    await page.click('#tab-board');
    await expect(post(page).locator('.strrow').filter({ hasText: 'Hip Opener' })).toHaveCount(1);
    await expect(pre(page).locator('.strrow').filter({ hasText: 'Hip Opener' })).toHaveCount(0);
    await page.reload();
    await page.click('#tab-board');
    await expect(post(page).locator('.strrow').filter({ hasText: 'Hip Opener' })).toHaveCount(1);
    await editInProgram(page, 'Hip Opener'); // the form reopens on the saved phase
    await expect(dlg(page).getByRole('group', { name: 'Phase' }).getByRole('button', { name: 'Static', exact: true })).toHaveAttribute('aria-pressed', 'true');
  });

  test('the Warm-up group is first in Pre-workout and a stretch added to it reads Dynamic', async ({ page }) => {
    await openBoard(page);
    await page.click('#sday-add-dynamic-1');
    await dlg(page).getByRole('combobox', { name: 'Name' }).fill('Arm Swings');
    await dlg(page).getByRole('combobox', { name: 'Name' }).press('Tab');
    await dlg(page).getByLabel('Group').fill('Warm-up');
    await dlg(page).getByRole('button', { name: 'Save' }).click();
    await expect(pre(page).locator('article.card').first()).toHaveAttribute('aria-label', 'Warm-up, Every day');
    await expect(pre(page).locator('.strrow').filter({ hasText: 'Arm Swings' })).toHaveCount(1);
  });

  test('Warm-up in both phases is two cards, neither with an Add button; the form has the Group and Phase fields', async ({ page }) => {
    await openBoard(page);
    for (const [name, phase] of [['Arm Swings', 'Dynamic'], ['Leg Kicks', 'Static']]) {
      await page.click(`#sday-add-${phase.toLowerCase() === 'dynamic' ? 'dynamic' : 'static'}-1`);
      await dlg(page).getByRole('combobox', { name: 'Name' }).fill(name);
      await dlg(page).getByRole('combobox', { name: 'Name' }).press('Tab');
      await dlg(page).getByLabel('Group').fill('Warm-up');
      await dlg(page).getByRole('group', { name: 'Phase' }).getByRole('button', { name: phase, exact: true }).click();
      await dlg(page).getByRole('button', { name: 'Save' }).click();
      await expect(dlg(page)).toHaveCount(0);
    }
    await expect(pre(page).locator('article.card').first()).toHaveAttribute('aria-label', 'Warm-up, Every day');
    await expect(post(page).locator('article.card').first()).toHaveAttribute('aria-label', 'Warm-up, Every day');
    await expect(page.locator('#col-2 [id^="warmadd-"]')).toHaveCount(0);
    await expect(page.locator('#col-2 .stretchday').getByRole('button', { name: 'Add', exact: true })).toHaveCount(0);
  });

  test('an old stretch moved to the Warm-up group without touching Phase reads Dynamic (nothing was stored for it)', async ({ page }) => {
    await openBoard(page);
    await page.click('#tab-program');
    await page.getByRole('group', { name: 'Jump to day' }).getByRole('button', { name: /Day 2/ }).click();
    await page.locator('.pstr [aria-labelledby="pstr-h-static"] .pstr-row').first().getByRole('button', { name: /^Edit / }).click();
    await dlg(page).getByLabel('Group').fill('Warm-up');
    await dlg(page).getByRole('button', { name: 'Save' }).click();
    await expect(dlg(page)).toHaveCount(0);
    await page.click('#tab-board');
    await expect(pre(page).locator('article.card').first()).toHaveAttribute('aria-label', 'Warm-up, Every day');
  });

  test("a section heading is a plain heading: no count and no tick-all button", async ({ page }) => {
    await openBoard(page);
    await addStretch(page, 'Hip Opener');
    await expect(page.locator('#col-2 .phhead button')).toHaveCount(0);
    await expect(page.locator('#sphall-dynamic-1')).toHaveCount(0);
    await expect(pre(page).locator('.strrow input.chk')).toHaveCount(0);
  });

  test('Occasional shows as a pill in the section of its phase', async ({ page }) => {
    await openBoard(page);
    await expect(post(page).locator('.occpill').first()).toBeVisible(); // the starting Occasional stretches read Static
    await expect(pre(page).locator('.occpill')).toHaveCount(0);
  });
});

const seed = (page, items) => page.addInitScript(i => localStorage.setItem('ironlog:stretches/main', JSON.stringify({ items: i, experiments: [] })), items);
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('ironlog:stretches/main')).items);

test.describe('saving and cards (desktop)', () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test('saving an old stretch without touching Phase stores no phase; choosing one stores it', async ({ page }) => {
    await seed(page, [{ id: 'old', n: 'Old Hip', group: 'Hips', tier: 'primary' }, { id: 'warm:w', n: 'Old Warm', group: 'Warm-up', tier: 'primary' }]);
    await openBoard(page);
    await page.click('#tab-program');
    await page.locator('[id="pstr-edit-old"]').click();
    await expect(dlg(page).getByRole('group', { name: 'Phase' }).getByRole('button', { name: 'Static', exact: true })).toHaveAttribute('aria-pressed', 'true'); // read, not stored
    await dlg(page).getByRole('textbox', { name: 'Name' }).fill('Old Hip Renamed');
    await dlg(page).getByRole('button', { name: 'Save' }).click();
    await expect(dlg(page)).toHaveCount(0);
    await page.locator('[id="pstr-edit-warm:w"]').click();
    await dlg(page).getByLabel('Note (optional)').fill('x');
    await dlg(page).getByRole('button', { name: 'Save' }).click();
    await expect(dlg(page)).toHaveCount(0);
    const items = await stored(page);
    expect(items.map(i => [i.id, i.n, 'phase' in i])).toEqual([['old', 'Old Hip Renamed', false], ['warm:w', 'Old Warm', false]]);
    await page.locator('[id="pstr-edit-old"]').click();
    await dlg(page).getByRole('group', { name: 'Phase' }).getByRole('button', { name: 'Dynamic', exact: true }).click();
    await dlg(page).getByRole('button', { name: 'Save' }).click();
    await expect(dlg(page)).toHaveCount(0);
    expect((await stored(page)).find(i => i.id === 'old').phase).toBe('dynamic');
  });

  test('the Warm-up group in both phases is two cards; every id on the page stays unique', async ({ page }) => {
    await seed(page, [{ id: 'warm:a', n: 'Arm Circles', group: 'Warm-up', tier: 'primary' }, { id: 'warm:b', n: 'Hip Rocks', group: 'Warm-up', tier: 'primary', phase: 'static' }]);
    await openBoard(page);
    await expect(pre(page).locator('article.card')).toHaveCount(1);
    await expect(post(page).locator('article.card')).toHaveCount(1);
    const dupes = await page.evaluate(() => { const ids = [...document.querySelectorAll('[id]')].map(e => e.id); return ids.filter((x, i) => ids.indexOf(x) !== i); });
    expect(dupes).toEqual([]);
  });

  test('a day with only Occasional stretches shows both sections, not the No stretches line', async ({ page }) => {
    await seed(page, [{ id: 'o', n: 'Rare One', group: 'Hips', tier: 'secondary' }]);
    await openBoard(page);
    await expect(page.locator('#col-2 .stretchday').first()).not.toContainText('No stretches on Monday yet');
    await expect(pre(page)).toContainText('Nothing pre-workout on Monday');
    await expect(post(page)).toContainText('Nothing post-workout on Monday');
    await expect(post(page).locator('.occpill')).toHaveCount(1);
  });
});

test.describe('phone: one Occasional fold per section', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('Post-workout holds the starting Occasional ones; opening it leaves Pre-workout closed and is remembered per day and section', async ({ page }) => {
    await openBoard(page);
    const d = await page.evaluate(() => Number(document.querySelector('.col.sel').id.replace('col-', '')) - 1);
    const post = page.locator(`#socc-btn-static-${d}`);
    await expect(page.locator(`#socc-btn-dynamic-${d}`)).toHaveCount(0); // nothing Occasional is Dynamic yet: no fold
    await expect(post).toHaveAttribute('aria-expanded', 'false');
    await post.click();
    await expect(post).toHaveAttribute('aria-expanded', 'true');
    await page.reload();
    await expect(page.locator(`#socc-btn-static-${d}`)).toHaveAttribute('aria-expanded', 'true');
    const other = (d + 1) % 7;
    await page.locator(`#daytab-${other + 1}`).click();
    await expect(page.locator(`#socc-btn-static-${other}`)).toHaveAttribute('aria-expanded', 'false');
  });

  test('an Occasional stretch set to Dynamic gets its own fold in Pre-workout', async ({ page }) => {
    await openBoard(page);
    const d = await page.evaluate(() => Number(document.querySelector('.col.sel').id.replace('col-', '')) - 1);
    await page.click(`#sday-add-dynamic-${d}`);
    await dlg(page).getByRole('combobox', { name: 'Name' }).fill('Leg Swings Now');
    await dlg(page).getByRole('combobox', { name: 'Name' }).press('Tab');
    await dlg(page).getByLabel('How often').selectOption('sometimes');
    await dlg(page).getByRole('button', { name: 'Save' }).click();
    const fold = page.locator(`#socc-btn-dynamic-${d}`);
    await expect(fold).toContainText('Occasional');
    await expect(fold).toContainText('1');
    await expect(fold).not.toContainText('0/1');
    await expect(fold).toHaveAttribute('aria-expanded', 'false');
  });
});
