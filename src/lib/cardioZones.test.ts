import { describe, expect, it, vi } from 'vitest';
import type { Cfg, FlatSlot, LogEntry, Logs, Program } from '../types.ts';
import { DEFAULT_CFG, normWeek } from './logic.js';
import { cardioLine, highestLoggedHrMax, parseCardioRx } from './cardio.js';
import { cardioRowLine } from './cardioBoard.js';
import { cardioProgressOf, zoneView } from './cardioProgress.js';
import { cardioRxOf, maxHrOf, sessionVerdict, zoneHint, zoneOfRx, zoneTargetText } from './cardioZones.js';
import { maxHrFromText, maxHrNote, withMaxHr } from './maxHrEdit.js';

vi.mock('./cardio.js', async orig => { const m = await orig<typeof import('./cardio.js')>(); return { ...m, highestLoggedHrMax: vi.fn(m.highestLoggedHrMax) }; });

const cfg = (over: Partial<Cfg> = {}): Cfg => ({ ...structuredClone(DEFAULT_CFG), ...over, ex: { ...structuredClone(DEFAULT_CFG).ex, bike: { n: 'Bike' } } });
const card = (id: string, rx: string, ex = 'bike'): FlatSlot => ({ id, day: 1, type: 'single', items: [{ ex, ph: 'cardio', w: null, rx }] } as unknown as FlatSlot);
const entry = (d: string, hr?: number, over: Partial<LogEntry> = {}): LogEntry => ({ d, ph: 'cardio', s: 1, sec: 1800, sets: [{ sec: 1800, ...(hr ? { hr } : {}) }], slot: 'C1', wk: '2026-12-20', ...over });
const prog = (...slots: FlatSlot[]): Record<string, Program> => ({ A: { key: 'A', days: [{ slots: slots.map(({ day: _d, ...s }) => s) }] } as unknown as Program });

describe('parseCardioRx reads a zone', () => {
  it('Zone 2 and 30 min, Zone 2; a range, a bad zone or none names none', () => {
    expect(parseCardioRx('Zone 2').zone).toBe(2);
    expect(parseCardioRx('30 min, Zone 2')).toEqual({ minutes: 30, effort: null, zone: 2 });
    expect(parseCardioRx('zone2 for 40 min').zone).toBe(2);
    for (const t of ['Zone 2 to 3', 'Zone 2 and 3', 'zone 2-3', 'Zone 6', 'Zone 12', 'Zone 0', '30 min', '', null]) expect(parseCardioRx(t as string).zone).toBeUndefined();
  });
});

describe('cardioLine with a verdict', () => {
  it('adds the chip only with an average heart rate', () => {
    expect(cardioLine(entry('2026-12-21', 125), 'in')).toBe('30 min · 125 bpm · In zone');
    expect(cardioLine(entry('2026-12-21', 145), 'above')).toBe('30 min · 145 bpm · Above');
    expect(cardioLine(entry('2026-12-21'), 'in')).toBe('30 min');
    expect(cardioLine(entry('2026-12-21', 125))).toBe('30 min · 125 bpm');
  });
});

describe('the max in use', () => {
  const logs: Logs = { bike: [entry('2026-12-21', 120, { sets: [{ sec: 1800, hr: 120, hrMax: 188 }] }), entry('2026-12-22', 120, { sets: [{ sec: 1800, hr: 120, hrMax: 170 }] })] };
  it('is typed, else the highest logged hrMax, else none', () => {
    expect(highestLoggedHrMax(logs)).toBe(188);
    expect(maxHrOf(cfg({ hrZones: { maxHr: 190 } }), logs)).toEqual({ max: 190, source: 'typed' });
    expect(maxHrOf(cfg(), logs)).toEqual({ max: 188, source: 'logged' });
    expect(maxHrOf(cfg(), { bike: [entry('2026-12-21', 100, { sets: [{ sec: 1800, hr: 100, hrMax: 110 }] })] })).toEqual({ max: null, source: null });
    expect(maxHrOf(cfg(), {})).toEqual({ max: null, source: null });
  });
});

describe('the Board row line', () => {
  const week = normWeek({}); const s = card('C1', '30 min, Zone 2');
  it('shows the band with a max and just the zone without, and ticking still plans only the minutes', () => {
    expect(cardioRowLine(cfg({ hrZones: { maxHr: 190 } }), week, {}, '2026-12-20', s, 0)).toEqual({ line: '30 min · Zone 2 · 114 to 132 bpm', planned: true });
    expect(cardioRowLine(cfg(), week, {}, '2026-12-20', s, 0)).toEqual({ line: '30 min · Zone 2', planned: true });
  });
  it('shows the chip on a done row with a heart rate, and nothing new without a zone target', () => {
    const done = normWeek({ done: { C1: true } });
    const logs: Logs = { bike: [entry('2026-12-21', 125)] };
    expect(cardioRowLine(cfg({ hrZones: { maxHr: 190 } }), done, logs, '2026-12-20', s, 0).line).toBe('30 min · 125 bpm · In zone');
    expect(cardioRowLine(cfg(), done, logs, '2026-12-20', s, 0).line).toBe('30 min · 125 bpm'); // no max known
    expect(cardioRowLine(cfg({ hrZones: { maxHr: 190 } }), done, logs, '2026-12-20', card('C1', '30 min'), 0).line).toBe('30 min · 125 bpm');
  });
  it('shows the target text as written when it names a zone but no minutes', () => {
    expect(cardioRowLine(cfg(), week, {}, '2026-12-20', card('C1', 'Zone 2'), 0).line).toBe('Zone 2');
  });
});

describe('the logged max is read once per logs object', () => {
  it('scans the logs once for repeated reads of the same logs object, and again for a new one (the store replaces logs on every change)', () => {
    const logs: Logs = { bike: [entry('2026-12-20', 150, { sets: [{ sec: 1800, hr: 150, hrMax: 180 }] })] };
    const scan = vi.mocked(highestLoggedHrMax); scan.mockClear();
    for (let i = 0; i < 5; i++) expect(maxHrOf(cfg(), logs).max).toBe(180);
    expect(scan).toHaveBeenCalledTimes(1);
    maxHrOf(cfg(), { ...logs });
    expect(scan).toHaveBeenCalledTimes(2);
  });
});

describe('texts and the target lookup', () => {
  it('zoneTargetText, zoneHint and sessionVerdict', () => {
    expect(zoneTargetText(2, 190)).toBe('Zone 2 · 114 to 132 bpm');
    expect(zoneTargetText(2, null)).toBe('Zone 2');
    expect(zoneHint(2, 190, '125')).toEqual({ line: 'Zone 2: 114 to 132 bpm', verdict: 'in' });
    expect(zoneHint(2, 190, '')).toEqual({ line: 'Zone 2: 114 to 132 bpm', verdict: null });
    expect(zoneHint(2, null, '125').line).toMatch(/Set your max heart rate/);
    expect(zoneHint(2, null, '125').verdict).toBeNull();
    expect(sessionVerdict(entry('2026-12-21', 100), 2, 190)).toBe('below');
    expect(sessionVerdict(entry('2026-12-21'), 2, 190)).toBeNull();
    expect(sessionVerdict(entry('2026-12-21', 125), null, 190)).toBeNull();
  });
  it('finds the target of the most recently logged card when two cards differ', () => {
    const programs = prog(card('C1', '30 min, Zone 2'), card('C2', '30 min, Zone 3'));
    const logs: Logs = { bike: [entry('2026-12-10', 120, { slot: 'C1' }), entry('2026-12-20', 120, { slot: 'C2' })] };
    expect(zoneOfRx(cardioRxOf(cfg(), programs, logs, 'bike'))).toBe(3);
    expect(zoneOfRx(cardioRxOf(cfg(), programs, { bike: [entry('2026-12-10', 120, { slot: 'C1' })] }, 'bike'))).toBe(2);
    expect(zoneOfRx(cardioRxOf(cfg(), programs, { bike: [entry('2026-12-10', 120, { slot: 'GONE' })] }, 'bike'))).toBe(2); // card no longer there: the first card holding it
    expect(cardioRxOf(cfg(), programs, {}, 'nope')).toBe('');
    // the week's phase pick counts when a week is given (as on the Board row): picking Strength for C1 drops the cardio target
    expect(cardioRxOf(cfg(), programs, { bike: [entry('2026-12-10', 120, { slot: 'C1' })] }, 'bike', normWeek({ ph: { 'C1:0': 'strength' } }))).not.toMatch(/Zone/);
    expect(zoneOfRx(cardioRxOf(cfg(), programs, { bike: [entry('2026-12-10', 120, { slot: 'C1' })] }, 'bike', normWeek({})))).toBe(2);
  });
});

describe('Progress zone line', () => {
  it('counts sessions with a heart rate in the zone, with a running share', () => {
    const v = zoneView([{ d: '2026-12-01', hr: 125 }, { d: '2026-12-03', hr: 150 }, { d: '2026-12-05', hr: null }, { d: '2026-12-07', hr: 120 }], 2, 190)!;
    expect(v.inZone).toBe(2); expect(v.judged).toBe(3);
    expect(v.share).toEqual([{ d: '2026-12-01', v: 100 }, { d: '2026-12-03', v: 50 }, { d: '2026-12-07', v: 67 }]);
  });
  it('is null without a max or any heart rate', () => {
    expect(zoneView([{ d: '2026-12-01', hr: 125 }], 2, null)).toBeNull();
    expect(zoneView([{ d: '2026-12-01', hr: null }], 2, 190)).toBeNull();
  });
  it('is on an exercise only when its target names a zone; the existing fields are unchanged', () => {
    const logs: Logs = { bike: [entry('2026-12-21', 125), entry('2026-12-22', 150)], row: [entry('2026-12-21', 125)] };
    const today = new Date(2026, 11, 30);
    const v = cardioProgressOf(logs, today, ex => ex, { max: 190, zoneOf: ex => (ex === 'bike' ? 2 : null) })!;
    expect(v.exercises.find(e => e.ex === 'bike')!.zone).toMatchObject({ zone: 2, inZone: 1, judged: 2 });
    expect(v.exercises.find(e => e.ex === 'row')!.zone).toBeNull();
    expect(cardioProgressOf(logs, today, ex => ex)!.exercises.every(e => e.zone === null)).toBe(true);
  });
});

describe('the Max heart rate field', () => {
  it('saves a whole number 100 to 230, clears when blank, and says what is wrong otherwise', () => {
    expect(maxHrFromText('190')).toEqual({ kind: 'save', value: 190 });
    expect(maxHrFromText(' ')).toEqual({ kind: 'clear' });
    for (const t of ['99', '231', '190.5', '19 0', 'abc', '-1']) expect(maxHrFromText(t).kind).toBe('error');
  });
  it('keeps unknown keys on a save and on Clear, and drops the object when nothing is left', () => {
    expect(withMaxHr({ maxHr: 180, method: 'reserve' } as never, 190)).toEqual({ maxHr: 190, method: 'reserve' });
    expect(withMaxHr({ maxHr: 180, method: 'reserve' } as never, null)).toEqual({ method: 'reserve' });
    expect(withMaxHr({ maxHr: 180 }, null)).toBeUndefined();
    expect(withMaxHr(undefined, 190)).toEqual({ maxHr: 190 });
  });
  it('names the number in use and notes a higher logged max', () => {
    expect(maxHrNote(190, 188)).toBe('Using 190.');
    expect(maxHrNote(190, 205)).toBe('Using 190. You logged 205, above this.');
    expect(maxHrNote(undefined, 188)).toMatch(/Using 188, the highest/);
    expect(maxHrNote(undefined, null)).toMatch(/Not set/);
    expect(maxHrNote(undefined, 110)).toMatch(/Not set/);
  });
});
