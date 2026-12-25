import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.js';

// Brief board-exercise-step-line: a Board card whose exercise has progression steps shows "Step n of N · name" under the exercise name, and Back and
// Next sit in the card's more panel. The step is the exercise's own (cfg.ex[id].prog and progAt), so every card with it follows. The line text and the
// move are unit tests (src/lib/exerciseStep.test.ts, src/store/exerciseStepMove.test.ts); this checks the wiring, the layout, the keyboard and that a card
// without steps is untouched. Program A's Day 1 and Day 2 both have the Home exercise "grip" (A-d1s8, A-d2s7) and a superset with "chestpress"
// (A-d1s6 with zercher, A-d2s5 with hipthrust); "latpd" (A-d1s1) never gets steps.
const GRIP = { prog: [{ n: 'Towel hold' }, { n: 'Trainer, light' }, { n: 'Trainer, heavy' }] };
const seed = async (page, ex) => {
  await page.evaluate(ex => {
    const c = JSON.parse(localStorage.getItem('ironlog:config/main') || '{}');
    localStorage.setItem('ironlog:config/main', JSON.stringify({ ...c, ex: { ...(c.ex || {}), ...ex } }));
  }, ex);
  await page.reload();
};
const size = async (page, width) => { await page.setViewportSize({ width, height: width < 700 ? 844 : 1000 }); await page.reload(); };
// On a phone one day shows at a time: pick its tab. From 700 px every day is a column.
const showDay = async (page, n) => { if ((page.viewportSize()?.width ?? 1440) < 700) await page.locator('.wdc-tabs [role="tab"]').nth(n - 1).click(); };
const cardOf = (page, slot) => page.locator(`article.card:has(#more-${slot})`);

for (const [name, width] of [['phone', 390], ['desktop', 1440]]) {
  test(`${name}: the step line shows, Back and Next in the more panel move it, the ends are disabled and focus stays`, async ({ page }) => {
    await size(page, width); await seed(page, { grip: GRIP }); await showDay(page, 1);
    const card = cardOf(page, 'A-d1s8');
    await expect(card.locator('.exstep')).toHaveText('Step 1 of 3 · Towel hold');
    await expect(card.locator('.exstepmore')).toHaveCount(0); // the controls are behind the more button
    await card.locator('#more-A-d1s8').click();
    const row = card.locator('.exstepmore');
    const back = row.getByRole('button', { name: /^Back one step/ }); const next = row.getByRole('button', { name: /^Next step/ });
    await expect(row.locator('.exstepcap')).toContainText('Step 1 of 3');
    await expect(back).toHaveAttribute('aria-disabled', 'true'); await expect(next).toHaveAttribute('aria-disabled', 'false');
    for (const b of [back, next]) { const box = await b.boundingBox(); expect(box.width).toBeGreaterThanOrEqual(44); expect(box.height).toBeGreaterThanOrEqual(44); }
    await back.click({ force: true }); // aria-disabled: the press does nothing (Playwright treats it as not enabled, so it is forced)
    await expect(card.locator('.exstep')).toHaveText('Step 1 of 3 · Towel hold');
    await next.focus(); await page.keyboard.press('Enter');
    await expect(card.locator('.exstep')).toHaveText('Step 2 of 3 · Trainer, light');
    await expect(row.locator('.exstepcap')).toContainText('Step 2 of 3'); await expect(row.locator('.exstepcap .vh')).toContainText('Trainer, light');
    await expect(next).toBeFocused(); // the button stays, so a keyboard user can keep going
    await page.keyboard.press('Enter');
    await expect(card.locator('.exstep')).toHaveText('Step 3 of 3 · Trainer, heavy');
    await expect(next).toHaveAttribute('aria-disabled', 'true'); await expect(back).toHaveAttribute('aria-disabled', 'false');
    await expect(next).toBeFocused();
    await back.click();
    await expect(card.locator('.exstep')).toHaveText('Step 2 of 3 · Trainer, light');
  });
}

test('every card with the exercise follows, and the step survives a reload', async ({ page }) => {
  await seed(page, { grip: GRIP });
  const d1 = cardOf(page, 'A-d1s8'); const d2 = cardOf(page, 'A-d2s7');
  await expect(d2.locator('.exstep')).toHaveText('Step 1 of 3 · Towel hold');
  await d1.locator('#more-A-d1s8').click();
  await d1.getByRole('button', { name: /^Next step/ }).click();
  await expect(d1.locator('.exstep')).toHaveText('Step 2 of 3 · Trainer, light');
  await expect(d2.locator('.exstep')).toHaveText('Step 2 of 3 · Trainer, light');
  await page.reload();
  await expect(cardOf(page, 'A-d1s8').locator('.exstep')).toHaveText('Step 2 of 3 · Trainer, light');
  await expect(cardOf(page, 'A-d2s7').locator('.exstep')).toHaveText('Step 2 of 3 · Trainer, light');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ironlog:config/main')).ex.grip.progAt)).toBe(2);
});

test('a card whose exercise has no steps is unchanged: no line, no row, the same height', async ({ page }) => {
  // every other card on the day keeps its size when one card on it gains a step line (the stepped card itself grows)
  const sizes = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#col-1 article.card')].map(c => [c.querySelector('[id^="more-"]')?.id, [c.getBoundingClientRect().width, c.getBoundingClientRect().height]])));
  const before = await sizes();
  await seed(page, { grip: GRIP });
  await expect(cardOf(page, 'A-d1s8').locator('.exstep')).toHaveCount(1); // the seed took
  const after = await sizes();
  for (const k of Object.keys(before).filter(k => k !== 'more-A-d1s8')) expect(after[k], k).toEqual(before[k]);
  await expect(cardOf(page, 'A-d1s1').locator('.exstep')).toHaveCount(0);
  await cardOf(page, 'A-d1s1').locator('#more-A-d1s1').click();
  await expect(cardOf(page, 'A-d1s1').locator('.cardmore')).toBeVisible();
  await expect(cardOf(page, 'A-d1s1').locator('.exstepmore')).toHaveCount(0);
});

test('a superset exercise with steps shows the line inside its own inner card and its own row in the panel', async ({ page }) => {
  await seed(page, { chestpress: { prog: [{ n: 'Push-up' }, { n: 'Dumbbell press' }] } });
  const card = cardOf(page, 'A-d1s6');
  const items = card.locator('.excard');
  await expect(items).toHaveCount(2);
  await expect(items.nth(0).locator('.exstep')).toHaveText('Step 1 of 2 · Push-up');
  await expect(items.nth(1).locator('.exstep')).toHaveCount(0); // zercher has no steps
  await card.locator('#more-A-d1s6').click();
  await expect(card.locator('.exstepmore')).toHaveCount(1);
  await expect(card.getByRole('group', { name: /^Progression step:/ })).toHaveCount(1);
  await card.locator('#stepnext-A-d1s6-0').click();
  await expect(items.nth(0).locator('.exstep')).toHaveText('Step 2 of 2 · Dumbbell press');
  await expect(card.locator('#stepnext-A-d1s6-0')).toHaveAttribute('aria-disabled', 'true');
  await expect(cardOf(page, 'A-d2s5').locator('.excard').nth(1).locator('.exstep')).toHaveText('Step 2 of 2 · Dumbbell press'); // the same exercise on Day 2
});

for (const scheme of ['light', 'dark']) {
  test(`${scheme}: the step line and the open panel pass axe`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await seed(page, { grip: GRIP });
    await cardOf(page, 'A-d1s8').locator('#more-A-d1s8').click();
    const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).include('#col-1').analyze();
    expect(res.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(' | ')}`)).toEqual([]);
  });
}

// A ticked item inside a superset stays an open card, and `.card .ex.idone .exname` strikes its name; the step line sits inside that label, so it must be
// drawn so the strike does not pass down to it (an inline-block does not receive a propagated line-through). A whole done or skipped card folds into the
// Finished list as a plain row with no step line, and a skipped single item is not struck, so the ticked item is the one case that can show it.
test("a ticked superset item's step line is not struck through with its name", async ({ page }) => {
  await seed(page, { chestpress: { prog: [{ n: 'Push-up' }, { n: 'Dumbbell press' }] } });
  const card = cardOf(page, 'A-d1s6');
  await card.locator('#chk-A-d1s6-0').click();
  const line = card.locator('.exstep').first();
  await expect(line).toHaveText('Step 1 of 2 · Push-up');
  const name = card.locator('.exname').first();
  expect(await name.evaluate(el => getComputedStyle(el).textDecorationLine)).toContain('line-through'); // the name is struck, so the check below means something
  expect(await line.evaluate(el => getComputedStyle(el).display)).toBe('inline-block'); // atomic inline: the strike is not propagated
});
