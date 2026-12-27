// ADR 158: a log entry notes which progression step its exercise was on, through the write paths (addEntry, a check-off) and a backup round trip.
// An exercise with no steps, and every older entry, has no step name.
import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest';
import { clearStorage } from '../test/browserStubs.js';

let useAppStore: any, BUILTIN: any, DEFAULT_CFG: any, summarizeSets: any, normSupplements: any;
const st = () => useAppStore.getState();
const tick = () => new Promise(r => setTimeout(r, 0));
const blank = () => ({
  cfg: structuredClone(DEFAULT_CFG), logs: {}, week: { prog: null, done: {}, skipped: {}, moved: {}, ph: {}, warm: {} }, weekHist: {},
  body: [], library: [], experiments: [], stretches: [], stretchExps: [], supp: normSupplements(null), grocery: { stores: [], items: [] }, groceryMonths: {}, programs: { A: BUILTIN.A, B: BUILTIN.B }, modal: null,
  importDraft: null, importBusy: false, importError: '', importCount: 0, saveFlag: '', uncheckNote: null, moveNote: null,
});
const PROG = [{ n: 'Dead hang' }, { n: 'Negative pull-up' }, { n: 'Pull-up' }];

// The check-off dates depend on today's weekday (on the first day of a week, `defaultLogDate` also counts the week before as containing today), so the clock is pinned to a Wednesday.
beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 23, 12, 0, 0));
  ({ useAppStore } = await import('./useAppStore.js'));
  ({ BUILTIN } = await import('../lib/data.js'));
  ({ DEFAULT_CFG, summarizeSets } = await import('../lib/logic.js'));
  ({ normSupplements } = await import('../lib/water.js'));
  await st().init();
});
afterAll(() => { vi.useRealTimers(); });
beforeEach(() => { clearStorage(); useAppStore.setState(blank()); });

const exOf = (slotId: string) => st().slotById(slotId).items[0].ex as string;
const withSteps = (ex: string, progAt?: number) => useAppStore.setState({ cfg: { ...structuredClone(DEFAULT_CFG), ex: { [ex]: { n: ex, prog: PROG, ...(progAt ? { progAt } : {}) } } } });
const todayStr = () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
const sheetEntry = (slot: string) => { const wk = st().weekKey(); return { d: todayStr(), ph: 'hyp', ...summarizeSets([{ w: 45, r: 12 }], false), slot, wk }; };

describe('step name on log entries', () => {
  it('addEntry notes the exercise’s current step on a new entry; an entry that already has an id (a restore) is not stamped with the later step', () => {
    const ex = exOf('A-d1s1'); withSteps(ex, 2);
    expect(st().addEntry('A-d1s1', 0, sheetEntry('A-d1s1'))).toBe(true);
    expect(st().logs[ex].at(-1).stepName).toBe('Negative pull-up');
    withSteps(ex, 3); // the exercise moved on
    st().addEntry('A-d1s1', 0, { ...sheetEntry('A-d1s1'), slot: 'A-restored', id: 'L-restored' });
    expect(st().logs[ex].find((e: any) => e.id === 'L-restored')).not.toHaveProperty('stepName');
    st().addEntry('A-d1s1', 0, { ...sheetEntry('A-d1s1'), slot: 'A-fresh' });
    expect(st().logs[ex].find((e: any) => e.slot === 'A-fresh').stepName).toBe('Pull-up');
  });

  it('a back-dated session gets no step, and a session dated today gets the current one', () => {
    const ex = exOf('A-d1s1'); withSteps(ex, 2);
    st().addEntry('A-d1s1', 0, { ...sheetEntry('A-d1s1'), d: '2020-01-06', slot: 'A-old' });
    expect(st().logs[ex].find((e: any) => e.slot === 'A-old')).not.toHaveProperty('stepName');
    st().addEntry('A-d1s1', 0, { ...sheetEntry('A-d1s1'), slot: 'A-now' });
    expect(st().logs[ex].find((e: any) => e.slot === 'A-now').stepName).toBe('Negative pull-up');
  });

  it('editing a logged session keeps its step name even after the exercise moved on', () => {
    const ex = exOf('A-d1s1'); withSteps(ex, 2);
    st().addEntry('A-d1s1', 0, sheetEntry('A-d1s1'));
    withSteps(ex, 3);
    const target = st().logs[ex].at(-1);
    const { w, s, r, sec, sets: _s, auto, n, d, ph: _p, ...rest } = target; // the edit sheet's own spread (EditEntry)
    expect(st().updateLog(ex, target, { ...rest, d: target.d, ph: 'hyp', ...summarizeSets([{ w: 50, r: 8 }], false) })).toBe(true);
    expect(st().logs[ex].at(-1)).toMatchObject({ stepName: 'Negative pull-up', w: 50 });
  });

  it('a phase redo of a check-off logged before the exercise had steps stays without a step', () => {
    const ex = exOf('A-d3s1');
    st().checkCard('A-d3s1', true); // no steps yet
    withSteps(ex, 2);
    st().setPhase('A-d3s1', 0, 'strength');
    expect(st().logs[ex].find((e: any) => e.auto)).toMatchObject({ ph: 'strength' });
    expect(st().logs[ex].find((e: any) => e.auto)).not.toHaveProperty('stepName');
  });

  it('changing a ticked card’s phase redoes the check-off on the step it was logged on', () => {
    const ex = exOf('A-d3s1'); withSteps(ex, 2);
    st().checkCard('A-d3s1', true);
    withSteps(ex, 3);
    st().setPhase('A-d3s1', 0, 'strength');
    expect(st().logs[ex].find((e: any) => e.auto)).toMatchObject({ ph: 'strength', stepName: 'Negative pull-up' });
  });

  it('a check-off notes the step, and an exercise without steps notes none', () => {
    const ex = exOf('A-d3s1'); withSteps(ex);
    st().checkCard('A-d3s1', true);
    expect(st().logs[ex].find((e: any) => e.auto).stepName).toBe('Dead hang');
    const other = exOf('A-d1s1'); st().checkCard('A-d1s1', true);
    expect(st().logs[other].find((e: any) => e.auto)).not.toHaveProperty('stepName');
  });

  it('a check-off in a past week notes no step; this week and a later week still do (ADR 158)', () => {
    const ex = exOf('A-d3s1'); withSteps(ex);
    st().gotoWeek('prev');
    st().checkCard('A-d3s1', true);
    expect(st().logs[ex].find((e: any) => e.auto)).toBeTruthy(); // the check-off still logs, only the step is left off
    expect(st().logs[ex].find((e: any) => e.auto)).not.toHaveProperty('stepName');
    st().gotoWeek('today'); st().checkCard('A-d3s1', true);
    expect(st().logs[ex].find((e: any) => e.auto && e.wk === st().weekKey()).stepName).toBe('Dead hang');
    st().gotoWeek('next'); st().checkCard('A-d3s1', true);
    expect(st().logs[ex].find((e: any) => e.auto && e.wk === st().weekKey()).stepName).toBe('Dead hang');
  });

  it('an older entry with no step name stays valid and is untouched by a later save', () => {
    const ex = exOf('A-d1s1');
    useAppStore.setState({ logs: { [ex]: [{ id: 'L-old', d: st().weekKey(), w: 45, r: 12, slot: 'A-d1s1', wk: st().weekKey() }] } });
    withSteps(ex, 2);
    st().addEntry('A-d1s1', 0, { ...sheetEntry('A-d1s1'), slot: 'A-d1s1b' });
    expect(st().logs[ex].find((e: any) => e.id === 'L-old')).not.toHaveProperty('stepName');
  });

  it('the step name survives export, wipe, Replace restore and export again', async () => {
    const ex = exOf('A-d1s1'); withSteps(ex, 2);
    st().addEntry('A-d1s1', 0, sheetEntry('A-d1s1')); await tick();
    const first = JSON.parse((await st().buildExportFile('data')).data);
    expect(first.logs[ex].at(-1).stepName).toBe('Negative pull-up'); // the fill reached the file
    useAppStore.setState(blank()); clearStorage();
    await st().pasteImport(JSON.stringify(first));
    await st().applyImport('replace'); await tick();
    const second = JSON.parse((await st().buildExportFile('data')).data);
    expect(second.logs[ex].at(-1).stepName).toBe('Negative pull-up');
    const { exportedAt: _a, ...a } = first; const { exportedAt: _b, ...b } = second;
    expect(b).toEqual(a);
  });
});
