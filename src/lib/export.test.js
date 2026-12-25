import { describe, it, expect } from 'vitest';
import * as X from 'xlsx';
import { BUILTIN, exInfo } from './data.js';
import { DEFAULT_CFG } from './logic.js';
import { buildWeekWorkbook, buildCsv, buildDataFile, parseDataFile, mergeEntries, mergeWeek, programRows, buildOverallWorkbook } from './export.js';

const snapshot = () => ({
  cfg: { ...structuredClone(DEFAULT_CFG), rm: { hack: 400 } },
  logs: { hack: [{ d: '2026-09-21', ph: 'hyp', w: 270, s: 4, r: 15, n: 'Felt good, "easy"' }], empty: [] },
  programs: { A: BUILTIN.A, B: BUILTIN.B },
  library: [],
  body: [{ wk: '2026-09-27', d: '2026-09-28', w: 181 }, { wk: '2026-09-20', d: '2026-09-21', w: 180.5 }],
});

describe('CSV export', () => {
  it('quotes cells with commas and quotes', () => {
    const [head, row] = buildCsv(snapshot()).split('\r\n');
    expect(head.split(',')[0]).toBe('date');
    expect(row).toContain('Hack Squat,Hypertrophy,270,4,15');
    expect(row).toContain('"Felt good, ""easy"""');
  });
});

describe('progression step in the exports (ADR 158)', () => {
  const stepped = () => { const s = snapshot(); s.logs.hack.push({ d: '2026-09-28', ph: 'hyp', w: 280, s: 3, r: 10, stepName: 'Assisted pistol' }); return s; };
  it('CSV ends with progression_step: the name on a stepped entry, blank on one without', () => {
    const [head, ...rows] = buildCsv(stepped()).split('\r\n');
    expect(head.split(',').pop()).toBe('progression_step');
    expect(head.split(',')[12]).toBe('week_of');
    expect(rows.find(r => r.includes('2026-09-28')).endsWith(',Assisted pistol')).toBe(true);
    expect(rows.find(r => r.includes('2026-09-21')).endsWith(',')).toBe(true);
  });
  it('CSV guards a step name that looks like a formula', () => {
    const s = snapshot(); s.logs.hack[0].stepName = '=1+1';
    expect(buildCsv(s)).toContain(",'=1+1");
    s.logs.hack[0].stepName = '@SUM(A1)';
    expect(buildCsv(s)).toContain(",'@SUM(A1)");
  });
  it('workbook Sessions and Logged sheets end with a Progression step column', () => {
    const S = stepped();
    const wb = buildOverallWorkbook(X, S, {});
    const rows = X.utils.sheet_to_json(wb.Sheets.Sessions, { header: 1, defval: '' });
    expect(rows[0]).toHaveLength(16);
    expect(rows[0][15]).toBe('Progression step');
    expect(rows[0][14]).toBe('Exercise id');
    expect(rows.find(r => r[0] === '2026-09-28')[15]).toBe('Assisted pistol');
    expect(rows.find(r => r[0] === '2026-09-21')[15]).toBe('');
    const wk = X.utils.sheet_to_json(buildWeekWorkbook(X, S, '2026-09-27', {}).Sheets.Logged, { header: 1, defval: '' });
    expect(wk[0][15]).toBe('Progression step');
    expect(wk[1][15]).toBe('Assisted pistol');
  });
  it('a formula-looking step name stays a text cell in the workbook', () => {
    const s = snapshot(); s.logs.hack[0].stepName = '=1+1';
    const ws = buildOverallWorkbook(X, s, {}).Sheets.Sessions;
    expect(ws.P2).toMatchObject({ t: 's', v: '=1+1' });
    expect(ws.P2.f).toBeUndefined();
  });
});

describe('JSON data file', () => {
  it('round-trips through build and parse', () => {
    const weeks = { '2026-09-20': { done: { 'A-d1s1': true } }, '2026-09-27': {}, junk: { done: { x: true } } };
    const text = JSON.stringify(buildDataFile(snapshot(), weeks));
    const d = parseDataFile(text);
    expect(d.config.rm).toEqual({ hack: 400 });
    expect(Object.keys(d.logs)).toEqual(['hack']); // empty logs are left out
    expect(Object.keys(d.weeks)).toEqual(['2026-09-20']); // empty and invalid weeks are left out
    expect(d.weeks['2026-09-20'].done).toEqual({ 'A-d1s1': true });
    expect(d.body.map(b => b.wk)).toEqual(['2026-09-20', '2026-09-27']);
    expect(d.programs).toEqual({}); // built-in programs aren't written out
  });

  it('keeps a week whose only content is a superset exercise moved to another day', () => {
    const split = [{ id: 'S-1m', from: 'A-d1s2', rest: 'S-1r', k: 0, day: 3, item: { ex: 'squat', ph: 'hyp', w: 22.5 } }];
    const d = parseDataFile(JSON.stringify(buildDataFile(snapshot(), { '2026-09-20': { split } })));
    expect(Object.keys(d.weeks)).toEqual(['2026-09-20']);
    expect(d.weeks['2026-09-20'].split).toEqual(split);
  });

  it('rejects files that are not Loadbearer data', () => {
    expect(() => parseDataFile('not json')).toThrow('isn’t valid JSON');
    expect(() => parseDataFile('{"app":"other"}')).toThrow('isn’t a Loadbearer data file');
    expect(() => parseDataFile('{"app":"iron-log","format":99}')).toThrow('newer version');
  });

  it('drops malformed entries instead of failing', () => {
    const d = parseDataFile(JSON.stringify({
      app: 'iron-log', format: 1,
      logs: { hack: [{ d: '2026-09-21', w: 1 }, null, { w: 2 }], 'bad id!': [{ d: '2026-09-21' }] },
      body: [{ wk: '2026-09-20', d: '2026-09-21', w: 0 }, { wk: 'nope', d: 'x', w: 180 }],
      programs: { A: { days: [] } },
    }));
    expect(d.logs).toEqual({ hack: [{ d: '2026-09-21', w: 1 }] });
    expect(d.body).toEqual([]);
    expect(d.programs).toEqual({});
  });
});

describe('merging', () => {
  it('adds only entries that are not already there, sorted by date', () => {
    const a = [{ d: '2026-09-02', w: 1 }];
    const m = mergeEntries(a, [{ d: '2026-09-02', w: 1 }, { d: '2026-09-01', w: 2 }]);
    expect(m).toEqual([{ d: '2026-09-01', w: 2 }, { d: '2026-09-02', w: 1 }]);
  });
  it('keeps local week state and fills in the rest; done beats skipped', () => {
    const local = { prog: 'B', done: { a: true }, moved: { a: 3 } };
    const file = { prog: 'A', done: { b: true }, skipped: { a: true, c: true }, moved: { a: 5, b: 2 } };
    const w = mergeWeek(local, file);
    expect(w.prog).toBe('B');
    expect(w.done).toEqual({ a: true, b: true });
    expect(w.skipped).toEqual({ c: true });
    expect(w.moved).toEqual({ a: 3, b: 2 });
  });
});

it('the week workbook lists experiment cards on the Plan sheet', () => {
  const S = { cfg: structuredClone(DEFAULT_CFG), logs: {}, programs: { A: BUILTIN.A, B: BUILTIN.B }, library: [], body: [], experiments: [] };
  const w = { done: { 'X-1': true }, extra: [{ id: 'X-1', day: 2, ex: 'hack', ph: 'hyp' }] };
  const rows = X.utils.sheet_to_json(buildWeekWorkbook(X, S, '2026-09-27', w).Sheets.Plan, { header: 1 });
  expect(rows.some(r => r[2] === 'To try' && r[5] === exInfo(S.cfg, 'hack').n && r[9] === 'Yes')).toBe(true);
});

describe('exercise notes in the program export', () => {
  const cfg = () => ({ ...structuredClone(DEFAULT_CFG), ex: { hack: { note: 'Pause at the bottom' } } });
  const prog = { days: [{ slots: [{ id: 's', items: [{ ex: 'hack', ph: 'hyp', w: null, note: 'old card note' }, { ex: 'rdl', ph: 'hyp', w: null, note: 'only here' }, { ex: 'curl', ph: 'hyp', w: null }] }] }] };
  it('writes the note the card shows: the exercise note, else the old card note', () => {
    const notes = programRows(cfg(), 'A', prog).map(r => r[r.length - 1]);
    expect(notes).toEqual(['Pause at the bottom', 'only here', '']);
  });
  it('writes the note an Ideas card shows to the Experiments sheet', () => {
    const S = { ...snapshot(), cfg: cfg(), experiments: [{ id: 'E1', ex: 'hack', ph: null, note: '' }, { id: 'E2', ex: 'rdl', ph: null, note: 'try light' }] };
    const rows = X.utils.sheet_to_json(buildOverallWorkbook(X, S, {}).Sheets.Experiments, { header: 1 });
    expect(rows.slice(1).map(r => r[4])).toEqual(['Pause at the bottom', 'try light']);
  });
});

describe('import tab choices', () => {
  it('selects every tab unless one is switched off', async () => {
    const { importSel, cfgSection } = await import('./export.js');
    expect(importSel({})).toEqual({ board: true, progress: true, muscles: true, program: true, stretches: true, supplements: true, grocery: true, recipes: true, diet: true, settings: true });
    expect(importSel({ sel: { progress: false } })).toMatchObject({ progress: false, board: true });
    expect(['muscleMap', 'ex', 'progNames', 'rm', 'mode'].map(cfgSection)).toEqual(['muscles', 'program', 'program', 'settings', 'settings']);
  });
});

describe('old Day 5/6 subtitles', () => {
  it('are dropped from saved programs when they load', async () => {
    const { withAllDays } = await import('./data.js');
    const p = withAllDays({ days: [{ title: 'Day 5', sub: 'Upper body + rotational power', slots: [] }, { title: 'Day 6', sub: 'Lower body + reactive power', slots: [] }, { title: 'Day 1', sub: 'Mine', slots: [] }] });
    expect(p.days.slice(0, 3).map(d => d.sub)).toEqual([undefined, undefined, 'Mine']);
  });
});

describe('a data file with bad shapes', () => {
  const parse = over => parseDataFile(JSON.stringify({ ...buildDataFile(snapshot(), {}), ...over }));
  it('drops config values of the wrong type instead of passing them on', () => {
    const d = parse({ config: { pct: null, rm: 'x', mode: 9, rest: Infinity, keep: 1 } });
    expect(d.config).toEqual({ keep: 1 });
  });
  it('clears an unknown phase so exports do not throw', () => {
    const d = parse({ logs: { hack: [{ d: '2026-09-21', ph: 'bogus', w: 100, s: 3, r: 5 }] } });
    expect(d.logs.hack[0].ph).toBeNull();
    expect(() => buildCsv({ ...snapshot(), logs: d.logs })).not.toThrow();
  });
  it('csv export tolerates an unknown phase already in the logs', () => {
    expect(() => buildCsv({ ...snapshot(), logs: { hack: [{ d: '2026-09-21', ph: 'bogus', w: 1, s: 1, r: 1 }] } })).not.toThrow();
  });
  it('skips a log id of __proto__', () => {
    const text = JSON.stringify({ ...buildDataFile(snapshot(), {}) }).replace('"logs":{', '"logs":{"__proto__":[{"d":"2026-09-21"}],');
    expect(Object.getPrototypeOf(parseDataFile(text).logs)).toBe(Object.prototype);
  });
});

describe('stretch progression steps in a data file', () => {
  it('round-trip through export and import, and an old stretch stays as it was', () => {
    const steps = [{ n: 'One' }, { n: 'Two', url: 'https://youtu.be/two' }, { n: 'Three' }];
    const items = [{ id: 'pistol', n: 'Pistol', group: 'Squatting', tier: 'primary', steps, step: 2 }, { id: 'old', n: 'Old', group: 'Other', tier: 'primary' }];
    const d = parseDataFile(JSON.stringify(buildDataFile({ ...snapshot(), stretches: items, stretchExps: [], stretchWeeks: {} }, {})));
    expect(d.stretches.items).toEqual(items);
  });
  it('an old file with plain-string steps imports as steps with no link', () => {
    const old = [{ id: 'pistol', n: 'Pistol', group: 'Squatting', tier: 'primary', steps: ['One', 'Two'], step: 2 }];
    const d = parseDataFile(JSON.stringify(buildDataFile({ ...snapshot(), stretches: old, stretchExps: [], stretchWeeks: {} }, {})));
    expect(d.stretches.items[0]).toMatchObject({ steps: [{ n: 'One' }, { n: 'Two' }], step: 2 });
  });
});
