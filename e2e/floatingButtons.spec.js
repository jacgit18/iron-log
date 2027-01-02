import { test, expect } from './fixtures.js';

// Smaller floating buttons (brief floating-buttons). A unit test cannot catch any of this: where the buttons sit, their drawn size, and what overlaps what.
// The Rest timer circle beside the assistant button is in assistantButton.spec.js (it needs a signed-in account).
const box = async loc => { const b = await loc.boundingBox(); expect(b).not.toBeNull(); return b; };
const NAME = 'Supercalifragilisticexpialidocious strength block 60c here'; // 58 characters, one very long word

test.describe('+ New program on a phone', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('no floating pill; the button sits in the header beside Tips and opens the sheet', async ({ page }) => {
    await page.goto('/#/program');
    const head = page.locator('.proghead');
    const create = head.getByRole('button', { name: 'New program' });
    await expect(create).toHaveAccessibleName('+ New program');
    await expect(page.locator('.fab')).toHaveCount(0);
    const [c, t] = [await box(create), await box(head.getByRole('button', { name: /^Tips · / }))];
    expect(Math.abs(c.y - t.y)).toBeLessThanOrEqual(1); // one row
    expect(c.x).toBeGreaterThan(t.x + t.width);
    expect(c.height).toBeGreaterThanOrEqual(43.5);
    expect((await box(head.locator('.ph-eyerow'))).height).toBeLessThanOrEqual(45); // the header is no taller than with Tips alone
    await create.click();
    await expect(page.getByRole('heading', { name: 'Create a program' })).toBeVisible();
  });

  for (const w of [320, 390]) {
    test(`at ${w}px the row fits with the longest program name`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 700 });
      await page.goto('/#/program');
      const head = page.locator('.proghead');
      await head.getByRole('button', { name: 'New program' }).click();
      await page.getByLabel('Name').fill(NAME);
      await page.keyboard.press('Enter');
      await page.getByRole('button', { name: /^Not yet/ }).click();
      await expect(head.locator('.ph-name')).toContainText('Supercalifragilistic');
      await page.evaluate(() => document.fonts.ready);
      const [c, create, row] = [await box(head), await box(head.getByRole('button', { name: 'New program' })), await box(head.locator('.ph-eyerow'))];
      expect(create.x + create.width).toBeLessThanOrEqual(c.x + c.width);
      expect(row.height).toBeLessThanOrEqual(45);
      expect(await head.locator('.ph-eyebrow').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      await expect(head.locator('.createprog-long'))[w <= 380 ? 'toBeHidden' : 'toBeVisible']();
    });
  }
});

test.describe('+ New program at 200% text', () => {
  for (const w of [320, 381, 390]) {
    test(`at ${w}px both header buttons stay inside the card`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 800 });
      await page.goto('/#/program');
      await page.addStyleTag({ content: 'html{font-size:200%!important}' });
      await page.evaluate(() => document.fonts.ready);
      const head = page.locator('.proghead');
      const c = await box(head);
      for (const name of ['New program', /^Tips · /]) {
        const b = await box(head.getByRole('button', { name }));
        expect(b.x).toBeGreaterThanOrEqual(c.x);
        expect(b.x + b.width).toBeLessThanOrEqual(c.x + c.width);
      }
    });
  }
});

for (const [w, h] of [[320, 700], [390, 800], [1440, 900]]) {
  test(`${w}px: the idle Rest timer is a 44px circle named "Rest timer", inside the screen, and starts a rest`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/#/board');
    const btn = page.getByRole('button', { name: 'Rest timer', exact: true });
    const b = await box(btn);
    expect([b.width, b.height]).toEqual([44, 44]);
    expect(await btn.evaluate(el => getComputedStyle(el).borderTopLeftRadius)).toBe('50%');
    expect(b.x + b.width).toBeLessThanOrEqual(w);
    expect(b.y + b.height).toBeLessThanOrEqual(h);
    await btn.click();
    await expect(page.getByRole('timer')).toContainText('Rest');
    await expect(btn).toHaveCount(0);
  });
}
