import { describe, expect, it } from 'vitest';
import type { LogEntry, Snapshot } from '../types.ts';
import { BUILTIN } from './data.js';
import { DEFAULT_CFG } from './logic.js';
import { buildCsv, buildDataFile, cardioRows, buildOverallWorkbook, parseDataFile } from './export.js';
import { parseCsvExport, parseExcelExport } from './excelImport.js';
import { normConfig } from '../shared/config.js';

// A backup, an Excel workbook and a CSV each carry a cardio session through export and import without loss (ADR 182).
const cardio: LogEntry = { d: '2026-12-09', ph: 'cardio', s: 1, sec: 1800, sets: [{ sec: 1800, eff: 6, dist: 8.2, hr: 142, hrMax: 171 }], wk: '2026-12-06', id: 'c1' };
const lift: LogEntry = { d: '2026-12-08', ph: 'strength', w: 135, s: 3, r: 5, sets: [{ w: 135, r: 5 }, { w: 135, r: 5 }, { w: 135, r: 5 }], id: 'l1' };
const snap = (): Snapshot => ({ cfg: { ...structuredClone(DEFAULT_CFG), ex: { bike: { n: 'Zone 2 bike' } } }, logs: { bike: [cardio], squat: [lift] }, programs: { A: BUILTIN.A, B: BUILTIN.B }, library: [], body: [] } as unknown as Snapshot);
const key = (e: LogEntry) => ({ d: e.d, ph: e.ph, sec: e.sec, sets: e.sets });

describe('cardio round trips', () => {
  it('the JSON data file keeps the entry whole', () => {
    const back = parseDataFile(JSON.stringify(buildDataFile(snap(), {})));
    expect(back.logs.bike).toEqual([expect.objectContaining({ ph: 'cardio', sec: 1800, sets: [{ sec: 1800, eff: 6, dist: 8.2, hr: 142, hrMax: 171 }] })]);
    expect(back.logs.squat).toHaveLength(1);
  });
  it('the Excel workbook: the Cardio sheet imports back, and the lift Sessions sheet is not touched by it', async () => {
    const X = await import('xlsx');
    const buf = X.write(buildOverallWorkbook(X, snap(), {}), { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    const back = await parseExcelExport(buf, snap().cfg);
    const bikeId = Object.keys(back.logs).find(id => back.logs[id]!.some(e => e.ph === 'cardio'))!;
    expect(back.logs[bikeId]!.map(key)).toEqual([key(cardio)]);
    expect(back.logs.squat!.map(e => e.ph)).toEqual(['strength']);
    expect(back.excel.skipped).toBe(0);
  });
  it('the CSV: the cardio block imports back and is not read as lift rows', async () => {
    const back = await parseCsvExport(buildCsv(snap()), snap().cfg);
    const bikeId = Object.keys(back.logs).find(id => back.logs[id]!.some(e => e.ph === 'cardio'))!;
    expect(back.logs[bikeId]!.map(key)).toEqual([key(cardio)]);
    expect(back.logs.squat!.map(e => e.ph)).toEqual(['strength']);
    expect(back.excel.skipped).toBe(0);
  });
});

describe('the exercise setting for Pre or Post-workout (cardioAt)', () => {
  it('keeps pre and post and drops anything else without touching the rest of the exercise', () => {
    const ex = normConfig({ ex: { a: { n: 'Bike', cardioAt: 'pre' }, b: { n: 'Row', cardioAt: 'post', step: 5 }, c: { n: 'Run', cardioAt: 'during' }, d: { n: 'Swim', cardioAt: 3 } } }).ex!;
    expect(ex.a).toEqual({ n: 'Bike', cardioAt: 'pre' });
    expect(ex.b).toEqual({ n: 'Row', cardioAt: 'post', step: 5 });
    expect(ex.c).toEqual({ n: 'Run' });
    expect(ex.d).toEqual({ n: 'Swim' });
  });
  it('a skip mark is not exported as a cardio session', async () => {
    const skip: LogEntry = { d: '2026-12-10', ph: 'cardio', auto: true, n: 'Skipped', id: 's1' } as LogEntry;
    const S = snap(); S.logs.bike = [cardio, skip];
    const rows = cardioRows(S);
    expect(rows).toHaveLength(2); // header and the one real session
    expect(rows.slice(1).map(r => r[0])).toEqual(['2026-12-09']);
    const X = await import('xlsx');
    const buf = X.write(buildOverallWorkbook(X, S, {}), { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    expect((await parseExcelExport(buf, S.cfg)).excel.skipped).toBe(0);
  });
});
