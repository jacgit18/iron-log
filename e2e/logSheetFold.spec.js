import { test, expect } from './fixtures.js';

// The new-log form (brief log-sheet-fold): the exercise's setup is behind a fold that is closed on open, and Cancel and Save stay on screen.
// Where things are drawn and what a closed fold does on Save cannot be shown by a node test; the field checks themselves are logSetup.test.ts.
const CARD = 'A-d1s1';

const openLog = async page => {
  await page.click(`#log-${CARD}-0`);
  const sheet = page.getByRole('dialog');
  await expect(sheet.locator('#f-d')).toBeVisible();
  return sheet;
};
const fold = sheet => sheet.getByRole('button', { name: /^Exercise setup/ });
const setupFields = sheet => [
  sheet.getByLabel('Video link (optional)'), sheet.getByLabel('Equipment'), sheet.getByRole('group', { name: 'Weight step (lb)' }),
  sheet.getByRole('textbox', { name: 'Machine max (lb)' }), sheet.getByRole('checkbox', { name: /default for this slot/ }), sheet.getByRole('checkbox', { name: /on cards with no phase/ }),
];
const fillSet = async (sheet, w, r) => {
  await sheet.locator('input[aria-label^="Set 1 weight"]').fill(String(w));
  await sheet.locator('input[aria-label^="Set 1 reps"]').fill(String(r));
};
const save = sheet => sheet.getByRole('button', { name: 'Save set' });

test('setup is behind a closed fold and the everyday fields stay out of it', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const sheet = await openLog(page);
  await expect(fold(sheet)).toHaveAttribute('aria-expanded', 'false');
  for (const f of setupFields(sheet)) await expect(f).toBeHidden();
  for (const f of [sheet.getByText('Target'), sheet.getByLabel('Phase'), sheet.getByLabel('1RM (lb)'), sheet.getByLabel('Date'), sheet.getByLabel('Set 1 weight in lb'), sheet.getByLabel('Note'), sheet.getByRole('checkbox', { name: /^Check off/ })]) await expect(f.first()).toBeVisible();

  await fold(sheet).click();
  await expect(fold(sheet)).toHaveAttribute('aria-expanded', 'true');
  for (const f of setupFields(sheet)) await expect(f).toBeVisible();

  await sheet.getByRole('button', { name: 'Cancel' }).click();
  await expect(fold(await openLog(page))).toHaveAttribute('aria-expanded', 'false'); // not remembered
});

// Both buttons wholly on screen, and no field of the sheet under the bar once that field has been scrolled to.
const barFits = async (page, sheet) => {
  for (const name of ['Cancel', 'Save set']) await expect(sheet.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
};
const covered = page => page.evaluate(() => {
  const sheet = document.querySelector('.sheet'); const bar = sheet.querySelector('.logbar');
  return [...sheet.querySelectorAll('input, select, button, .hist')].filter(el => !bar.contains(el) && el.offsetParent).filter(el => {
    el.scrollIntoView({ block: 'nearest' });
    return el.getBoundingClientRect().bottom > bar.getBoundingClientRect().top + 1;
  }).map(el => el.getAttribute('aria-label') || el.textContent || el.type);
});

for (const [w, h] of [[375, 812], [1280, 720]]) {
  test(`${w}px: Cancel and Save are on screen when the sheet opens and at the end, and cover no field`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    let sheet = await openLog(page); // one saved session, so Recent and Fill last are drawn too
    expect(await sheet.evaluate(el => getComputedStyle(el).scrollPaddingBottom)).toMatch(/^[1-9]\d*px$/); // what keeps a focused field above the bar
    await fillSet(sheet, 100, 8);
    await sheet.getByRole('checkbox', { name: /^Check off/ }).uncheck();
    await save(sheet).click();
    await expect(sheet).toHaveCount(0);
    sheet = await openLog(page);
    await barFits(page, sheet);
    await fold(sheet).click();
    await sheet.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await barFits(page, sheet);
    await sheet.evaluate(el => { el.scrollTop = 0; });
    expect(await covered(page)).toEqual([]);
  });
}

test('saving with the fold never opened leaves the link, equipment, step and max as they were', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  let sheet = await openLog(page);
  await fold(sheet).click();
  await sheet.getByLabel('Video link (optional)').fill('https://youtu.be/abc123');
  const equipment = sheet.getByLabel('Equipment');
  const other = await equipment.evaluate(el => [...el.options].map(o => o.value).find(v => v && v !== '__add' && v !== el.value)); // not what it already is
  await equipment.selectOption(other);
  await sheet.getByRole('group', { name: 'Weight step (lb)' }).getByRole('button', { name: '10', exact: true }).click();
  await sheet.getByRole('textbox', { name: 'Machine max (lb)' }).fill('200');
  await fillSet(sheet, 100, 8);
  await sheet.getByRole('checkbox', { name: /^Check off/ }).uncheck();
  await save(sheet).click();
  await expect(sheet).toHaveCount(0);

  sheet = await openLog(page);
  await fillSet(sheet, 105, 8);
  await sheet.getByRole('checkbox', { name: /^Check off/ }).uncheck();
  await save(sheet).click();
  await expect(sheet).toHaveCount(0);

  await page.reload();
  sheet = await openLog(page);
  await fold(sheet).click();
  await expect(sheet.getByLabel('Video link (optional)')).toHaveValue('https://youtu.be/abc123');
  await expect(sheet.getByLabel('Equipment')).toHaveValue(other);
  await expect(sheet.getByRole('group', { name: 'Weight step (lb)' }).getByRole('textbox')).toHaveValue('10');
  await expect(sheet.getByRole('textbox', { name: 'Machine max (lb)' })).toHaveValue('200');
});

for (const [what, type, message] of [
  ['video link', sheet => sheet.getByLabel('Video link (optional)').fill('youtube.com/abc'), 'Video link should start with'],
  ['weight step', sheet => sheet.getByRole('group', { name: 'Weight step (lb)' }).getByRole('textbox').fill('60'), 'up to 50'],
  ['machine max', sheet => sheet.getByRole('textbox', { name: 'Machine max (lb)' }).fill('abc'), 'up to 2000'],
]) {
  test(`a bad ${what} inside a closed fold opens it and shows the message`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const sheet = await openLog(page);
    await fold(sheet).click();
    await type(sheet);
    await fold(sheet).click();
    await fillSet(sheet, 100, 8);
    await save(sheet).click();
    await expect(fold(sheet)).toHaveAttribute('aria-expanded', 'true');
    await expect(sheet.locator('#log-err')).toContainText(message);
    await expect(sheet.locator('#log-err')).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => { const f = document.activeElement.getBoundingClientRect(); return f.bottom <= document.querySelector('.logbar').getBoundingClientRect().top + 1; })).toBe(true);
    await expect(sheet.locator('[id="log-setup"] :focus')).toHaveCount(1);
  });
}

test('Fill last sits under the sets, outside the pinned bar, and fills them', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  let sheet = await openLog(page);
  await fillSet(sheet, 100, 8);
  await sheet.getByRole('checkbox', { name: /^Check off/ }).uncheck();
  await save(sheet).click();
  await expect(sheet).toHaveCount(0);

  sheet = await openLog(page);
  await fillSet(sheet, 1, 1);
  const fill = sheet.locator('.setbox').getByRole('button', { name: /^Fill last:/ });
  await expect(sheet.locator('.logbar').getByRole('button', { name: /^Fill last/ })).toHaveCount(0);
  expect((await fill.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await fill.click();
  await expect(sheet.getByLabel('Set 1 weight in lb')).toHaveValue('100');
  await expect(sheet.getByLabel('Set 1 reps')).toHaveValue('8');
});
