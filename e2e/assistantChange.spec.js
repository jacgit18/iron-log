import { test, expect } from '@playwright/test';

// Assistant: change a program you already have (brief ai-assistant-change-program, ADR 178). A unit test cannot catch the wiring this checks: the form's Start from choice becoming one chat
// message, the Changes list drawn from Program A as it is on the device, Save off when nothing changed, and Save adding one program named "<name> (changed)" while Program A stays as it was.
// There is no real API behind `vite preview`, so /api is scripted and the model is stubbed: the draft it returns is what the server would have made from Program A.
const json = (body, status = 200) => route => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const me = { ok: true, userId: 'u1', account: { kind: 'session', email: 'boss@example.com', name: 'Boss', isAdmin: true, isPaid: false, plan: 'free' } };
const lines = (...events) => events.map(e => JSON.stringify(e)).join('\n') + '\n';
const rowBase = { client_updated_at: '2026-01-05T10:00:00Z', version: 1, deleted_at: null };
const card = (id, ex, ph, w, rx) => ({ id, sec: 'Regular', items: [{ ex, ph, w, rx }] });
const rest = [3, 4, 5, 6, 7].map(n => ({ title: `Day ${n}`, slots: [] })); // a program has seven days
const programA = { key: 'A', sledAdded: true, sledTop: true, days: [
  { title: 'Upper', slots: [card('A-d1s1', 'chestpress', 'strength', 100, '3 × 8'), card('A-d1s2', 'latpd', 'hyp', 45, '3 × 10')] },
  { title: 'Lower', slots: [card('A-d2s1', 'legext', 'iso', 60, '3 × 30 s')] },
  ...rest,
] };
const withSuperset = { key: 'A', sledAdded: true, sledTop: true, days: [
  { title: 'Upper', slots: [{ id: 'A-d1s1', sec: 'Regular', type: 'super', items: [{ ex: 'chestpress', ph: 'strength', w: 100, rx: '3 × 8' }, { ex: 'latpd', ph: 'hyp', w: 45, rx: '3 × 10' }] }] },
  { title: 'Lower', slots: [card('A-d2s1', 'legext', 'iso', 60, '3 × 30 s')] },
  ...rest,
] };
const request = { goal: 'swap', daysPerWeek: 2, minutes: 60, equipment: [], avoid: '', base: 'A' };
const same = { title: 'Changed program', days: [
  { title: 'Upper', items: [{ ex: 'chestpress', sets: 3, reps: 8, phase: 'strength' }, { ex: 'latpd', sets: 3, reps: 10, phase: 'hyp' }] },
  { title: 'Lower', items: [{ ex: 'legext', sets: 3, seconds: 30, phase: 'iso' }] },
] };
const swapped = { ...same, days: [
  { title: 'Upper', items: [{ ex: 'dbpress', sets: 4, reps: 8, phase: 'strength' }, { ex: 'latpd', sets: 3, reps: 10, phase: 'hyp' }] },
  same.days[1],
] };
const reply = (draft, note = 'Section names become the day names.') => lines({ t: 'tool', name: 'draft_program' }, { t: 'draft', draft, left: { unknown: 0, repeats: 0, invalid: 0, emptyDays: 0, extraDays: 0 }, note, request }, { t: 'answer', text: 'Here is the changed copy.', tools: ['draft_program'] });

async function open(page, program, chat) {
  await page.addInitScript(() => {
    localStorage.setItem('ironlog:session/admin', 'true');
    for (const k of ['hidetip', 'hidelocal', 'hideprogramguide']) localStorage.setItem(`ironlog:${k}`, '1');
    localStorage.setItem('ironlog:flag:apiSync', 'true');
    localStorage.setItem('ironlog:session/known', 'true');
    localStorage.setItem('ironlog:assistant-consent', '{"v":1}');
  });
  await page.route('**/api/**', json({ ok: false }, 401));
  const ex = { chestpress: { n: 'Chest Press', eq: 'machine' }, dbpress: { n: 'Dumbbell Press', eq: 'dumbbell' }, latpd: { n: 'Lat Pulldown', eq: 'cable' }, legext: { n: 'Leg Extension ISO hold', eq: 'machine' } };
  await page.route('**/api/sync*', json({ rows: [{ table: 'config', key: 'main', data: { ex }, ...rowBase, seq: '1' }, { table: 'programs', key: 'A', data: program, ...rowBase, seq: '2' }], cursor: '2', more: false }));
  await page.route('**/api/commands/**', json({ rows: [], cursor: '3' }));
  await page.route('**/api/me', json(me));
  await page.route('**/api/assistant/status', json({ ok: true, on: true, model: 'claude-sonnet-5-5', maxQuestion: 1000, maxMessages: 20 }));
  await chat();
  await page.goto('/#/board');
  await page.getByRole('button', { name: 'Open the assistant' }).click();
  await page.getByRole('button', { name: 'Draft a program' }).click();
}
async function ask(page, change) {
  const dlg = page.getByRole('dialog', { name: 'Draft a program' });
  await dlg.getByLabel('Start from').selectOption('A');
  await dlg.getByLabel('What should change?').fill(change);
  await dlg.getByRole('button', { name: 'Draft it' }).click();
}

test('Start from Program A sends one message about it; the card lists exactly the changes and Save adds a new program, leaving Program A alone', async ({ page }) => {
  const sent = [];
  await open(page, programA, () => page.route('**/api/assistant/chat', route => { sent.push(route.request().postDataJSON()); return route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: reply(swapped) }); }));
  const dlg = page.getByRole('dialog', { name: 'Draft a program' });
  await expect(dlg.getByLabel('Goal')).toBeVisible();
  await dlg.getByLabel('Start from').selectOption('A');
  await expect(dlg.getByLabel('Goal')).toHaveCount(0); // the goal field now asks what should change
  await expect(dlg.getByLabel('Days a week')).toHaveCount(0); // days, minutes and equipment are the program's own
  await dlg.getByLabel('What should change?').fill('swap the chest press for a dumbbell press and add a set');
  await dlg.getByRole('button', { name: 'Draft it' }).click();
  expect(sent[0].messages[0].content).toContain('Change my Program A');
  expect(sent[0].messages[0].content).toContain('swap the chest press for a dumbbell press and add a set');
  expect(JSON.stringify(sent[0])).not.toContain('Lat Pulldown'); // the browser never sends the program
  const c = page.getByRole('region', { name: 'Draft program: Changed program' });
  await expect(c.getByRole('heading', { name: '2 changes to Program A' })).toBeVisible();
  await expect(c.getByText('Removed Chest Press, 3 × 8 (Day 1)')).toBeVisible();
  await expect(c.getByText('Added Dumbbell Press, 4 × 8 (Day 1)')).toBeVisible();
  await expect(c.getByText('Section names become the day names.')).toBeVisible(); // from the server's note
  await expect(c.getByText('Program A stays as it is: Save adds a new program.')).toBeVisible();
  await c.getByRole('button', { name: 'Save as new program' }).click();
  await expect(c.getByText('Saved as “Program A (changed)”')).toBeVisible();
  await c.getByRole('button', { name: 'Open in the editor' }).click();
  await expect(page).toHaveURL(/#\/program/);
  await expect(page.getByText('Program A (changed)').first()).toBeVisible();
  await page.goto('/#/board');
  await expect(page.getByText('Chest Press').first()).toBeVisible(); // the Board still shows Program A, with its chest press
  await expect(page.getByText('Dumbbell Press')).toHaveCount(0);
});

test('a draft with no differences says No changes and Save is off', async ({ page }) => {
  await open(page, programA, () => page.route('**/api/assistant/chat', route => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: reply(same, '') })));
  await ask(page, 'keep it as it is');
  const c = page.getByRole('region', { name: 'Draft program: Changed program' });
  await expect(c.getByRole('heading', { name: 'No changes' })).toBeVisible();
  await expect(c.getByRole('button', { name: 'Save as new program' })).toBeDisabled();
  await expect(c.getByRole('button', { name: 'Discard' })).toBeEnabled();
});

test('a program a draft cannot hold is refused in words: no card, nothing to save', async ({ page }) => {
  await open(page, withSuperset, () => page.route('**/api/assistant/chat', route => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: lines({ t: 'tool', name: 'draft_program' }, { t: 'answer', text: 'Program A has a superset or an either/or card, which a draft cannot hold yet; change it in the Program editor.', tools: ['draft_program'] }) })));
  await ask(page, 'drop a set');
  await expect(page.getByText('which a draft cannot hold yet; change it in the Program editor.')).toBeVisible();
  await expect(page.getByRole('region', { name: /Draft program/ })).toHaveCount(0);
});
