import { expect, newPhone, server, test } from './stack.js';

// A ticked card folds into its day's Finished bar: open the bar and find the row (the checkbox is gone from the board).
const expectFolded = async (page, slot, timeout = 5_000) => {
  const bar = page.locator(`#finished-bar-${slot.match(/d(\d)/)[1]}`);
  await expect(bar).toBeVisible({ timeout });
  if ((await bar.getAttribute('aria-expanded')) !== 'true') await bar.click();
  await expect(page.locator(`#fin-undo-${slot}`)).toBeVisible();
};

// Signed in, the badge opens the account menu and a row opens Settings; signed out, Settings keeps its tab.
const goSettings = async page => {
  if (await page.locator('#tab-settings').count()) await page.locator('#tab-settings').click();
  else {
    await page.locator('#account-badge').click();
    await page.getByRole('group', { name: 'Account menu' }).getByRole('button', { name: 'Data' }).click();
  }
};

// Progress is a hub with an "Exercise charts" tile under 1280px, and one page with the exercise cards already on it from 1280px (these phones are
// 1440px wide). A reload also reopens the Exercise charts page it was on (screen addresses, #/progress/lifts). So click the tile only when it is there.
const openExerciseCharts = async page => {
  const charts = page.getByRole('button', { name: 'Exercise charts' });
  await charts.or(page.locator('.pcard', { hasText: 'Hack Squat' })).first().waitFor();
  if (await charts.isVisible()) await charts.click();
};

// The whole stack, nothing mocked: a browser with the sync flag on, the real API, a real Postgres. These cover what the unit and
// API tests cannot: the actual screens, the actual store, and the browser's own storage and network events.

test('a ticked card and an edited session reach the server, and a second phone sees them', async ({ browser, user }) => {
  await server.seedPrograms(user);
  const a = await newPhone(browser, user);
  const page = await a.open();

  // Two check-offs of Hack Squat give two sessions (Day 3 and Day 5 cards).
  await page.locator('#chk-A-d3s1').click();
  await page.locator('#chk-A-d5s3').click();
  await expect.poll(async () => (await server.entries(user)).filter(e => e.auto).length, { message: 'both check-offs reach the database' }).toBe(2);
  expect((await server.week(user, '2026-09-20')).data.done).toMatchObject({ 'A-d3s1': true, 'A-d5s3': true });

  // Edit one in the exercise sheet (it becomes a session logged by hand), and delete the other.
  await page.locator('#tab-progress').click();
  await openExerciseCharts(page);
  await page.locator('.pcard', { hasText: 'Hack Squat' }).click();
  const rows = page.locator('table.hist tbody tr');
  await expect(rows).toHaveCount(2);
  await rows.first().getByRole('button', { name: /^Edit entry/ }).click();
  const form = page.getByRole('form', { name: 'Edit session' });
  await form.locator('input[type="number"]').first().fill('300');
  await form.getByRole('button', { name: 'Save changes' }).click();
  await expect(form).toHaveCount(0);
  await rows.last().getByRole('button', { name: /^Delete entry/ }).click();
  await rows.last().getByRole('button', { name: 'Delete?' }).click();
  await expect(rows).toHaveCount(1);

  // The database ends with exactly one Hack Squat entry: the edited one, logged by hand.
  await expect.poll(async () => (await server.entries(user)).map(e => [e.auto, e.w])).toEqual([[false, 300]]);

  // The same phone, reloaded: it shows what the server holds.
  await page.reload(); // the app reopens on the tab it was on
  await expect(page.locator('#live-status')).not.toContainText('Loading…', { timeout: 30_000 });
  await page.locator('#tab-progress').click();
  await openExerciseCharts(page);
  await page.locator('.pcard', { hasText: 'Hack Squat' }).click();
  await expect(page.locator('table.hist tbody tr')).toHaveCount(1);
  await expect(page.locator('table.hist')).toContainText('300 lb');

  // A second phone, with nothing of its own, signs in as the same user and sees the same.
  const b = await newPhone(browser, user);
  const second = await b.open();
  await second.locator('#tab-progress').click();
  await openExerciseCharts(second);
  await second.locator('.pcard', { hasText: 'Hack Squat' }).click();
  await expect(second.locator('table.hist tbody tr')).toHaveCount(1);
  await expect(second.locator('table.hist')).toContainText('300 lb');
  await a.close();
  await b.close();
});

test('offline, a tick is kept and the app says so; back online it arrives and the notice goes', async ({ browser, user }) => {
  await server.seedPrograms(user);
  const a = await newPhone(browser, user);
  const page = await a.open();

  await a.context.setOffline(true);
  await page.locator('#chk-A-d1s1').click();
  await expectFolded(page, 'A-d1s1');
  const waiting = page.getByRole('status').filter({ hasText: 'waiting to sync' });
  await expect(waiting).toBeVisible({ timeout: 15_000 });
  await expect(waiting).toContainText('safe on this device');
  expect(await server.entries(user)).toEqual([]);

  // Closing the app while offline loses nothing: a reload (still offline) still shows the tick.
  await page.reload().catch(() => {});
  await a.context.setOffline(false);
  await page.goto('/');
  await expect(page.locator('#live-status')).not.toContainText('Loading…', { timeout: 30_000 });
  await expectFolded(page, 'A-d1s1', 30_000);

  await expect.poll(async () => (await server.entries(user)).filter(e => e.auto).length, { timeout: 30_000 }).toBe(1);
  await expect(page.getByRole('status').filter({ hasText: 'waiting to sync' })).toHaveCount(0, { timeout: 30_000 });
  await a.close();
});

test('two phones tick the same card: the server keeps one check-off and both phones show the card done', async ({ browser, user }) => {
  await server.seedPrograms(user);
  const a = await newPhone(browser, user);
  const b = await newPhone(browser, user);
  const pageA = await a.open();
  const pageB = await b.open(); // b has pulled before a ticks, so it will not know about a's tick

  await pageA.locator('#chk-A-d3s1').click();
  await expect.poll(async () => (await server.entries(user)).filter(e => e.auto).length).toBe(1);
  await pageB.locator('#chk-A-d3s1').click();
  await expectFolded(pageB, 'A-d3s1');

  // b's tick is not a second check-off: it adopts the one that is there.
  await expect.poll(async () => (await pageB.evaluate(() => JSON.parse(localStorage.getItem('ironlog:sync/pending') || '{}'))), { timeout: 30_000 }).toEqual({});
  const entries = await server.entries(user);
  expect(entries.filter(e => e.auto && e.slot === 'A-d3s1')).toHaveLength(1);
  await goSettings(pageB);
  await expect(pageB.getByRole('heading', { name: 'Sync, backups & data', exact: true })).toBeVisible();
  await expect(pageB.locator('.syncstatus')).toContainText('Synced');
  await expect(pageB.getByText('already checked off or logged on another device')).toBeVisible();
  await a.close();
  await b.close();
});

// ADR 031: a stale week save is merged three-way, so a tick made on the other phone, which this phone has not pulled, survives.
const pendingOf = page => page.evaluate(() => JSON.parse(localStorage.getItem('ironlog:sync/pending') || '{}'));

test('two phones tick different cards of one week before either pulls: the week keeps both ticks', async ({ browser, user }) => {
  await server.seedPrograms(user);
  const a = await newPhone(browser, user);
  const b = await newPhone(browser, user);
  const pageA = await a.open();
  const pageB = await b.open(); // b has pulled before a ticks, so its week is the old one

  await pageA.locator('#chk-A-d1s1').click();
  await expect.poll(async () => (await server.week(user, '2026-09-20'))?.data.done ?? {}).toEqual({ 'A-d1s1': true });
  await pageB.locator('#chk-A-d3s1').click();
  await expect.poll(() => pendingOf(pageB), { timeout: 30_000 }).toEqual({});

  expect((await server.week(user, '2026-09-20')).data.done).toEqual({ 'A-d1s1': true, 'A-d3s1': true });
  await expectFolded(pageB, 'A-d1s1'); // shown at once, not at the next pull
  await a.close();
  await b.close();
});

test('a card unticked on one phone stays unticked when the other phone saves the week from before', async ({ browser, user }) => {
  await server.seedPrograms(user);
  const a = await newPhone(browser, user);
  const pageA = await a.open();
  await pageA.locator('#chk-A-d1s1').click();
  await expect.poll(async () => (await server.week(user, '2026-09-20'))?.data.done ?? {}).toEqual({ 'A-d1s1': true });
  const b = await newPhone(browser, user);
  const pageB = await b.open(); // b sees A-d1s1 ticked

  await pageA.locator('#finished-bar-1').click();
  await pageA.locator('#fin-undo-A-d1s1').click(); // Untick, from the Finished bar
  await expect.poll(async () => (await server.week(user, '2026-09-20')).data.done).toEqual({});
  await pageB.locator('#chk-A-d3s1').click();
  await expect.poll(() => pendingOf(pageB), { timeout: 30_000 }).toEqual({});

  expect((await server.week(user, '2026-09-20')).data.done).toEqual({ 'A-d3s1': true });
  await a.close();
  await b.close();
});

test('a user sees only their own data', async ({ browser, user }) => {
  await server.seedPrograms(user); await server.seedPrograms(`${user}-other`);
  const mine = await newPhone(browser, user);
  const page = await mine.open();
  await page.locator('#chk-A-d1s1').click();
  await expect.poll(async () => (await server.entries(user)).length).toBe(1);

  const other = await newPhone(browser, `${user}-other`);
  const theirs = await other.open();
  await expect(theirs.locator('#chk-A-d1s1')).not.toBeChecked();
  expect(await server.entries(`${user}-other`)).toEqual([]);
  await mine.close();
  await other.close();
});

// ---- Phase E: the data a browser held before accounts ----

const oldDocs = {
  'logs/hack': { schema: 1, entries: [{ d: '2026-09-14', ph: 'strength', w: 200, s: 3, r: 8 }, { d: '2026-09-21', ph: 'strength', w: 210, s: 3, r: 8 }] },
  'body/main': { entries: [{ wk: '2026-09-13', d: '2026-09-14', w: 181 }] },
  'weeks/2026-09-13': { prog: 'A', done: {}, skipped: {}, moved: {}, ph: {}, warm: {} },
};

test('data from before accounts is uploaded once, all of it, and a second phone sees it', async ({ browser, user }) => {
  const a = await newPhone(browser, user, oldDocs);
  const page = await a.open({ blank: true });
  const card = page.getByRole('status').filter({ hasText: 'Upload this device’s data?' });
  await expect(card).toBeVisible();
  await expect(card).toContainText('2 logged sessions');
  await expect(card).toContainText('1 body weight');
  expect(await server.counts(user)).toEqual({ entries: 0, body: 0, weeks: 0 }); // nothing goes until the user says so

  await card.getByRole('button', { name: 'Upload' }).click();
  await expect(card).toHaveCount(0);
  expect(await server.counts(user)).toEqual({ entries: 2, body: 1, weeks: 1 });

  // The phone shows what it uploaded, and the old copy is still on the device.
  await page.locator('#tab-progress').click();
  await openExerciseCharts(page);
  await page.locator('.pcard', { hasText: 'Hack Squat' }).click();
  await expect(page.locator('table.hist:not(.bwtab) tbody tr')).toHaveCount(2);
  expect(await page.evaluate(() => localStorage.getItem('ironlog:logs/hack'))).toContain('"w":210');

  // Reloading does not offer it again, and a second phone with nothing of its own sees the same.
  await page.reload();
  await expect(page.locator('#live-status')).not.toContainText('Loading…', { timeout: 30_000 });
  await expect(page.getByRole('status').filter({ hasText: 'Upload this device’s data?' })).toHaveCount(0);
  const b = await newPhone(browser, user);
  const second = await b.open({ blank: true }); // the upload has no program, so the board is blank (ADR 021); the history is there
  await second.locator('#tab-progress').click();
  await openExerciseCharts(second);
  await second.locator('.pcard', { hasText: 'Hack Squat' }).click();
  await expect(second.locator('table.hist:not(.bwtab) tbody tr')).toHaveCount(2);
  expect(await server.counts(user)).toEqual({ entries: 2, body: 1, weeks: 1 });
  await a.close();
  await b.close();
});

test('once something new is logged the upload is no longer possible, and the card says so instead of failing', async ({ browser, user }) => {
  const a = await newPhone(browser, user, oldDocs);
  const page = await a.open({ blank: true });
  await expect(page.getByRole('status').filter({ hasText: 'Upload this device’s data?' })).toBeVisible();
  // The account gets data from somewhere else (another phone) before this one uploads. A new account's board has no card to tick here.
  await server.seedPrograms(user);
  await page.reload();
  await expect(page.locator('#live-status')).not.toContainText('Loading…', { timeout: 30_000 });
  const info = page.getByRole('status').filter({ hasText: 'Old data on this device' });
  await expect(info).toBeVisible();
  await expect(info).toContainText('cannot be added automatically');
  expect(await server.counts(user)).toEqual({ entries: 0, body: 0, weeks: 0 }); // the old data was not mixed in
  await info.getByRole('button', { name: 'Got it' }).click();
  await expect(info).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#live-status')).not.toContainText('Loading…', { timeout: 30_000 });
  await expect(page.getByRole('status').filter({ hasText: /Old data on this device|Upload this device/ })).toHaveCount(0);
  await a.close();
});

test('an export file from another copy of the app is uploaded into an empty account, and a blocked second try is explained', async ({ browser, user }) => {
  const exportFile = {
    app: 'iron-log', format: 1, exportedAt: '2026-10-07T15:20:41.590Z', config: { rest: 90, ghBackup: { repo: 'a/b', token: 'ghp_secret' } },
    programs: {}, library: [], weeks: { '2026-09-13': { prog: 'A', done: {}, skipped: {}, moved: {}, ph: {}, warm: {} } }, experiments: [], stretchWeeks: {},
    // two exercises with identical old entries: the collision the real data once had
    logs: { hack: [{ d: '2026-09-14', ph: 'strength', w: 200, s: 3, r: 8 }], dip: [{ d: '2026-09-14', ph: 'strength', w: 200, s: 3, r: 8 }] },
    body: [{ wk: '2026-09-13', d: '2026-09-14', w: 181 }],
  };
  const a = await newPhone(browser, user);
  const page = await a.open({ blank: true });
  await goSettings(page);
  await page.getByText('Save or load a file yourself').click(); // the upload is in that fold of Backups & data
  const panel = page.locator('details.manualcopy');
  const choose = () => panel.locator('input[aria-label="Loadbearer export file"]').setInputFiles({ name: 'export.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(exportFile)) });
  await choose();
  await expect(panel).toContainText('2 logged sessions');
  await expect(panel).toContainText('keep separate ids');
  expect(await server.counts(user)).toEqual({ entries: 0, body: 0, weeks: 0 });
  await panel.getByRole('button', { name: 'Upload to my account' }).click();
  await expect.poll(() => server.counts(user)).toEqual({ entries: 2, body: 1, weeks: 1 }); // both colliding entries arrived

  // The account now holds data, so the same section explains instead of offering a second upload.
  await expect(panel).toContainText('already has data');
  await expect(panel.getByRole('button', { name: 'Choose export file…' })).toHaveCount(0);

  // A second phone sees the uploaded data.
  const b = await newPhone(browser, user);
  const second = await b.open({ blank: true }); // the upload has no program, so the board is blank (ADR 021); the history is there
  await second.locator('#tab-progress').click();
  await openExerciseCharts(second);
  await second.locator('.pcard', { hasText: 'Hack Squat' }).click();
  await expect(second.locator('table.hist:not(.bwtab) tbody tr')).toHaveCount(1);
  await a.close();
  await b.close();
});

test('erasing everything from one phone empties the database, and the other phone clears itself', async ({ browser, user }) => {
  await server.seedPrograms(user);
  const a = await newPhone(browser, user);
  const b = await newPhone(browser, user);
  const first = await a.open();
  await first.locator('#chk-A-d1s1').click();
  await expect.poll(async () => (await server.counts(user)).entries).toBe(1);
  const second = await b.open();
  await expectFolded(second, 'A-d1s1'); // the other phone has it

  await goSettings(first);
  const panel = first.getByRole('region', { name: 'Delete my data' });
  await panel.getByLabel(/Type ERASE/).fill('ERASE');
  await panel.getByRole('button', { name: 'Erase everything permanently' }).click();
  await expect.poll(() => server.counts(user)).toEqual({ entries: 0, body: 0, weeks: 0 });

  // The other phone drops its copy at its next pull; a reload is one.
  await second.reload();
  await expect(second.locator('#live-status')).not.toContainText('Loading…', { timeout: 30_000 });
  await expect(second.locator('#chk-A-d1s1')).toHaveCount(0); // the account is empty again, so its board is blank (ADR 016)
  await a.close();
  await b.close();
});

// ADR 165: an account whose warm-up is still in the config document gets it moved into the stretch list by the first phone that loads, with its ticks;
// the server holds the items as stretch rows and an empty old list, and a second phone shows each item once and does not move anything again.
test('the old warm-up list moves into the stretch list once, and a second phone sees it as the Warm-up group', async ({ browser, user }) => {
  await server.seedPrograms(user);
  await server.seedOldWarmup(user);
  const a = await newPhone(browser, user);
  const page = await a.open();
  await page.locator('#board-stretches').click();
  const warm = (pg, col) => pg.locator(`#scol-${col} article.card`).filter({ has: pg.locator('.tag', { hasText: /^Warm-up$/ }) }); // an ordinary group card named Warm-up (no special class since the reference list, ADR 168)
  const group = col => warm(page, col);
  await expect(group(3).locator('.strrow')).toHaveCount(2);
  await expect(group(3).locator('.strrow input.chk')).toHaveCount(0); // the page shows no ticks any more; the stored 3:warm:w1 tick is kept in the week document
  await expect.poll(() => server.warmup(user), { message: 'the move reaches the database' }).toMatchObject({ cfgWarmup: [], ids: ['warm:w1', 'warm:w2'] });
  const b = await newPhone(browser, user);
  const second = await b.open();
  await second.locator('#board-stretches').click();
  await expect(warm(second, 1).locator('.strrow')).toHaveCount(2);
  await expect(warm(second, 2).locator('.strrow')).toHaveCount(1);
  expect(await server.warmup(user)).toMatchObject({ cfgWarmup: [], ids: ['warm:w1', 'warm:w2'] });
  await a.close(); await b.close();
});
