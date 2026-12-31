import { test, expect } from '@playwright/test';

// Muscle and Equipment filters in the exercise picker (brief picker-muscle-equipment-filters). The API is scripted as in itemPicker.spec.js.
const json = (status, body) => route => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const rowBase = { client_updated_at: '2026-01-05T10:00:00Z', version: 1, deleted_at: null };
const ownProgram = { key: 'A', days: [{ title: 'Day 1', slots: [{ id: 'A-d1s1', sec: 'Regular', tier: 'Primary', items: [{ ex: 'latpd', ph: 'hyp', w: 45 }] }] }] };
const pull = { rows: [{ table: 'programs', key: 'A', data: ownProgram, ...rowBase, seq: '1' }], cursor: '1', more: false };
const many = Array.from({ length: 34 }, (_, i) => ({ id: `c:fedb:Lat_${i}`, name: `Zed Lat Move ${String(i).padStart(2, '0')}`, data: { eq: 'machine', muscles: { p: ['lats'] } } }));
const catalog = { ok: true, items: [
  { id: 'c:fedb:Cable_Fly', name: 'Cable Fly', data: { eq: 'cable', muscles: { p: ['chest'] } } },
  { id: 'c:fedb:Cable_Row2', name: 'Cable Row Test', data: { eq: 'cable', muscles: { p: ['lats'] } } },
  { id: 'c:fedb:DB_Curl', name: 'Dumbbell Curl Test', data: { eq: 'dumbbell', muscles: { p: ['biceps'] } } },
  ...many,
] };

async function open(page, synced) {
  await page.addInitScript(synced => {
    localStorage.setItem('ironlog:hidetip', '1'); localStorage.setItem('ironlog:hidelocal', '1');
    if (synced) { localStorage.setItem('ironlog:flag:apiSync', 'true'); localStorage.setItem('ironlog:session/known', 'true'); }
  }, synced);
  if (synced) {
    await page.route('**/api/sync*', json(200, pull));
    await page.route('**/api/me', json(200, { ok: true, userId: 'dev-user', account: { kind: 'dev', email: null, name: null } }));
    await page.route('**/api/commands/**', json(200, { rows: [], cursor: '2' }));
    await page.route('**/api/catalog?*', json(200, catalog));
  }
  await page.goto('/');
  await page.click('#tab-program');
  await page.getByRole('button', { name: '+ Add exercise', exact: true }).click();
}
const dlg = page => page.getByRole('dialog');
const field = page => dlg(page).getByRole('combobox', { name: 'Exercise' });
const muscle = page => dlg(page).getByRole('combobox', { name: 'Muscle' });
const equipment = page => dlg(page).getByRole('combobox', { name: 'Equipment' });

test('synced: filters narrow the catalog with the text empty, cap at 30, and combine with typing', async ({ page }) => {
  await open(page, true);
  await field(page).click();
  await muscle(page).selectOption('lats');
  const opts = dlg(page).getByRole('listbox', { name: 'Exercise' }).getByRole('option');
  await expect(opts.first()).toBeVisible();
  expect(await dlg(page).getByRole('listbox').getByRole('group', { name: 'Catalog' }).getByRole('option').count()).toBe(30);
  await expect(dlg(page).getByText(/more\. Type to narrow/)).toBeAttached();
  await equipment(page).selectOption('cable');
  await expect(dlg(page).getByRole('group', { name: 'Catalog' }).getByRole('option')).toHaveText([/Cable Row Test/]);
  await field(page).fill('curl');
  await expect(dlg(page).getByText('No match. Clear a filter, or create a new exercise.')).toBeVisible();
  await dlg(page).getByRole('button', { name: 'Clear Muscle filter' }).click();
  await dlg(page).getByRole('button', { name: 'Clear Equipment filter' }).click();
  await expect(dlg(page).getByRole('group', { name: 'Catalog' }).getByRole('option')).toHaveText([/Dumbbell Curl Test/]);
});

test('not syncing: the filters still narrow your own exercises and the catalog is never asked for', async ({ page }) => {
  let asked = 0;
  await page.route('**/api/catalog?*', r => { asked++; return json(200, catalog)(r); });
  await open(page, false);
  await field(page).click();
  const all = await dlg(page).getByRole('listbox').getByRole('option').count();
  await equipment(page).selectOption('barbell');
  const some = await dlg(page).getByRole('listbox').getByRole('option').count();
  expect(some).toBeGreaterThan(0);
  expect(some).toBeLessThan(all);
  expect(asked).toBe(0);
});

test('the filters reset when the picker is used again', async ({ page }) => {
  await open(page, false);
  await field(page).click();
  await muscle(page).selectOption('lats');
  await dlg(page).getByRole('listbox').getByRole('option').first().click();
  await expect(muscle(page)).toHaveValue('');
});

test('a filter with the catalog unreachable shows the catalog note, not "No match"', async ({ page }) => {
  await open(page, true);
  await page.route('**/api/catalog?*', json(503, { ok: false }));
  await page.reload();
  await page.click('#tab-program');
  await page.getByRole('button', { name: '+ Add exercise', exact: true }).click();
  await field(page).click();
  await muscle(page).selectOption('quads');
  await expect(dlg(page).getByText(/catalog/i).first()).toBeVisible();
  await expect(dlg(page).getByText('No match. Clear a filter, or create a new exercise.')).toHaveCount(0);
});
