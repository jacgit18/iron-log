import { describe, expect, it } from 'vitest';
import type { Cfg, LogEntry, Logs, PhaseKey, Program } from '../types.ts';
import { DEFAULT_CFG, backoffOf, baseTargetOf, lastLog, lastSession, progressionOf, stallOf, targetOf } from './logic.js';
import { GOAL_KEYS, bestLift, liftGoalsOf } from './liftGoal.js';
import { goalExercises } from './goalRows.js';
import { estimateMax, liftsOf, phaseRows, weightedExIds } from './oneRepMax.js';
import { entryVolume, muscleWeeks, personalBests, setsByWeek, volumeByWeek, weightChanges } from './trends.js';
import { muscleVolume, muscleVolumeAll } from './muscles.js';
import { daySummary } from './daySummary.js';
import { buildCsv, buildOverallWorkbook, cardioRows } from './export.js';
import { normEntries } from '../shared/validate.js';
import { normWeek } from './logic.js';
import { BUILTIN } from './data.js';

// Each test below feeds lift maths the SAME entries twice: tagged `strength` (the control, which must produce a result) and tagged `cardio`
// (which must produce none). The cardio entries carry a weight and reps on purpose, so only the skip, not missing numbers, keeps them out.
const cfg = (over: Partial<Cfg> = {}): Cfg => ({ ...structuredClone(DEFAULT_CFG), ...over });
const entry = (ph: PhaseKey, d: string, w: number, r = 6, extra: Partial<LogEntry> = {}): LogEntry => ({ d, ph, w, s: 4, r, sets: Array.from({ length: 4 }, () => ({ w, r })), ...extra });
const as = (ph: PhaseKey, dates: string[], w = 100, r = 6) => ({ bike: dates.map(d => entry(ph, d, w, r)) }) as Logs;
const THREE_WEEKS = ['2026-11-30', '2026-12-07', '2026-12-14'];
const item = { ex: 'bike', ph: 'cardio' as PhaseKey, w: 100, rx: '4 × 6' };

describe('lift maths skips cardio', () => {
  it('stallOf: three flat weeks stall as strength, never as cardio', () => {
    expect(stallOf(cfg(), as('strength', THREE_WEEKS, 100, 3), 'bike', 'strength')).not.toBeNull();
    expect(stallOf(cfg(), as('cardio', THREE_WEEKS, 100, 3), 'bike', 'cardio')).toBeNull();
    expect(stallOf(cfg(), as('cardio', THREE_WEEKS, 100, 3), 'bike', null)).toBeNull(); // a no-phase lookup does not pick cardio entries up either
  });
  it('backoffOf: two short sessions back off as strength, never as cardio', () => {
    const short = (ph: PhaseKey) => as(ph, ['2026-12-07', '2026-12-14'], 100, 3);
    expect(backoffOf(cfg(), short('strength'), { ...item, ph: 'strength' }, 'strength')).not.toBeNull();
    expect(backoffOf(cfg(), short('cardio'), item, 'cardio')).toBeNull();
  });
  it('progressionOf: two full sessions raise the weight as strength, never as cardio', () => {
    const full = (ph: PhaseKey) => as(ph, ['2026-12-07', '2026-12-14'], 100, 6);
    expect(progressionOf(cfg(), full('strength'), { ...item, ph: 'strength' }, 'strength')).toMatchObject({ w: 105 });
    expect(progressionOf(cfg(), full('cardio'), item, 'cardio')).toBeNull();
  });
  it('targetOf and baseTargetOf: a cardio card has no weight target, not even the program weight or the last logged one', () => {
    const logs = as('cardio', ['2026-12-14']);
    expect(baseTargetOf(cfg(), as('strength', ['2026-12-14']), { ...item, ph: 'strength' }, 'strength')).toEqual({ w: 100, src: 'last session' });
    expect(baseTargetOf(cfg(), logs, item, 'cardio')).toEqual({ w: null, src: '' });
    expect(targetOf(cfg(), logs, item, 'cardio')).toEqual({ w: null, src: '' });
  });
  it('lastSession skips cardio entries (lastLog, which any entry will do for, still sees them)', () => {
    const logs: Logs = { bike: [entry('strength', '2026-12-07', 90), entry('cardio', '2026-12-14', 100)] };
    expect(lastSession(logs, 'bike')!.ph).toBe('strength');
    expect(lastSession(logs, 'bike', 'cardio')).toBeNull();
    expect(lastLog(logs, 'bike')!.ph).toBe('cardio');
  });
  it('liftsOf, estimateMax and phaseRows (oneRepMax): a cardio entry is not a lift', () => {
    const e = [entry('strength', '2026-12-07', 200, 5), entry('cardio', '2026-12-08', 300, 5)];
    expect(new Set(liftsOf(e).map(l => `${l.ph}:${l.w}`))).toEqual(new Set(['strength:200'])); // four strength sets, none of the cardio entry's
    expect(estimateMax(e)!.from).toMatchObject({ w: 200 });
    expect(phaseRows(e, 300, cfg()).map(r => r.ph)).toEqual(['strength']);
    expect(liftsOf([entry('cardio', '2026-12-08', 300, 5)])).toEqual([]);
  });
  it('weightedExIds: an exercise whose only weighted card is cardio is not listed for a 1RM', () => {
    const prog = (ph: PhaseKey): Program => ({ key: 'A', days: [{ title: 'Day 1', slots: [{ id: 'a', type: 'single', items: [{ ex: 'bike', ph, w: 100 }] }] }] } as unknown as Program);
    const none: Program = { key: 'B', days: [] } as unknown as Program;
    expect(weightedExIds(cfg(), { A: prog('strength'), B: none })).toContain('bike');
    expect(weightedExIds(cfg(), { A: prog('cardio'), B: none })).not.toContain('bike');
  });
  it('bestLift skips cardio entries', () => {
    const e = [entry('strength', '2026-12-07', 150), entry('cardio', '2026-12-08', 300)];
    expect(bestLift(e)).toEqual({ w: 150, d: '2026-12-07' });
    expect(bestLift([entry('cardio', '2026-12-08', 300)])).toBeNull();
  });
  it('liftGoalsOf and goalExercises: there is no cardio weight goal, so a stray one is never listed', () => {
    expect(GOAL_KEYS).not.toContain('cardio');
    const c = cfg({ liftGoals: { bike: { cardio: { w: 100, start: 0 } } } });
    expect(liftGoalsOf(c, 'bike')).toEqual([]);
    expect(goalExercises(c)).toEqual([]);
    expect(liftGoalsOf(cfg({ liftGoals: { bike: { strength: { w: 100, start: 0 } } } }), 'bike')).toHaveLength(1);
  });
});

describe('trends and volume skip cardio', () => {
  const keys = ['2026-12-06', '2026-12-13'];
  const logs = (ph: PhaseKey): Logs => ({ legext: [entry(ph, '2026-12-08', 100), entry(ph, '2026-12-15', 120)] });
  const c = cfg({ muscleMap: { legext: { p: ['quads'] } } });
  it('setsByWeek counts the sets and sessions of lifts, none for cardio', () => {
    expect(setsByWeek(logs('strength'), keys)['2026-12-06']).toEqual({ sets: 4, sessions: 1 });
    expect(setsByWeek(logs('cardio'), keys)['2026-12-06']).toEqual({ sets: 0, sessions: 0 });
  });
  it('muscleWeeks gives cardio no muscle sets', () => {
    expect(muscleWeeks(c, logs('strength'), keys).quads['2026-12-06']).toBe(4);
    expect(muscleWeeks(c, logs('cardio'), keys).quads['2026-12-06']).toBe(0);
  });
  it('entryVolume and volumeByWeek: cardio moves no pounds', () => {
    expect(entryVolume(entry('strength', '2026-12-08', 100))).toBe(2400);
    expect(entryVolume(entry('cardio', '2026-12-08', 100))).toBe(0);
    expect(volumeByWeek(c, logs('strength'), keys).total['2026-12-06']).toBe(2400);
    const v = volumeByWeek(c, logs('cardio'), keys); expect(v.total['2026-12-06']).toBe(0); expect(v.muscle.quads['2026-12-06']).toBe(0);
  });
  it('personalBests never lists a cardio session', () => {
    expect(personalBests(logs('strength'), '2026-12-01')).toHaveLength(1);
    expect(personalBests(logs('cardio'), '2026-12-01')).toEqual([]);
  });
  it('weightChanges never lists a cardio exercise', () => {
    expect(weightChanges(c, logs('strength'), '2026-12-01')).toHaveLength(1);
    expect(weightChanges(c, logs('cardio'), '2026-12-01')).toEqual([]);
  });
});

describe('planned volume skips cardio (muscles.ts, daySummary.ts)', () => {
  const prog = (ph: PhaseKey): Program => ({ key: 'A', days: [{ title: 'Day 1', slots: [{ id: 'a', type: 'single', items: [{ ex: 'legext', ph, w: null, rx: '4 × 6' }] }] }] } as unknown as Program);
  const c = cfg({ muscleMap: { legext: { p: ['quads'] } } });
  it('muscleVolume and muscleVolumeAll give a cardio card no sets and do not call it untagged', () => {
    expect(muscleVolume(c, normWeek(null), prog('strength'), false).vol.quads.sets).toBe(4);
    const r = muscleVolume(cfg(), normWeek(null), prog('cardio'), false); // no tags at all: a lift would be listed as untagged
    expect(r.vol.quads.sets).toBe(0); expect(r.untagged).toEqual([]);
    expect(muscleVolume(c, normWeek(null), prog('cardio'), true).vol.quads.sets).toBe(0);
    expect(muscleVolumeAll(c, { A: prog('cardio') }).vol.quads.sets).toBe(0);
  });
  it('daySummary counts no sets, phase or muscle for cardio, but still counts it as an exercise', () => {
    const day = (ph: PhaseKey) => ({ title: 'Day 1', slots: prog(ph).days[0]!.slots });
    expect(daySummary(c, day('strength'))).toMatchObject({ sets: 4, exercises: 1 });
    const s = daySummary(c, day('cardio'));
    expect(s).toMatchObject({ exercises: 1, sets: 0, phases: [], muscles: [] });
  });
});

describe('export keeps cardio in its own block', () => {
  const S = { cfg: cfg(), logs: { bike: [entry('strength', '2026-12-08', 100), { d: '2026-12-09', ph: 'cardio', s: 1, sec: 1800, sets: [{ sec: 1800, eff: 6, dist: 8.2, hr: 142, hrMax: 170 }], id: 'c1' }] }, programs: { A: BUILTIN.A, B: BUILTIN.B }, library: [], body: [] } as never;
  it('the lift CSV has no cardio row, and a separate block with its own header follows it', () => {
    const [lifts, cardio] = buildCsv(S).split('\r\n\r\n');
    expect(lifts!.split('\r\n')).toHaveLength(2); // header and the one lift
    expect(lifts).not.toContain('Cardio');
    expect(cardio!.split('\r\n')[0]).toBe('Date,Week of,Exercise,Minutes,Effort,Distance (km),Avg heart rate,Max heart rate,Note,Program slot,Exercise id');
    expect(cardio!.split('\r\n')[1]).toContain(',30,6,8.2,142,170,');
  });
  it('a CSV with no cardio is unchanged', () => {
    expect(buildCsv({ ...(S as object), logs: { bike: [entry('strength', '2026-12-08', 100)] } } as never)).not.toContain('\r\n\r\n');
  });
  it('the workbook: Sessions and Summary hold the lift only, a Cardio sheet holds the session', async () => {
    const X = await import('xlsx');
    const wb = buildOverallWorkbook(X, S, {});
    const rows = (n: string) => X.utils.sheet_to_json(wb.Sheets[n]!, { header: 1, defval: '' }) as unknown[][];
    expect(rows('Sessions')).toHaveLength(2);
    expect(rows('Summary')[1]![2]).toBe(1); // sessions column: the lift only
    expect(rows('Cardio')[1]).toEqual(['2026-12-09', '2026-12-06', expect.any(String), 30, 6, 8.2, 142, 170, '', '', 'bike']);
    expect(buildOverallWorkbook(X, { ...(S as object), logs: { bike: [entry('strength', '2026-12-08', 100)] } } as never, {}).SheetNames).not.toContain('Cardio');
  });
  it('cardioRows alone', () => {
    expect(cardioRows(S)).toHaveLength(2);
  });
});

describe('a cardio entry survives the cleaning every path uses', () => {
  it('normEntries keeps the phase and all five set fields, and drops an out-of-range one', () => {
    const [e] = normEntries([{ d: '2026-12-09', ph: 'cardio', s: 1, sec: 1800, sets: [{ sec: 1800, eff: 6, dist: 8.2, hr: 142, hrMax: 171 }], id: 'c1' }]);
    expect(e).toMatchObject({ ph: 'cardio', sec: 1800, sets: [{ sec: 1800, eff: 6, dist: 8.2, hr: 142, hrMax: 171 }] });
    const [bad] = normEntries([{ d: '2026-12-09', ph: 'cardio', sec: 60, sets: [{ sec: 60, eff: 11, dist: 1001, hr: 20, hrMax: 251 }] }]);
    expect(bad!.sets![0]).toEqual({ sec: 60, eff: null, dist: null, hr: null, hrMax: null });
    const [frac] = normEntries([{ d: '2026-12-09', ph: 'cardio', sec: 60, sets: [{ sec: 60, eff: 6.5, hr: '142' }] }]);
    expect(frac!.sets![0]).toMatchObject({ eff: null, hr: 142 });
  });
});
