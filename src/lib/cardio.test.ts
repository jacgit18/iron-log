import { describe, expect, it } from 'vitest';
import type { Cfg, LogEntry, Logs, PhaseKey } from '../types.ts';
import { cardioEfforts, cardioEntries, cardioHeartRateAt, cardioLine, cardioMinutesByWeek, cardioPace, cardioPlanEntry, cardioSet, isCardio, isCardioEntry, parseCardioRx, withoutCardio } from './cardio.js';
import { DEFAULT_CFG, autoEntry, autoLogs, normWeek } from './logic.js';
import type { FlatSlot } from '../types.ts';

const cfg = (over: Partial<Cfg> = {}): Cfg => ({ ...structuredClone(DEFAULT_CFG), ...over });
const run = (d: string, sec: number, extra: Partial<LogEntry['sets'] extends (infer S)[] | undefined ? S : never> = {}, over: Partial<LogEntry> = {}): LogEntry => ({ d, ph: 'cardio', s: 1, sec, sets: [{ sec, ...extra }], ...over });

describe('isCardio', () => {
  it('is true for the cardio phase only', () => {
    expect(isCardio('cardio')).toBe(true);
    expect((['strength', 'iso', 'hyp', 'exp', 'mob', null, undefined] as (PhaseKey | null | undefined)[]).some(p => isCardio(p))).toBe(false);
    expect(isCardioEntry(run('2026-12-01', 60))).toBe(true);
    const hyp: LogEntry = { d: '2026-12-01', ph: 'hyp' }; expect(isCardioEntry(hyp)).toBe(false);
    expect(isCardioEntry(null)).toBe(false);
  });
  it('withoutCardio drops cardio entries and an exercise left with none', () => {
    const logs: Logs = { bike: [run('2026-12-01', 60)], squat: [{ d: '2026-12-01', ph: 'strength', w: 100, s: 1, r: 5 }, run('2026-12-02', 60)] };
    expect(Object.keys(withoutCardio(logs))).toEqual(['squat']);
    expect(withoutCardio(logs).squat).toHaveLength(1);
  });
});

describe('parseCardioRx', () => {
  it('reads minutes, and a single effort', () => {
    expect(parseCardioRx('30 min')).toEqual({ minutes: 30, effort: null });
    expect(parseCardioRx('30 min, effort 5')).toEqual({ minutes: 30, effort: 5 });
    expect(parseCardioRx('45 minutes, effort 10')).toEqual({ minutes: 45, effort: 10 });
    expect(parseCardioRx('1 h')).toEqual({ minutes: 60, effort: null });
    expect(parseCardioRx('12.5 min')).toEqual({ minutes: 12.5, effort: null });
  });
  it('an effort range names no single effort', () => {
    expect(parseCardioRx('30 min, effort 5 to 6').effort).toBeNull();
    expect(parseCardioRx('30 min effort 5-6').effort).toBeNull();
    expect(parseCardioRx('30 min effort 11').effort).toBeNull();
  });
  it('no minutes, an empty or an out-of-range text gives null minutes', () => {
    expect(parseCardioRx('effort 5')).toEqual({ minutes: null, effort: 5 });
    expect(parseCardioRx('')).toEqual({ minutes: null, effort: null });
    expect(parseCardioRx(undefined)).toEqual({ minutes: null, effort: null });
    expect(parseCardioRx('4 × 6').minutes).toBeNull();
    expect(parseCardioRx('0 min').minutes).toBeNull();
    expect(parseCardioRx('2000 min').minutes).toBeNull();
  });
});

describe('the cardio auto entry', () => {
  it('is one set, sec = minutes x 60, with the effort only when rx names one', () => {
    expect(cardioPlanEntry('30 min', 'cardio', '2026-12-27')).toEqual({ d: '2026-12-27', ph: 'cardio', w: null, s: 1, sec: 1800, sets: [{ sec: 1800 }] });
    expect(cardioPlanEntry('30 min, effort 6', 'cardio', '2026-12-27')!.sets).toEqual([{ sec: 1800, eff: 6 }]);
    expect(cardioPlanEntry('30 min, effort 5 to 6', 'cardio', '2026-12-27')!.sets).toEqual([{ sec: 1800 }]);
  });
  it('returns null with no minutes in rx, so the Log sheet opens instead of a guess being logged', () => {
    expect(cardioPlanEntry('effort 5', 'cardio', '2026-12-27')).toBeNull();
    expect(cardioPlanEntry('', 'cardio', '2026-12-27')).toBeNull();
  });
  it('cardioSet leaves out a field that was not given', () => {
    expect(cardioSet({ sec: 60, eff: null, dist: 1.5, hr: undefined })).toEqual({ sec: 60, dist: 1.5 });
  });
});

// A card with one cardio exercise, as the Board holds it.
const slot = (rx?: string): FlatSlot => ({ id: 'A-d1s1', day: 1, type: 'single', items: [{ ex: 'bike', ph: 'cardio', w: null, ...(rx !== undefined ? { rx } : {}) }] } as unknown as FlatSlot);
describe('a cardio tick through autoEntry and autoLogs', () => {
  const wk = '2026-12-20';
  const tick = (logs: Logs, before: object, after: object, s = slot('30 min, effort 6')) => autoLogs(cfg(), logs, [s], normWeek(before), normWeek(after), wk, '2026-12-27');
  it('autoEntry logs the planned minutes as an auto entry; with no minutes it is null', () => {
    expect(autoEntry(cfg(), {}, slot('30 min, effort 6'), 0, normWeek({}), wk, '2026-12-27')).toMatchObject({ ph: 'cardio', s: 1, sec: 1800, sets: [{ sec: 1800, eff: 6 }], slot: 'A-d1s1', wk, auto: true });
    expect(autoEntry(cfg(), {}, slot(), 0, normWeek({}), wk, '2026-12-27')).toBeNull(); // PHASES.cardio has no default target
    expect(autoEntry(cfg(), {}, slot('effort 5'), 0, normWeek({}), wk, '2026-12-27')).toBeNull();
  });
  it('a tick adds exactly one auto entry; an untick removes exactly it and loses nothing else', () => {
    const real: LogEntry = run('2026-12-13', 1500, { eff: 5 }, { slot: 'A-d1s1', wk: '2026-12-13' }); // a hand-logged session from another week
    const other: Logs = { bike: [real], squat: [{ d: '2026-12-22', ph: 'strength', w: 100, s: 1, r: 5 }] };
    const ticked = tick(other, {}, { done: { 'A-d1s1': true } });
    expect(Object.keys(ticked)).toEqual(['bike']); // only the cardio exercise's list changed
    const L = ticked.bike!;
    expect(L).toHaveLength(2); expect(L.filter(e => e.auto)).toHaveLength(1); expect(L).toContainEqual(real);
    const again = tick({ ...other, ...ticked }, { done: { 'A-d1s1': true } }, { done: { 'A-d1s1': true } }); // nothing changed: nothing written
    expect(again).toEqual({});
    const unticked = tick({ ...other, ...ticked }, { done: { 'A-d1s1': true } }, {});
    expect(unticked.bike).toEqual([real]);
    expect(other.squat).toHaveLength(1);
  });
  it('a second tick for the same card and week does not duplicate, and a cardio tick with no minutes adds nothing', () => {
    const once = tick({}, {}, { done: { 'A-d1s1': true } });
    expect(tick(once, {}, { done: { 'A-d1s1': true } })).toEqual({});
    expect(tick({}, {}, { done: { 'A-d1s1': true } }, slot())).toEqual({});
  });
});

describe('a cardio skip through autoLogs (brief cardio-skip)', () => {
  const wk = '2026-12-20';
  const skip = (logs: Logs, before: object, after: object) => autoLogs(cfg(), logs, [slot('30 min, effort 6')], normWeek(before), normWeek(after), wk, '2026-12-27');
  const isMark = (e: LogEntry) => e.auto && e.n === 'Skipped';
  it('a skipped, never-ticked cardio card writes one Skipped mark for the day; unskipping removes it', () => {
    const out = skip({}, {}, { skipped: { 'A-d1s1': true } });
    expect(out.bike).toHaveLength(1); expect(out.bike![0]).toMatchObject({ d: '2026-12-27', ph: 'cardio', slot: 'A-d1s1', wk, auto: true, n: 'Skipped' });
    expect(skip(out, { skipped: { 'A-d1s1': true } }, { skipped: { 'A-d1s1': true } })).toEqual({}); // nothing changed: nothing written
    expect(skip(out, { skipped: { 'A-d1s1': true } }, {}).bike).toEqual([]);
  });
  it('a session already logged that week gets no mark, and the logged session stays', () => {
    const real: LogEntry = run('2026-12-22', 1500, { eff: 5 }, { slot: 'A-d1s1', wk });
    const out = skip({ bike: [real] }, {}, { skipped: { 'A-d1s1': true } });
    expect(out.bike ?? [real]).toEqual([real]);
  });
  it('a ticked card that is skipped loses its check-off entry and gets the mark; Undo (tick back) is a store step', () => {
    const ticked = autoLogs(cfg(), {}, [slot('30 min')], normWeek({}), normWeek({ done: { 'A-d1s1': true } }), wk, '2026-12-27');
    const out = skip({ ...ticked }, { done: { 'A-d1s1': true } }, { skipped: { 'A-d1s1': true } });
    expect(out.bike!.filter(e => !isMark(e))).toEqual([]); expect(out.bike!.filter(isMark)).toHaveLength(1);
  });
  it('a skip mark in another week is never touched by this week\'s unskip', () => {
    const old: LogEntry = { d: '2026-12-13', ph: 'cardio', auto: true, n: 'Skipped', slot: 'A-d1s1', wk: '2026-12-13' };
    const out = skip({ bike: [old] }, { skipped: { 'A-d1s1': true } }, {});
    expect(out.bike ?? [old]).toContainEqual(old);
  });
  it('Progress cardio ignores the mark: minutes, sessions and series are identical with and without it', () => {
    const sess = run('2026-12-22', 1800, { eff: 5, dist: 10, hr: 140 }, { slot: 'A-d1s1', wk });
    const mark: LogEntry = { d: '2026-12-27', ph: 'cardio', auto: true, n: 'Skipped', slot: 'A-d1s1', wk: '2026-12-27' };
    const without: Logs = { bike: [sess] }, withMark: Logs = { bike: [sess, mark] };
    expect(cardioEntries(withMark)).toEqual(cardioEntries(without));
    const weeks = ['2026-12-20', '2026-12-27'];
    expect(cardioMinutesByWeek(withMark, weeks)).toEqual(cardioMinutesByWeek(without, weeks));
    expect(cardioPace(cardioEntries(withMark))).toEqual(cardioPace(cardioEntries(without)));
    expect(cardioEfforts(cardioEntries(withMark))).toEqual(cardioEfforts(cardioEntries(without)));
  });
});

describe('cardioLine', () => {
  it('reads minutes, effort, distance and heart rate, each only when logged', () => {
    expect(cardioLine(run('2026-12-01', 1800, { eff: 6, dist: 8.2, hr: 142 }))).toBe('30 min · effort 6 · 8.2 km · 142 bpm');
    expect(cardioLine(run('2026-12-01', 1800))).toBe('30 min');
    expect(cardioLine(run('2026-12-01', 1800, { dist: 8 }))).toBe('30 min · 8 km');
    expect(cardioLine(run('2026-12-01', 1800, { hr: 142, hrMax: 171 }))).toBe('30 min · 142 bpm · max 171 bpm');
    expect(cardioLine(run('2026-12-01', 2700 + 30))).toBe('45.5 min');
  });
  it('an entry with only the summary fields still reads, and one with nothing reads empty', () => {
    expect(cardioLine({ d: '2026-12-01', ph: 'cardio', sec: 600 })).toBe('10 min');
    expect(cardioLine({ d: '2026-12-01', ph: 'cardio' })).toBe('');
  });
});

describe('the Progress series', () => {
  const logs: Logs = {
    bike: [
      run('2026-12-01', 1800, { eff: 5, dist: 12, hr: 140 }), // Tue
      run('2026-12-03', 1800, { eff: 5, dist: 12.5, hr: 138 }),
      run('2026-12-10', 3600, { eff: 7, hr: 160 }),
      run('2026-12-11', 1200, {}, { auto: true, slot: 's', wk: '2026-12-06' }), // a check-off counts toward minutes
      { d: '2026-12-11', ph: 'cardio', auto: true, n: 'Skipped' }, // a skip mark is not a session
    ],
    squat: [{ d: '2026-12-02', ph: 'strength', w: 100, s: 1, r: 5 }],
  };
  it('cardioEntries are the cardio sessions only, oldest first, without skip marks', () => {
    expect(cardioEntries(logs).map(e => e.d)).toEqual(['2026-12-01', '2026-12-03', '2026-12-10', '2026-12-11']);
  });
  it('minutes per week sums sessions into their week, and a week with none reads 0', () => {
    const m = cardioMinutesByWeek(logs, ['2026-11-29', '2026-12-06', '2026-12-13']);
    expect(m).toEqual({ '2026-11-29': 60, '2026-12-06': 80, '2026-12-13': 0 }); // 30+30; 60 + 20 (the check-off carries wk 12-06); none
  });
  it('pace is minutes per km, only for a session with a distance', () => {
    expect(cardioPace(cardioEntries(logs))).toEqual([{ d: '2026-12-01', v: 2.5 }, { d: '2026-12-03', v: 30 / 12.5 }]);
  });
  it('heart rate at an effort lists only sessions with that effort and a heart rate; efforts rank by session count', () => {
    expect(cardioHeartRateAt(cardioEntries(logs), 5)).toEqual([{ d: '2026-12-01', v: 140 }, { d: '2026-12-03', v: 138 }]);
    expect(cardioHeartRateAt(cardioEntries(logs), 6)).toEqual([]);
    expect(cardioEfforts(cardioEntries(logs))).toEqual([{ effort: 5, n: 2 }, { effort: 7, n: 1 }]);
  });
  it('a lift entry never enters a cardio series', () => {
    const lifts = [{ d: '2026-12-02', ph: 'strength' as const, w: 100, s: 1, r: 5, sets: [{ w: 100, r: 5, hr: 150, eff: 5, dist: 3, sec: 60 }] }];
    expect(cardioPace(lifts)).toEqual([]); expect(cardioHeartRateAt(lifts, 5)).toEqual([]); expect(cardioEfforts(lifts)).toEqual([]);
  });
});

describe('parseCardioRx hours and minutes together', () => {
  it('adds them', () => {
    expect(parseCardioRx('1 h 30 min').minutes).toBe(90);
    expect(parseCardioRx('1 hr 15 minutes, effort 4')).toEqual({ minutes: 75, effort: 4 });
    expect(parseCardioRx('2 hours').minutes).toBe(120);
    expect(parseCardioRx('45 min').minutes).toBe(45);
  });
});
