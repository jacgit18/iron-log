import { describe, it, expect } from 'vitest';
import * as X from 'xlsx';
import { BUILTIN } from './data.js';
import { DEFAULT_CFG } from './logic.js';
import { buildOverallWorkbook, buildWeekWorkbook } from './export.js';
import { buildCsv } from './export.js';
import { parseExcelExport, parseCsvExport, entryKey, checkOffsFromLogs } from './excelImport.js';
import { isDone, isItemDone, normWeek } from './logic.js';
import { slotsFor } from './data.js';

const cfg = () => ({ ...structuredClone(DEFAULT_CFG), mode: 2, rest: 60, rm: { hack: 400 }, ex: { myhold: { n: 'My Hold' } } });
const S = () => ({
  cfg: cfg(),
  logs: {
    hack: [{ d: '2026-09-21', ph: 'hyp', w: 270, s: 2, r: 12, sets: [{ w: 270, r: 15 }, { w: 270, r: 12 }], wk: '2026-09-20' }],
    myhold: [{ d: '2026-12-31', ph: 'iso', w: null, s: 3, sec: 30 }],
  },
  programs: { A: BUILTIN.A, B: BUILTIN.B },
  library: [],
  body: [{ wk: '2026-09-20', d: '2026-09-21', w: 180.5 }],
});
const toBytes = wb => X.write(wb, { type: 'array', bookType: 'xlsx' });

// What Excel and Google Sheets do on save: "YYYY-MM-DD" text in the date columns becomes a real date.
function resaveWithRealDates(bytes) {
  const wb = X.read(bytes, { type: 'array' });
  ['Sessions', 'Body weight'].forEach(name => {
    const ws = wb.Sheets[name];
    Object.keys(ws).filter(k => /^[AB]([2-9]|\d\d+)$/.test(k)).forEach(k => {
      const c = ws[k];
      if (c.t === 's' && /^\d{4}-\d{2}-\d{2}$/.test(c.v)) {
        const [y, m, d] = c.v.split('-').map(Number);
        ws[k] = { t: 'd', v: new Date(Date.UTC(y, m - 1, d)) };
      }
    });
  });
  return toBytes(wb);
}

describe('Excel import', () => {
  it('reads back what the overall workbook exported', async () => {
    const d = await parseExcelExport(toBytes(buildOverallWorkbook(X, S(), {})), cfg());
    expect(d.logs.hack).toEqual([S().logs.hack[0]]);
    expect(d.logs.myhold).toEqual([{ d: '2026-12-31', ph: 'iso', w: null, s: 3, sec: 30, wk: '2026-12-27' }]);
    expect(d.body).toEqual(S().body);
    expect(d.config.rm).toEqual({ hack: 400 });
    expect(d.excel).toMatchObject({ settings: { mode: 2, rest: 60 }, skipped: 0, newExercises: [] });
  });

  it('keeps an exercise skipped on its own (skipped["id#i"]) through an export and an import', async () => {
    const weeks = { '2026-09-20': { done: { 'A-d1s1#0': true }, skipped: { 'A-d1s1#1': true, 'A-d2s3': true }, moved: {}, ph: {}, warm: {} } };
    const d = await parseExcelExport(toBytes(buildOverallWorkbook(X, S(), weeks)), cfg());
    expect(d.weeks['2026-09-20'].skipped).toEqual({ 'A-d1s1#1': true, 'A-d2s3': true });
    expect(d.weeks['2026-09-20'].done).toEqual({ 'A-d1s1#0': true });
  });

  it('still imports after the file was re-saved in Excel or Sheets (regression: every row was skipped)', async () => {
    const bytes = toBytes(buildOverallWorkbook(X, S(), {}));
    const plain = await parseExcelExport(bytes, cfg());
    const resaved = await parseExcelExport(resaveWithRealDates(bytes), cfg());
    expect(resaved.excel.skipped).toBe(0);
    expect(resaved.logs).toEqual(plain.logs);
    expect(resaved.body).toEqual(plain.body);
  });

  it('keeps custom exercise ids from a full workbook', async () => {
    const d = await parseExcelExport(toBytes(buildOverallWorkbook(X, S(), {})), { ...structuredClone(DEFAULT_CFG) });
    expect(d.excel).toMatchObject({ complete: true, newExercises: [] });
    expect(d.config.ex).toEqual({ myhold: { n: 'My Hold' } });
    expect(d.logs.myhold).toHaveLength(1);
  });

  it('creates custom exercises for names it does not know (older workbooks)', async () => {
    const wb = buildOverallWorkbook(X, S(), {});
    ['Programs', 'Program info', 'Saved versions', 'Check-offs', 'Config'].forEach(n => { delete wb.Sheets[n]; wb.SheetNames = wb.SheetNames.filter(x => x !== n); });
    Object.keys(wb.Sheets.Sessions).filter(k => /^O\d+$/.test(k)).forEach(k => delete wb.Sheets.Sessions[k]);
    const bytes = toBytes(wb);
    const d = await parseExcelExport(bytes, { ...structuredClone(DEFAULT_CFG) }); // "My Hold" isn't defined here
    expect(d.excel.newExercises).toEqual(['My Hold']);
    expect(d.config.ex).toEqual({ 'my-hold': { n: 'My Hold' } });
    expect(d.logs['my-hold']).toHaveLength(1);
  });

  it('keeps a saved program archived through an export and import', async () => {
    const lib = [{ id: 'keep1', name: 'Kept', at: '2026-10-01T00:00:00Z', created: true, prog: structuredClone(BUILTIN.A) }, { id: 'park1', name: 'Parked', at: '2026-10-02T00:00:00Z', archived: true, prog: structuredClone(BUILTIN.B) }];
    const d = await parseExcelExport(toBytes(buildOverallWorkbook(X, { ...S(), library: lib }, {})), cfg());
    expect(d.library.map(i => [i.id, !!i.archived, !!i.created])).toEqual([['keep1', false, true], ['park1', true, false]]);
  });

  it('matches entries already in the app, so importing twice adds nothing', async () => {
    const d = await parseExcelExport(toBytes(buildOverallWorkbook(X, S(), {})), cfg());
    const have = new Set(Object.values(S().logs).flat().map(entryKey));
    expect(Object.values(d.logs).flat().every(e => have.has(entryKey(e)))).toBe(true);
  });

  it('explains which files it cannot import', async () => {
    const week = toBytes(buildWeekWorkbook(X, S(), '2026-09-20', {}));
    await expect(parseExcelExport(week, cfg())).rejects.toThrow('single-week Excel file');
    const other = X.utils.book_new(); X.utils.book_append_sheet(other, X.utils.aoa_to_sheet([['a']]), 'Sheet1');
    await expect(parseExcelExport(toBytes(other), cfg())).rejects.toThrow('isn’t a Loadbearer Excel export');
    await expect(parseExcelExport(new TextEncoder().encode('hello').buffer, cfg())).rejects.toThrow();
  });
});

describe('check-offs from imported sessions', () => {
  const programs = { A: BUILTIN.A, B: BUILTIN.B };
  const slot = (k, id) => slotsFor(BUILTIN[k]).find(s => s.id === id);

  it('checks off each logged exercise in the week it was logged', () => {
    const logs = {
      hack: [{ d: '2026-09-22', ph: 'hyp', w: 270, s: 4, r: 15, slot: 'A-d3s1' }],
      chestpress: [{ d: '2026-09-23', ph: 'hyp', w: 25, s: 4, r: 15, slot: 'A-d2s5', wk: '2026-09-20' }],
      zercher: [{ d: '2026-09-30', ph: 'strength', w: 50, s: 4, r: 6, slot: 'A-d1s6' }],
    };
    const weeks = checkOffsFromLogs(DEFAULT_CFG, programs, logs, {});
    expect(Object.keys(weeks).sort()).toEqual(['2026-09-20', '2026-09-27']);
    const w = weeks['2026-09-20'];
    expect(isDone(slot('A', 'A-d3s1'), w)).toBe(true);
    // Only the logged half of a superset.
    expect([isItemDone(slot('A', 'A-d2s5'), 0, w), isItemDone(slot('A', 'A-d2s5'), 1, w)]).toEqual([false, true]);
    expect(isItemDone(slot('A', 'A-d1s6'), 1, weeks['2026-09-27'])).toBe(true);
  });

  it('uses the program that week ran and skips sessions it cannot place', () => {
    const c = { ...DEFAULT_CFG, mode: 2, m2Even: 'A' }; // September (odd month) runs Program B
    const logs = {
      farmers: [{ d: '2026-09-22', ph: 'strength', w: 40, s: 3, r: 6, slot: 'B-d2s1' }],
      hack: [{ d: '2026-09-22', w: 270, s: 4, r: 15, slot: 'A-d3s1' }, { d: '2026-09-22', w: 270, s: 4, r: 15 }],
    };
    const w = checkOffsFromLogs(c, programs, logs, {})['2026-09-20'];
    expect(w.done).toEqual({ 'B-d2s1': true, 'B-d2s1#0': true });
    // A saved week that was switched to Program A uses A's cards instead.
    const wA = checkOffsFromLogs(c, programs, logs, { '2026-09-20': normWeek({ prog: 'A' }) })['2026-09-20'];
    expect(wA.done).toEqual({ 'A-d3s1': true });
  });

  it('works on sessions read back from an exported workbook', async () => {
    const s = S(); s.logs.hack[0].slot = 'A-d3s1';
    const d = await parseExcelExport(toBytes(buildOverallWorkbook(X, s, {})), cfg());
    const weeks = checkOffsFromLogs({ ...DEFAULT_CFG }, programs, d.logs, {});
    expect(weeks['2026-09-20'].done).toEqual({ 'A-d3s1': true });
  });
});

describe('entries logged by check-offs', () => {
  it('stay marked through an Excel export and import', async () => {
    const s = S(); s.logs.hack[0].auto = true;
    const d = await parseExcelExport(toBytes(buildOverallWorkbook(X, s, {})), cfg());
    expect(d.logs.hack[0].auto).toBe(true);
    expect(d.logs.hack[0].n).toBeUndefined();
    expect(entryKey(d.logs.hack[0])).toBe(entryKey(s.logs.hack[0]));
  });
});

describe('progression step column (ADR 158)', () => {
  const withStep = (name = 'Assisted pistol') => { const s = S(); s.logs.hack[0].stepName = name; return s; };
  // A workbook as an older export wrote it: 15 columns.
  const dropStepColumn = bytes => {
    const wb = X.read(bytes, { type: 'array' });
    const ws = wb.Sheets.Sessions; const range = X.utils.decode_range(ws['!ref']);
    for (let r = range.s.r; r <= range.e.r; r++) delete ws[X.utils.encode_cell({ r, c: 15 })];
    range.e.c = 14; ws['!ref'] = X.utils.encode_range(range);
    return toBytes(wb);
  };
  const setCell = (bytes, addr, v) => { const wb = X.read(bytes, { type: 'array' }); wb.Sheets.Sessions[addr] = { t: 's', v }; return toBytes(wb); };
  it('Excel: export then import keeps stepName, and no entry is lost or doubled', async () => {
    const d = await parseExcelExport(toBytes(buildOverallWorkbook(X, withStep(), {})), cfg());
    expect(d.logs.hack).toEqual([withStep().logs.hack[0]]);
    expect(d.logs.hack[0].stepName).toBe('Assisted pistol');
    expect(d.logs.myhold).toHaveLength(1);
    expect(d.logs.myhold[0]).not.toHaveProperty('stepName');
    expect(d.excel.skipped).toBe(0);
  });
  it('Excel: an old 15-column workbook still imports, with no stepName', async () => {
    const d = await parseExcelExport(dropStepColumn(toBytes(buildOverallWorkbook(X, withStep(), {}))), cfg());
    expect(d.logs.hack).toHaveLength(1); expect(d.logs.myhold).toHaveLength(1);
    expect(d.logs.hack[0]).not.toHaveProperty('stepName');
  });
  it('Excel: a blank or whitespace-only cell gives no stepName', async () => {
    const bytes = toBytes(buildOverallWorkbook(X, withStep(), {}));
    const blank = await parseExcelExport(setCell(bytes, 'P2', ''), cfg());
    expect(blank.logs.hack[0]).not.toHaveProperty('stepName');
    const spaces = await parseExcelExport(setCell(bytes, 'P2', '   '), cfg());
    expect(spaces.logs.hack[0]).not.toHaveProperty('stepName');
  });
  it('Excel: the name is trimmed and cut to 60 characters', async () => {
    const bytes = toBytes(buildOverallWorkbook(X, withStep(), {}));
    expect((await parseExcelExport(setCell(bytes, 'P2', '  Box pistol  '), cfg())).logs.hack[0].stepName).toBe('Box pistol');
    expect((await parseExcelExport(setCell(bytes, 'P2', 'x'.repeat(80)), cfg())).logs.hack[0].stepName).toBe('x'.repeat(60));
  });
  it('Excel: a formula-looking name round-trips unchanged', async () => {
    const d = await parseExcelExport(toBytes(buildOverallWorkbook(X, withStep('=1+1'), {})), cfg());
    expect(d.logs.hack[0].stepName).toBe('=1+1');
  });
  it('Excel: importing twice adds nothing more (entryKey ignores the step, so a stepped entry matches itself)', async () => {
    const d = await parseExcelExport(toBytes(buildOverallWorkbook(X, withStep(), {})), cfg());
    const have = new Set(Object.values(withStep().logs).flat().map(entryKey));
    expect(Object.values(d.logs).flat().every(e => have.has(entryKey(e)))).toBe(true);
  });
  it('Excel: the exercise\'s progression steps in Config round-trip', async () => {
    const s = withStep(); s.cfg.ex.myhold.prog = [{ n: 'Box pistol' }, { n: 'Assisted pistol' }]; s.cfg.ex.myhold.progAt = 2;
    const d = await parseExcelExport(toBytes(buildOverallWorkbook(X, s, {})), cfg());
    expect(d.config.ex.myhold.prog).toEqual(s.cfg.ex.myhold.prog);
    expect(d.config.ex.myhold.progAt).toBe(2);
  });
  it('CSV: export then import keeps stepName, including one that looks like a formula', async () => {
    for (const name of ['Assisted pistol', '=1+1', "'@x", 'Step, "two"']) {
      const d = await parseCsvExport(buildCsv(withStep(name)), cfg());
      expect(d.logs.hack[0].stepName).toBe(name);
      expect(d.logs.myhold[0]).not.toHaveProperty('stepName');
    }
  });
  it('CSV: an old file without the column still imports', async () => {
    // Drop the column by header name, reading the CSV properly (a cell may hold commas or quotes).
    const rows = (await import('xlsx')).utils.sheet_to_json(X.read(buildCsv(withStep()), { type: 'string', raw: true }).Sheets.Sheet1, { header: 1, defval: '' });
    const at = rows[0].indexOf('progression_step'); expect(at).toBeGreaterThan(0);
    const q = v => (/[",\n\r]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v));
    const old = rows.map(r => r.filter((_, i) => i !== at).map(q).join(',')).join('\r\n');
    expect(old.split('\r\n')[0].endsWith('week_of')).toBe(true);
    const d = await parseCsvExport(old, cfg());
    expect(d.logs.hack).toHaveLength(1); expect(d.logs.hack[0]).not.toHaveProperty('stepName');
  });
});

describe('CSV import (fallback)', () => {
  it('reads back the sessions from the CSV export', async () => {
    const s = S(); s.logs.hack[0].n = 'Felt, "heavy"';
    const d = await parseCsvExport(buildCsv(s), cfg());
    expect(d.logs.hack).toEqual([s.logs.hack[0]]);
    expect(d.logs.myhold).toHaveLength(1);
    expect(d.excel).toMatchObject({ csv: true, skipped: 0 });
    expect(entryKey(d.logs.hack[0])).toBe(entryKey(s.logs.hack[0]));
  });
  it('reads "Abs" from a file made before the abs split as upper and lower abs (2026-10-13)', async () => {
    const s = S();
    const csv = buildCsv(s).split('\n').map((line, i) => (i && line.includes('Hack Squat') ? line.replace('Quads', 'Abs') : line)).join('\n');
    expect(csv).toContain('Abs');
    const d = await parseCsvExport(csv, cfg());
    expect(d.config.muscleMap.hack.p).toEqual(expect.arrayContaining(['upperabs', 'lowerabs']));
    expect(d.config.muscleMap.hack.p).not.toContain('abs');
  });
  it('guards formula-looking text on export and reads it back unchanged', async () => {
    const s = S(); s.logs.hack[0].n = '=1+1';
    const csv = buildCsv(s);
    expect(csv).toContain("'=1+1");
    const d = await parseCsvExport(csv, cfg());
    expect(d.logs.hack[0].n).toBe('=1+1');
  });
  it('round-trips a note that already starts with an apostrophe before a formula character', async () => {
    const s = S(); s.logs.hack[0].n = "'=x";
    const d = await parseCsvExport(buildCsv(s), cfg());
    expect(d.logs.hack[0].n).toBe("'=x");
  });
  it('rejects other CSV files', async () => {
    await expect(parseCsvExport('a,b\n1,2', cfg())).rejects.toThrow('isn’t a Loadbearer CSV export');
  });
});

it('rebuilds check-offs for experiment cards from logged sessions', () => {
  const logs = { hack: [{ d: '2026-09-29', slot: 'X-1', wk: '2026-09-27', w: 100, s: 3, r: 5 }] };
  const weeks = { '2026-09-27': { extra: [{ id: 'X-1', day: 2, ex: 'hack', ph: null }] } };
  const out = checkOffsFromLogs(structuredClone(DEFAULT_CFG), { A: BUILTIN.A, B: BUILTIN.B }, logs, weeks);
  expect(out['2026-09-27'].done['X-1']).toBe(true);
});

describe('hostile workbooks', () => {
  it('ignores a Check-offs key that would write onto Object.prototype', async () => {
    const wb = buildOverallWorkbook(X, S(), {});
    X.utils.sheet_add_aoa(wb.Sheets['Check-offs'], [['2026-09-20', 'warm', '__proto__/polluted', 'Yes']], { origin: -1 });
    await parseExcelExport(toBytes(wb), cfg());
    expect(({}).polluted).toBeUndefined();
  });
});
