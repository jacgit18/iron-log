import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';
// Phone stretch sections are bars since brief stretch-phone-sections (default: Pre open, Post closed); these tests were written for the full sections, so both start open here. e2e/stretchPhoneSections.spec.js tests the bars.
test.beforeEach(async ({ page }) => { await page.addInitScript(() => { for (const p of ['dynamic', 'static']) if (!localStorage.getItem('ironlog:secfold:' + p)) localStorage.setItem('ironlog:secfold:' + p, 'open'); }); });

// Brief merged-board, part 1: a Board day shows its weekday's Pre-workout stretches, the workout cards, then the Post-workout stretches. Stretches are a reference list:
// nothing to tick, skip or count. What a unit test cannot catch is here (order on the page, wiring, the fold stored once for every day); which stretches show on which day is src/lib/mergedDay.test.ts.
const WEEK = '2026-09-20'; // the week the fixtures' clock is in (Thursday 24 September)
const seed = (page, items) => page.addInitScript(i => localStorage.setItem('ironlog:stretches/main', JSON.stringify({ items: i, experiments: [] })), items);
const open = async (page, w, h, day = 1) => {
  await page.setViewportSize({ width: w, height: h });
  await page.reload();
  if (w < 700) await page.locator(`#daytab-${day}`).click();
  await expect(page.locator(`#col-${day}`)).toBeVisible();
};
const top = async loc => (await loc.first().boundingBox()).y;
const stretchDocs = page => page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('ironlog:stretchweeks/')));

for (const [name, w, h] of [['phone', 375, 812], ['desktop', 1280, 900]]) {
  test.describe(name, () => {
    test(`${name}: a day is Pre-workout, the workout cards, then Post-workout`, async ({ page }) => {
      await open(page, w, h);
      const col = page.locator('#col-1');
      // A phone's section heading is its bar (brief stretch-phone-sections); a wide screen keeps the .phname heading.
      await expect(col.locator('#sphaseh-dynamic-0')).toContainText('Pre-workout');
      await expect(col.locator('#sphaseh-static-0')).toContainText('Post-workout');
      const pre = await top(col.locator('#sphaseh-dynamic-0'));
      const firstCard = await top(col.locator('article.card:not(.stretchday .card)').first());
      const post = await top(col.locator('#sphaseh-static-0'));
      const lastCard = await col.locator('.ex:not(.strrow)').last().boundingBox();
      expect(await top(col.locator('.colhead'))).toBeLessThan(pre);
      expect(pre).toBeLessThan(firstCard);
      expect(firstCard).toBeLessThan(post);
      expect(lastCard.y).toBeLessThan(post);
      expect(await col.locator('.stretchday').count()).toBe(2);
    });

    test(`${name}: the stretch half has no tick box, count, tick-all, swipe, Skip box or progress`, async ({ page }) => {
      await open(page, w, h);
      for (const part of ['pre', 'post']) {
        const sd = page.locator(`#col-1 .stretchday[data-part="${part}"]`);
        await expect(sd.locator('input[type="checkbox"], .chk, .restchk, .grpall, .swk-prog, .swk-bar, .skipd')).toHaveCount(0);
        await expect(sd.getByRole('button', { name: /^Skip|Mark .* done|Press to tick/ })).toHaveCount(0);
        await expect(sd.locator('.grphead, .occfold, .phhead').getByText(/\d+\/\d+/)).toHaveCount(0);
      }
    });

    test(`${name}: folding, Collapse all and Add stretch write only the fold memory; ticking the day never touches the stretch document`, async ({ page }) => {
      await open(page, w, h);
      const before = await stretchDocs(page);
      await page.evaluate(() => {
        window.__writes = [];
        const set = Storage.prototype.setItem, rm = Storage.prototype.removeItem;
        Storage.prototype.setItem = function (k, v) { window.__writes.push(k); return set.call(this, k, v); };
        Storage.prototype.removeItem = function (k) { window.__writes.push(k); return rm.call(this, k); };
      });
      const col = page.locator('#col-1');
      const heads = col.locator('button.grphead');
      await heads.first().click();
      await heads.first().click();
      await col.locator('.sday-fold').first().click();
      await col.locator('.sday-fold').first().click();
      const writes = await page.evaluate(() => window.__writes);
      expect(writes.length).toBeGreaterThan(0);
      expect(writes.every(k => k.startsWith('ironlog:grpfold:') || k.startsWith('ironlog:occfold:'))).toBe(true);
      await page.locator('#day-1').check(); // the workout's day tick
      expect(await stretchDocs(page)).toEqual(before);
    });

    test(`${name}: Add stretch at the end of a section opens the form with that phase`, async ({ page }) => {
      await open(page, w, h);
      for (const [phase, label] of [['static', 'Static'], ['dynamic', 'Dynamic']]) {
        const add = page.locator(`#sday-add-${phase}-0`);
        if (w > 700) await expect(add).toHaveText('Add stretch'); // a phone's Add is the bar's + (named, no visible text)
        expect((await add.boundingBox()).height).toBeGreaterThanOrEqual(44);
        await add.click();
        await expect(page.locator('#stretch-form')).toBeVisible();
        await expect(page.locator('#stretch-phase button[aria-pressed="true"]')).toHaveText(label);
        await page.keyboard.press('Escape');
        await expect(page.locator('#stretch-form')).toHaveCount(0);
      }
    });
  });
}

test('a group folded on the Board stays folded on every day and after a reload, and opens again from any day', async ({ page }) => {
  await open(page, 1280, 900);
  const head = page.locator('#col-1 #sphase-static-0 button.grphead').first();
  const name = (await head.locator('.tag').textContent()).trim();
  await head.click();
  await expect(head).toHaveAttribute('aria-expanded', 'false');
  const other = page.locator('#col-2 #sphase-static-1 button.grphead', { hasText: name }).first(); // the fold is the group's, not the day's
  await expect(other).toHaveAttribute('aria-expanded', 'false');
  await page.reload();
  await expect(page.locator('#col-1 #sphase-static-0 button.grphead', { hasText: name }).first()).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#col-2 #sphase-static-1 button.grphead', { hasText: name }).first()).toHaveAttribute('aria-expanded', 'false');
  await page.locator('#col-2 #sphase-static-1 button.grphead', { hasText: name }).first().click(); // open it again from another day
  await expect(page.locator('#col-1 #sphase-static-0 button.grphead', { hasText: name }).first()).toHaveAttribute('aria-expanded', 'true');
});

test('Collapse all and Expand all act on their own section only', async ({ page }) => {
  await seed(page, [
    { id: 'a', n: 'Arm Circles', group: 'Warm-up', tier: 'primary', phase: 'dynamic' }, { id: 'b', n: 'Leg Swings', group: 'Legs', tier: 'primary', phase: 'dynamic' },
    { id: 'c', n: 'Pigeon', group: 'Hips', tier: 'primary', phase: 'static' }, { id: 'd', n: 'Cobra', group: 'Back', tier: 'primary', phase: 'static' }]);
  await open(page, 1280, 900);
  const pre = page.locator('#sphase-dynamic-0 button.grphead'), post = page.locator('#sphase-static-0 button.grphead');
  await expect(page.locator('#sday-fold-dynamic-0')).toHaveText('Collapse all');
  await page.locator('#sday-fold-dynamic-0').click();
  for (const h of await pre.all()) await expect(h).toHaveAttribute('aria-expanded', 'false');
  for (const h of await post.all()) await expect(h).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#sday-fold-dynamic-0')).toHaveText('Expand all');
  await expect(page.locator('#sday-fold-static-0')).toHaveText('Collapse all');
  await page.locator('#sday-fold-dynamic-0').click();
  for (const h of await pre.all()) await expect(h).toHaveAttribute('aria-expanded', 'true');
});

test('a rest column still shows its stretches', async ({ page }) => {
  page.on('dialog', d => d.accept());
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  await page.locator('#rest-7').check(); // the last day: nothing to push forward
  await expect(page.locator('#col-7.rest')).toBeVisible();
  await expect(page.locator('#col-7 #sphase-dynamic-6')).toBeVisible();
  await expect(page.locator('#col-7 #sphase-static-6')).toBeVisible();
});

test('a stretch picked for one weekday stays on it when the workouts swap', async ({ page }) => {
  await seed(page, [{ id: 't', n: 'Tuesday Twist', group: 'Back', tier: 'primary', phase: 'static', days: [2] }]);
  await open(page, 1280, 900);
  await expect(page.locator('#col-3 .strrow', { hasText: 'Tuesday Twist' })).toHaveCount(1); // Day 3 is Tuesday
  await expect(page.locator('#col-4 .strrow', { hasText: 'Tuesday Twist' })).toHaveCount(0);
  const workout = await page.locator('#col-3 .sect').first().textContent();
  await page.locator('#swap-3-1').click();
  await expect(page.locator('#col-4 .sect').first()).toHaveText(workout ?? ''); // the workout moved to Day 4
  await expect(page.locator('#col-3 .strrow', { hasText: 'Tuesday Twist' })).toHaveCount(1); // the stretch did not
  await expect(page.locator('#col-4 .strrow', { hasText: 'Tuesday Twist' })).toHaveCount(0);
});

test('old ticks and a skipped day in the stretch week are ignored, and left as they were', async ({ page }) => {
  await page.addInitScript(wk => { if (!localStorage.getItem(`ironlog:stretchweeks/${wk}`)) localStorage.setItem(`ironlog:stretchweeks/${wk}`, JSON.stringify({ done: { '2:a': true }, skipped: { 2: true }, extra: [] })); }, WEEK);
  await seed(page, [{ id: 'a', n: 'Hip Opener', group: 'Hips', tier: 'primary', phase: 'static' }]);
  await open(page, 1280, 900);
  const before = await stretchDocs(page);
  await expect(page.locator('#col-3 .strrow', { hasText: 'Hip Opener' })).toBeVisible(); // Day 3 is weekday 2: skipped in old data, shown anyway
  await expect(page.locator('#col-3 .stretchday input')).toHaveCount(0);
  await page.locator('#col-3 button.grphead').first().click();
  expect(await stretchDocs(page)).toEqual(before);
});

test('"Added for this day" sits above Pre-workout, and an empty list shows the first-run card instead of sections', async ({ page }) => {
  await page.addInitScript(wk => localStorage.setItem(`ironlog:stretchweeks/${wk}`, JSON.stringify({ done: {}, skipped: {}, extra: [{ id: 'x1', n: 'Frog Stretch', day: 2 }] })), WEEK);
  await open(page, 1280, 900);
  const added = page.locator('#col-3 .stretchday[data-part="pre"] article.card', { hasText: 'Added for this day' });
  await expect(added).toContainText('Frog Stretch');
  expect(await top(added)).toBeLessThan(await top(page.locator('#col-3 #sphase-dynamic-2')));
  await page.addInitScript(() => localStorage.setItem('ironlog:stretches/main', JSON.stringify({ items: [], experiments: [] })));
  await page.reload();
  await expect(page.locator('#sfirstrun-add')).toBeVisible();
  await expect(page.locator('#col-1 #sphase-dynamic-0')).toHaveCount(0);
});

test('the Board with its stretch sections has no accessibility violations, light and dark, phone and desktop', async ({ page }) => {
  for (const [w, h] of [[375, 812], [1280, 900]]) {
    await open(page, w, h);
    await page.locator('#col-1 button.grphead').first().click();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.emulateMedia({ colorScheme: 'dark' });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.emulateMedia({ colorScheme: 'light' });
  }
});
