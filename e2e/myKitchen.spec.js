import { test, expect } from './fixtures.js';

// My kitchen (brief assistant-my-kitchen): the Settings panel. A unit test cannot catch the wiring this checks: the fields and mode buttons writing the settings, and a reload.
const open = async page => {
  await page.getByRole('tab', { name: 'Settings', exact: true }).click();
  return page.getByRole('region', { name: 'My kitchen' });
};
const note = panel => panel.getByLabel('Anything else (optional)');
const app = (panel, n) => panel.getByRole('group', { name: `Appliance ${n}`, exact: true });
const addAppliance = async (panel, n, name) => {
  await panel.getByRole('button', { name: 'Add appliance' }).click();
  const field = app(panel, n).getByLabel('Appliance name');
  await field.fill(name);
  await field.press('Enter');
};

test('add, edit and remove appliances and a note, and they are there after a reload', async ({ page }) => {
  let panel = await open(page);
  await addAppliance(panel, 1, 'Air fryer oven');
  for (const mode of ['Air Fry', 'Bake']) await app(panel, 1).getByRole('button', { name: mode, exact: true }).click();
  await addAppliance(panel, 2, 'Rice cooker');
  await note(panel).fill('One nonstick pan');
  await note(panel).press('Enter');

  await page.reload();
  panel = await open(page);
  await expect(app(panel, 1).getByLabel('Appliance name')).toHaveValue('Air fryer oven');
  await expect(app(panel, 1).getByRole('button', { name: 'Bake', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(app(panel, 1).getByRole('button', { name: 'Broil', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(app(panel, 2).getByLabel('Appliance name')).toHaveValue('Rice cooker');
  await expect(note(panel)).toHaveValue('One nonstick pan');

  // A typed name that was never left by Enter is saved when a button is pressed.
  await app(panel, 1).getByLabel('Appliance name').fill('Toaster oven');
  await app(panel, 1).getByRole('button', { name: 'Bake', exact: true }).click();
  await panel.getByRole('button', { name: 'Remove appliance 2' }).click();
  await page.reload();
  panel = await open(page);
  await expect(app(panel, 1).getByLabel('Appliance name')).toHaveValue('Toaster oven');
  await expect(app(panel, 1).getByRole('button', { name: 'Bake', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(app(panel, 2)).toHaveCount(0);

  await panel.getByRole('button', { name: 'Remove appliance 1' }).click();
  await note(panel).fill('');
  await note(panel).press('Enter');
  await page.reload();
  panel = await open(page);
  await expect(app(panel, 1)).toHaveCount(0);
  await expect(note(panel)).toHaveValue('');
});

test('a mode tapped straight after typing a new name is not lost', async ({ page }) => {
  const panel = await open(page);
  await panel.getByRole('button', { name: 'Add appliance' }).click();
  await app(panel, 1).getByLabel('Appliance name').fill('Air fryer oven');
  await app(panel, 1).getByRole('button', { name: 'Air Fry', exact: true }).click();
  await expect(app(panel, 1).getByRole('button', { name: 'Air Fry', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('six appliances at most, an unnamed one is not saved, and the controls are 44 px and fit a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  let panel = await open(page);
  for (let i = 1; i <= 5; i++) await addAppliance(panel, i, `Appliance number ${i}`);
  await panel.getByRole('button', { name: 'Add appliance' }).click();
  await expect(panel.getByRole('button', { name: 'Add appliance' })).toBeDisabled();
  await expect(app(panel, 6).getByLabel('Appliance name')).toHaveAttribute('placeholder', 'Name it to save it');
  for (const control of [app(panel, 1).getByLabel('Appliance name'), app(panel, 1).getByRole('button', { name: 'Bake', exact: true }), panel.getByRole('button', { name: 'Remove appliance 1' }), note(panel)]) {
    expect((await control.boundingBox()).height).toBeGreaterThanOrEqual(43.5);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.reload();
  panel = await open(page);
  await expect(app(panel, 5)).toHaveCount(1);
  await expect(app(panel, 6)).toHaveCount(0);
});
