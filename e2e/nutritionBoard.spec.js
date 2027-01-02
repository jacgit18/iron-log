import { test, expect } from './fixtures.js';
import { closeSheet, openAdd, openDayCol, openDrink, openNutrition, todayCol } from './nutritionBoardHelpers.js';

// Nutrition as one week board (brief nutrition-board). The rules (which days a week holds, the four meters (eaten only, the plan as a line on a day ahead), the meal pick by time, the hydration lines) are node tests (src/lib/nutritionBoard.test.ts);
// this covers the wiring and layout: the board and its week switcher, the toolbar's target day, the add sheet, the drink sheet, supplements on any day, the phone stepper, Back. The fixed clock is Thursday 2026-09-24, 18:30.
const TODAY = '2026-09-24';
const col = (page, day) => page.locator(`.nb-col[data-day="${day}"]`);
const meter = (c, name) => c.getByRole('img', { name: new RegExp(`^${name} `) });
const mk = (id, n, cat, kcal, p) => ({ id, n, cat, ing: [{ n: 'x' }], steps: ['Cook.'], kcal, p });
// Seeds are written after the first load, then the page reloads (fixtures.js has already opened the app).
const seedRecipes = async page => { await page.evaluate(l => localStorage.setItem('ironlog:recipes/main', JSON.stringify({ schema: 1, items: l })), [mk('chili', 'Chili', 'protein', 400, 30)]); await page.reload(); };
const seedSupps = async page => {
  await page.evaluate(() => localStorage.setItem('ironlog:supplements/main', JSON.stringify({ waterGoal: 64, waterMode: 'weight', water: {}, boost: {}, taken: {}, items: [
    { id: 'creatine', n: 'Creatine', slot: 'morning', dose: '5 g' }, { id: 'magnesium', n: 'Magnesium', slot: 'night', dose: '400 mg' },
  ] })));
  await page.reload();
};
const hash = page => page.evaluate(() => location.hash);

test('Nutrition is one board with a week switcher; the old Water, Last 7 days and Food eaten panels are gone', async ({ page }) => {
  await openNutrition(page);
  await expect(page.locator('.nb-col')).toHaveCount(7);
  await expect(page.getByRole('group', { name: 'Week' }).getByRole('button')).toHaveCount(3); // previous and next arrows, like the Board, and the week name that opens the week list
  await expect(page.locator('.nb-weekname')).toHaveText('This week');
  await expect(page.locator('#water-h, #water7-h, #sched-h')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Food eaten' })).toHaveCount(0);
  await expect(page.locator('#diet-h')).toHaveCount(0); // the Targets block moved into the Manage sheet
  await expect(page.getByRole('status').filter({ hasText: 'This week · Sep 20 to 26' })).toBeVisible();
  const h = await page.locator('#nb-h').boundingBox(); // the heading stays for screen readers but is visually hidden: nothing is drawn above the switcher (the Daily tab already says it)
  expect(h.width).toBeLessThanOrEqual(1); expect(h.height).toBeLessThanOrEqual(1);
});

test('Weeks run Sunday to Saturday: This week holds today and the days before it; Last week and Next week show other seven days, so no day appears twice', async ({ page }) => {
  await openNutrition(page);
  const days = () => page.locator('.nb-col').evaluateAll(els => els.map(e => e.dataset.day));
  const mine = await days();
  expect(mine[0]).toBe('2026-09-20'); // Sunday
  expect(mine[6]).toBe('2026-09-26'); // Saturday
  expect(mine).toContain(TODAY);
  await page.getByRole('button', { name: 'Previous week', exact: true }).click();
  const last = await days();
  expect(last[0]).toBe('2026-09-13');
  expect(last[6]).toBe('2026-09-19');
  await page.getByRole('button', { name: 'Next week', exact: true }).click();
  await page.getByRole('button', { name: 'Next week', exact: true }).click();
  const next = await days();
  expect(next[0]).toBe('2026-09-27');
  expect(new Set([...last, ...next]).size).toBe(14);
  await page.getByRole('button', { name: 'This week', exact: true }).click(); // from another week, This week returns to the current one
  expect(await days()).toEqual(mine);
  await expect(page.locator('.nb-weekname')).toHaveText('This week');
});

test('the toolbar names its day, starts on today and follows the day you tap; an earlier day logs like today', async ({ page }) => {
  await openNutrition(page);
  await expect(page.locator('.nb-target')).toHaveText('Adding to Thu 24 · today');
  await expect(page.locator('.nb-toolbar').getByRole('button', { name: 'Scan and log', exact: true })).toBeVisible(); // today logs eaten food
  for (const f of ['Find food', 'One-off food']) await expect(page.locator('.nb-toolbar').getByRole('button', { name: f, exact: true })).toHaveCount(0); // they are in the Add food menu
  await expect(page.locator('.nb-toolbar').getByRole('button', { name: 'Recipes', exact: true })).toHaveCount(0);
  await col(page, '2026-09-26').getByRole('button', { name: /^Sat 26/ }).click();
  await expect(page.locator('.nb-target')).toHaveText('Adding to Sat 26');
  const bar = page.locator('.nb-toolbar');
  await expect(bar.getByRole('button', { name: 'Recipes', exact: true })).toBeVisible(); // a day ahead plans: its own shortcuts, so the toolbar keeps its shape
  await expect(bar.getByRole('button', { name: 'Saved meals', exact: true })).toBeVisible();
  await expect(bar.getByRole('button', { name: 'Find food' })).toHaveCount(0);
  await expect(bar.getByRole('button', { name: 'Scan and log', exact: true })).toHaveCount(0);
  const edge = sel => page.locator(sel).evaluate(e => { const c = getComputedStyle(e); return { border: c.borderColor, ring: c.boxShadow }; });
  const picked = await edge('.nb-col[data-day="2026-09-26"]'), todayEdge = await edge('.nb-col.today');
  expect(picked.ring).not.toBe('none'); expect(todayEdge.ring).toBe('none'); // the accent ring marks only the picked day
  await bar.getByRole('button', { name: 'Recipes', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Recipes' })).toBeVisible();
  await closeSheet(page);
  await col(page, '2026-09-24').getByRole('button', { name: /^Thu 24/ }).click();
  await expect(bar.getByRole('button', { name: 'Scan and log', exact: true })).toBeVisible(); // back on today: the log shortcut
  await page.getByRole('button', { name: 'Previous week', exact: true }).click();
  await expect(page.locator('#nb-add')).toBeVisible(); // an earlier day logs eaten food on that date (brief nutrition-any-day-add)
  await expect(bar.getByRole('button', { name: 'Scan and log', exact: true })).toBeVisible();
  await expect(page.locator('.nb-toolbar')).not.toContainText('read-only');
});

test('the add sheet pre-picks the meal from the time (Dinner at 18:30) on a day ahead and remembers the last pick; today asks no meal, and a logged food moves the meters', async ({ page }) => {
  await openNutrition(page);
  let sheet = await openAdd(page);
  await expect(sheet.getByRole('group', { name: 'Which meal' })).toHaveCount(0); // eaten food has no meal
  await closeSheet(page);
  await col(page, '2026-09-25').getByRole('button', { name: /^Fri 25/ }).click();
  sheet = await openAdd(page);
  await expect(sheet.getByRole('button', { name: 'Dinner' })).toHaveAttribute('aria-pressed', 'true');
  await sheet.getByRole('button', { name: 'Lunch' }).click();
  await closeSheet(page);
  await col(page, '2026-09-25').getByRole('button', { name: /^Fri 25/ }).click();
  sheet = await openAdd(page);
  await expect(sheet.getByRole('button', { name: 'Lunch' })).toHaveAttribute('aria-pressed', 'true');
  await closeSheet(page);
  await todayCol(page).getByRole('button', { name: /^Thu 24/ }).click();
  const again = await openAdd(page, 'One-off food');
  await again.locator('#dt-add-n').fill('Rice');
  await again.locator('#dt-add-k').fill('300');
  await again.locator('#dt-add-p').fill('20');
  await again.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(again.getByRole('status').last()).toContainText('Added Rice');
  await closeSheet(page);
  await expect(todayCol(page).locator('.nb-eat')).toContainText('Rice');
  await expect(meter(todayCol(page), 'Calories')).toHaveAttribute('aria-label', /300/);
  await expect(meter(todayCol(page), 'Protein')).toHaveAttribute('aria-label', /20/);
});

test('editing an eaten food keeps its carbs and fat', async ({ page }) => {
  // A node test cannot catch it: the edit form is opened with the entry's numbers by the component.
  await openNutrition(page);
  const sheet = await openAdd(page, 'One-off food');
  await sheet.locator('#dt-add-n').fill('Rice');
  await sheet.locator('#dt-add-k').fill('300');
  await sheet.locator('#dt-add-p').fill('20');
  await sheet.locator('#dt-add-c').fill('40');
  await sheet.locator('#dt-add-f').fill('5');
  await sheet.getByRole('button', { name: 'Add', exact: true }).click();
  await closeSheet(page);
  await expect(meter(todayCol(page), 'Fat')).toHaveAttribute('aria-label', /: 5 /);
  await todayCol(page).locator('.nb-eatrow', { hasText: 'Rice' }).click(); // the row opens its sheet (brief nutrition-items-row-sheet-and-more)
  await page.getByRole('dialog').getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByRole('dialog').locator('input[id$="-n"]').fill('Brown rice');
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Done', exact: true }).click();
  await expect(todayCol(page).locator('.nb-eat')).toContainText('Brown rice');
  await expect(meter(todayCol(page), 'Fat')).toHaveAttribute('aria-label', /: 5 /);
});

test('empty meals say Nothing planned and have no button; Snack sits after Dinner and points to Manage for daily snacks', async ({ page }) => {
  await openNutrition(page);
  const c = todayCol(page);
  for (const m of ['Breakfast', 'Lunch', 'Dinner']) await expect(c.locator('.wb-slot', { hasText: m }).first()).toContainText('Nothing planned');
  await expect(c.locator('.wb-slothd b')).toHaveText(['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Supplements', 'Hydration']); // the four meals in order, then the day's other sections
  await expect(c.locator('.wb-slot', { hasText: 'Snack' })).toContainText('No daily snacks yet. Set them up in Manage.');
  await expect(c.getByRole('button', { name: /daily snacks$/i })).toHaveCount(0);
  await expect(c.getByRole('button', { name: /^\+ Add/ })).toHaveCount(0);
});

test('a day ahead plans recipes into the picked meal, and shows the plan as a line while its meters stay empty', async ({ page }) => {
  await seedRecipes(page);
  await openNutrition(page);
  await col(page, '2026-09-25').getByRole('button', { name: /^Fri 25/ }).click();
  const sheet = await openAdd(page);
  await expect(sheet.getByRole('button', { name: /^(Find food|One-off food|Scan and log)/ })).toHaveCount(0); // food is eaten on the day; ahead only plans
  await sheet.getByRole('button', { name: 'Lunch' }).click();
  await sheet.getByRole('button', { name: /^Recipes/ }).click();
  await sheet.getByRole('button', { name: 'Plan Chili for Lunch' }).click();
  await expect(sheet.getByRole('status').last()).toContainText('Planned Chili for Lunch');
  await closeSheet(page);
  const fri = col(page, '2026-09-25');
  await expect(fri.locator('.wb-slot', { hasText: 'Lunch' }).locator('.wb-card')).toContainText('Chili');
  await expect(meter(fri, 'Calories')).toHaveAttribute('aria-label', /eaten so far: 0/); // a day ahead's bar stays empty (ADR 126)
  await expect(fri.locator('.nb-planline')).toContainText('Planned: 400 kcal'); // the plan is the muted line
  await expect(meter(todayCol(page), 'Calories')).toHaveAttribute('aria-label', /: 0/); // today counts only what was eaten
});

test('the drink sheet adds every size, removes the last drink with Undo, and hot day changes the goal line by line', async ({ page }) => {
  await openNutrition(page);
  await expect(todayCol(page).locator('.nb-hstatus')).toHaveText('64 oz to go');
  const sheet = await openDrink(page, TODAY);
  await expect(sheet.locator('[id^="water-"]').filter({ hasText: /^\+/ })).toHaveCount(9);
  await sheet.locator('[id="water-16.9"]').click();
  await sheet.locator('#water-custom').fill('12');
  await sheet.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(sheet.getByRole('status').first()).toContainText('28.9');
  await sheet.locator('#water-hot').check();
  const lines = sheet.getByRole('group', { name: 'Goal breakdown' });
  await expect(lines).toContainText('Hot day');
  await expect(lines).toContainText('80 oz');
  await sheet.getByRole('button', { name: 'Remove 12 ounces, drink 2' }).click();
  await sheet.getByRole('button', { name: 'Tap again to remove' }).click();
  await expect(sheet.getByRole('button', { name: 'Undo' })).toBeVisible();
  await sheet.getByRole('button', { name: 'Undo' }).click();
  await expect(sheet.getByRole('button', { name: 'Remove 12 ounces, drink 2' })).toBeVisible();
  await closeSheet(page);
  await expect(todayCol(page).locator('.nb-hstatus')).toHaveText('51.1 oz to go');
  await expect(todayCol(page).locator('.nb-tag')).toHaveText('Hot day +16');
});

test('a day ahead sets its goal and logs no drinks; reload keeps it', async ({ page }) => {
  await openNutrition(page);
  const sheet = await openDrink(page, '2026-09-26');
  await expect(sheet.locator('#water-custom')).toHaveCount(0);
  await expect(sheet).toContainText('has not happened yet');
  await sheet.locator('#water-hot').check();
  await closeSheet(page);
  await expect(col(page, '2026-09-26').locator('.nb-hstatus')).toHaveText('Goal 80 oz');
  await page.reload();
  await expect(col(page, '2026-09-26').locator('.nb-hstatus')).toHaveText('Goal 80 oz');
});

test('supplements tick on today, last week and a day ahead, each with its own count', async ({ page }) => {
  await seedSupps(page);
  await openNutrition(page);
  const tick = (day, id) => page.locator(`[id="nb-supp-${day}-${id}"]`);
  await expect(col(page, TODAY)).toContainText('0 of 2 taken');
  await tick(TODAY, 'creatine').check();
  await expect(col(page, TODAY)).toContainText('1 of 2 taken');
  await col(page, '2026-09-26').getByRole('group', { name: 'Supplements' }).getByLabel(/Magnesium/).check();
  await expect(col(page, '2026-09-26')).toContainText('1 of 2 taken');
  await page.getByRole('button', { name: 'Previous week', exact: true }).click();
  await openDayCol(page, '2026-09-19');
  const fold = col(page, '2026-09-19').getByRole('button', { name: /Supplements/ });
  await expect(fold).toHaveAttribute('aria-expanded', 'false'); // a past day shows one summary line
  await expect(col(page, '2026-09-19')).toContainText('0 of 2 taken');
  await fold.click();
  await tick('2026-09-19', 'creatine').check();
  await tick('2026-09-19', 'magnesium').check();
  await expect(col(page, '2026-09-19')).toContainText('2 of 2 taken');
  await page.getByRole('button', { name: 'This week', exact: true }).click();
  await expect(col(page, TODAY)).toContainText('1 of 2 taken');
});

test('a meal on a day ahead has an Add control that opens the add sheet on that day with that meal picked; today has one per meal too (nutritionMealAdd.spec.js); last week has none', async ({ page }) => {
  await openNutrition(page);
  await col(page, '2026-09-25').getByRole('button', { name: 'Add to Lunch' }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByText('Adding to Fri 25')).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Lunch' })).toHaveAttribute('aria-pressed', 'true');
  await closeSheet(page);
  await col(page, '2026-09-25').getByRole('button', { name: 'Add to Dinner' }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Dinner' })).toHaveAttribute('aria-pressed', 'true');
  await closeSheet(page);
  await expect(todayCol(page).getByRole('button', { name: /^Add to / })).toHaveCount(4); // today logs into the meal pressed (button review N8)
  await page.getByRole('button', { name: 'Previous week', exact: true }).click();
  for (const b of await page.locator('.nb-openday').all()) await b.click(); // opened, so the absence is not just the fold
  await expect(page.getByRole('button', { name: /^Add to / })).toHaveCount(0); // the week cannot be changed
});

test('a meal that already has food on a day ahead keeps its Add control in the header, and today has one per meal', async ({ page }) => {
  await seedRecipes(page);
  await page.evaluate(() => { const c = JSON.parse(localStorage.getItem('ironlog:config/main') || '{}'); localStorage.setItem('ironlog:config/main', JSON.stringify({ ...c, diet: { plan: { '2026-09-25': [{ k: 'r', id: 'chili', s: 'lunch', p: true }] } } })); });
  await page.reload();
  await openNutrition(page);
  const fri = col(page, '2026-09-25');
  await expect(fri.getByText('Chili')).toBeVisible(); // Lunch holds a card
  await expect(fri.getByRole('button', { name: /^Add to / })).toHaveCount(4); // all four meals, not only the empty ones
  await fri.getByRole('button', { name: 'Add to Lunch' }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Lunch' })).toHaveAttribute('aria-pressed', 'true');
  await closeSheet(page);
  await expect(todayCol(page).getByRole('button', { name: /^Add to / })).toHaveCount(4); // today logs into the meal pressed, as its entries now carry the meal
});

test('the Calories, Protein and Fat bars are filled in their legend colours, and a bar past its target turns the over colour', async ({ page }) => {
  await page.evaluate(() => { // a goal weight and a weigh-in give the day its calorie and protein targets, so the bars have a width
    localStorage.setItem('ironlog:config/main', JSON.stringify({ bwGoal: { w: 180 } }));
    localStorage.setItem('ironlog:body/main', JSON.stringify({ schema: 1, entries: [{ wk: '2026-09-20', d: '2026-09-21', w: 170 }] }));
  });
  await page.reload();
  await openNutrition(page);
  const sheet = await openAdd(page, 'One-off food');
  await sheet.locator('#dt-add-n').fill('Rice');
  await sheet.locator('#dt-add-k').fill('300');
  await sheet.locator('#dt-add-p').fill('20');
  await sheet.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(sheet.getByRole('status').last()).toContainText('Added Rice');
  await closeSheet(page);
  const bg = l => l.evaluate(e => getComputedStyle(e).backgroundColor);
  const token = v => page.evaluate(n => { const p = document.createElement('i'); p.style.backgroundColor = `var(${n})`; document.querySelector('.wb').append(p); const c = getComputedStyle(p).backgroundColor; p.remove(); return c; }, v); // a bar's colour is its CSS token (no colour legend any more)
  const legend = cls => token(`--wb-${cls}`);
  const fill = name => bg(meter(todayCol(page), name).locator('i'));
  for (const [name, cls] of [['Calories', 'kcal'], ['Protein', 'prot']]) {
    expect(await fill(name), name).not.toBe('rgba(0, 0, 0, 0)');
    expect(await fill(name), name).toBe(await legend(cls));
    expect(await meter(todayCol(page), name).locator('i').evaluate(e => e.getBoundingClientRect().width), name).toBeGreaterThan(0);
  }
  const fat = todayCol(page).locator('.wb-meter.nb-fat i');
  if (await fat.count()) expect(await bg(fat)).toBe(await legend('fat'));
  const over = await openAdd(page, 'One-off food');
  await over.locator('#dt-add-n').fill('Feast');
  await over.locator('#dt-add-k').fill('5000');
  await over.locator('#dt-add-p').fill('10');
  await over.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(over.getByRole('status').last()).toContainText('Added Feast');
  await closeSheet(page);
  await expect(todayCol(page).locator('.wb-meter.nb-kcal')).toHaveClass(/\bover\b/);
  expect(await fill('Calories')).toBe(await legend('over'));
});

test('the Supplements meter sits before Water, fills as supplements are ticked, and says "None scheduled" with none', async ({ page }) => {
  await openNutrition(page);
  const bar = c => meter(c, 'Supplements').locator('i');
  const names = await todayCol(page).locator('.wb-bar .wb-barl span').allTextContents();
  expect(names.indexOf('Supplements')).toBeGreaterThan(-1);
  expect(names.indexOf('Supplements')).toBeLessThan(names.indexOf('Water'));
  await expect(meter(todayCol(page), 'Supplements')).toHaveAttribute('aria-label', 'Supplements taken: None scheduled');
  await expect(todayCol(page).locator('.wb-bar', { hasText: 'None scheduled' })).toBeVisible();
  await seedSupps(page);
  await openNutrition(page);
  await expect(meter(todayCol(page), 'Supplements')).toHaveAttribute('aria-label', 'Supplements taken: 0 of 2 taken');
  await page.locator(`[id="nb-supp-${TODAY}-creatine"]`).check();
  await expect(meter(todayCol(page), 'Supplements')).toHaveAttribute('aria-label', 'Supplements taken: 1 of 2 taken');
  expect(await bar(todayCol(page)).evaluate(e => e.style.width)).toBe('50%');
  await expect(col(page, '2026-09-26').locator('.wb-bar', { hasText: '0 of 2 taken' })).toBeVisible();
});

test('a sheet adds one Back step and Back closes it; the page keeps its address', async ({ page }) => {
  await openNutrition(page);
  const before = await hash(page);
  expect(before).toBe('#/daily/nutrition');
  await openAdd(page);
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await hash(page)).toBe('#/daily/nutrition');
  await openDrink(page, TODAY);
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await hash(page)).toBe('#/daily/nutrition');
});

// The available list and planned marker (brief nutrition-board-available-list). The rules are node tests (dietPlan.test.ts, nutritionBoard.test.ts); this covers the wiring: the header words, the tray, Plan and the pill, the warning past the share, a reload.
test.describe('available list and planned marker', () => {
  const seedMenu = async (page, kcal = {}) => {
    const rec = [mk('alm', 'Almonds', 'sides', 170, 6), mk('yog', 'Yogurt', 'sides', 150, 15), mk('bar', 'Protein bar', 'sides', 210, 20), mk('app', 'Apple', 'sides', 95, 0)];
    await page.evaluate(([l, c]) => {
      localStorage.setItem('ironlog:recipes/main', JSON.stringify({ schema: 1, items: l }));
      localStorage.setItem('ironlog:config/main', JSON.stringify({ ...c, diet: { ...(c.kcal ? { kcal: c.kcal } : {}), plan: { '2026-09-24': ['alm', 'yog', 'bar', 'app'].map(id => ({ k: 'r', id, s: 'snack' })) } } }));
    }, [rec, kcal]);
    await page.reload();
  };
  const snack = c => c.locator('.wb-slot', { has: c.page().locator('.wb-slothd b', { hasText: /^Snack$/ }) });
  const openTray = async c => { const b = snack(c).getByRole('button', { name: /^Available · / }); if ((await b.getAttribute('aria-expanded')) !== 'true') await b.click(); };
  test('the header counts planned and available in words, Plan puts a food on the plate with the pill and the count, and it survives a reload', async ({ page }) => {
    await seedMenu(page);
    await openNutrition(page);
    const head = snack(todayCol(page)).locator('.wb-slothd');
    await expect(head).toContainText('0 planned · 4 available');
    await expect(head).not.toContainText('kcal'); // 625 kcal of unticked food is never shown against a share
    await expect(snack(todayCol(page)).getByRole('button', { name: 'Available · 4 for Snack' })).toHaveAttribute('aria-expanded', 'false'); // closed by default
    await expect(snack(todayCol(page)).locator('.wb-card')).toHaveCount(0);
    await openTray(todayCol(page));
    await snack(todayCol(page)).getByRole('button', { name: 'Plan Yogurt' }).click(); // no future copy exists, so Plan asks nothing
    await expect(head).toContainText('1 planned · 3 available');
    await expect(snack(todayCol(page)).locator('.wb-planned')).toHaveCount(1);
    await page.reload(); await openNutrition(page);
    await expect(snack(todayCol(page)).locator('.wb-slothd')).toContainText('1 planned · 3 available');
    await expect(snack(todayCol(page)).getByRole('button', { name: 'Available · 3 for Snack' })).toHaveAttribute('aria-expanded', 'true'); // each meal's tray state is remembered in this browser
  });
  test('ticking past the meal share warns, with no target nothing warns, and adding stays possible', async ({ page }) => {
    await seedMenu(page, { kcal: 2200 }); // Snack share 220
    await openNutrition(page);
    const head = snack(todayCol(page)).locator('.wb-slothd');
    await expect(head).toContainText('0 planned · 4 available');
    await expect(head).not.toContainText('over');
    await openTray(todayCol(page));
    await snack(todayCol(page)).getByRole('button', { name: 'Ate Protein bar' }).click();
    await snack(todayCol(page)).getByRole('button', { name: 'Ate Almonds' }).click();
    await expect(head).toContainText('380 kcal eaten');
    await expect(head).toContainText('2 available');
    await expect(head).toContainText('160 over snack share');
    await expect(page.locator('#nb-add')).toBeEnabled();
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 800 } });

  test('one day with joined day tabs: this week goes to today, other weeks to their first day; Previous stops at last week; no sideways scroll', async ({ page }) => {
    await openNutrition(page);
    await expect(page.locator('.nb-col')).toHaveCount(1);
    const tabs = page.locator('.wdc-tabs [role="tab"]');
    await expect(page.locator('.nb-stepper, .nb-step')).toHaveCount(0); // the dropdown stepper is gone on a phone
    await expect(tabs).toHaveCount(7);
    await expect(tabs.nth(4)).toHaveAttribute('aria-selected', 'true'); // Thursday, today
    await expect(page.locator('.nb-col')).toHaveAttribute('data-day', TODAY);
    await tabs.nth(5).click();
    await expect(page.locator('.nb-col')).toHaveAttribute('data-day', '2026-09-25');
    await page.getByRole('button', { name: 'Next week' }).click();
    await expect(page.locator('.nb-weekname')).toHaveText('Next week');
    await expect(page.locator('.nb-col')).toHaveAttribute('data-day', '2026-09-27'); // its first day
    await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true');
    await tabs.nth(6).click();
    await expect(page.locator('.nb-col')).toHaveAttribute('data-day', '2026-10-03'); // the Saturday that ends next week
    await page.getByRole('button', { name: 'Previous week' }).click();
    await page.getByRole('button', { name: 'Previous week' }).click();
    await expect(page.locator('.nb-weekname')).toHaveText('Last week');
    await expect(page.locator('.nb-col')).toHaveAttribute('data-day', '2026-09-13'); // the Sunday that starts last week
    await expect(page.getByRole('button', { name: 'Previous week' })).toHaveAttribute('aria-disabled', 'true');
    await page.getByRole('button', { name: 'This week' }).click();
    await expect(page.locator('.nb-col')).toHaveAttribute('data-day', TODAY);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  test('the toolbar follows the day tabs and every button is at least 44 px', async ({ page }) => {
    await openNutrition(page);
    await page.locator('.wdc-tabs [role="tab"]').nth(5).click();
    await expect(page.locator('.nb-target')).toHaveText('Adding to Fri 25');
    const small = await page.locator('.nb-toolbar .btn, .wdc-tabs [role="tab"], .nb-weeksw button, .nb-hydration button, .nb-tick').evaluateAll(els => els.filter(e => e.offsetParent).map(e => ({ n: e.textContent.trim(), h: e.getBoundingClientRect().height })).filter(x => x.h < 43.5));
    expect(small).toEqual([]);
  });

  for (const width of [375, 390]) {
    test(`header B and add-food A at ${width} px: Manage is the small button at the right end of the week row (brief nutrition-mobile-manage), Add food last in a row of two equal buttons, centered day text`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await openNutrition(page);
      const box = sel => page.locator(sel).first().evaluate(e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom, r: r.right }; });
      const manage = await box('#nb-manage');
      await expect(page.locator('#nb-targets')).toHaveCount(0); // the Targets and goal sheet is gone: its parts live in Manage
      expect(await page.locator('#nb-h').evaluate(e => e.getBoundingClientRect().width)).toBeLessThanOrEqual(1); // the Nutrition heading stays for screen readers but is not drawn: the tab already says it
      expect(manage.h).toBeGreaterThanOrEqual(43.5);
      const add = await box('#nb-add');
      const others = await page.locator('.nb-tbtns .btn:not(#nb-add)').evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return { y: r.y, w: r.width, h: r.height }; }));
      expect(others).toHaveLength(1);
      expect(await page.locator('.nb-tbtns .btn').allInnerTexts()).toEqual(['Scan and log', 'Add food']); // Add food is last, so it is the rightmost
      expect(others.every(t => Math.abs(t.y - add.y) < 1 && t.h >= 43.5 && Math.abs(t.w - add.w) < 1)).toBe(true); // one row, two equal buttons
      expect(add.x).toBeGreaterThan(await page.locator('.nb-tbtns .btn').nth(0).evaluate(e => e.getBoundingClientRect().x));
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; }); // enlarged text: still one row, Add food still rightmost, nothing scrolls sideways
      const big = await page.locator('.nb-tbtns .btn').evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return { x: r.x, y: Math.round(r.y) }; }));
      expect(new Set(big.map(b => b.y)).size).toBe(1);
      expect(big[1].x).toBeGreaterThan(big[0].x);
      await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }

  test('on a day ahead Add food shows with Recipes and Saved meals; on last week it logs like today', async ({ page }) => {
    await openNutrition(page);
    await page.locator('.wdc-tabs [role="tab"]').nth(5).click();
    await expect(page.locator('#nb-add')).toBeVisible();
    await expect(page.locator('.nb-tbtns .btn')).toHaveText(['Recipes', 'Saved meals', 'Add food']);
    await page.getByRole('button', { name: 'Previous week' }).click();
    await expect(page.locator('.nb-tbtns .btn')).toHaveText(['Scan and log', 'Add food']);
    await expect(page.getByText('Last week\'s food cannot be changed')).toHaveCount(0);
  });
});

test('on today the Recipes way only logs: Log is there, Plan is not', async ({ page }) => {
  await seedRecipes(page);
  await openNutrition(page);
  const sheet = await openAdd(page, 'Recipes');
  await expect(sheet.getByRole('button', { name: 'Log Chili' })).toBeVisible();
  await expect(sheet.getByRole('button', { name: /^Plan / })).toHaveCount(0);
});
