import { describe, expect, it } from 'vitest';
import type { LogEntry, Logs } from '../types.ts';
import { CARDIO_RECENT, cardioProgressOf, recentWeekKeys } from './cardioProgress.js';

const today = new Date(2026, 11, 27); // Sunday 2026-12-27
const run = (d: string, sec: number, extra: Record<string, number> = {}, over: Partial<LogEntry> = {}): LogEntry => ({ d, ph: 'cardio', s: 1, sec, sets: [{ sec, ...extra }], ...over });
const name = (ex: string) => ({ bike: 'Zone 2 bike', run: 'Run' }[ex] ?? ex);

describe('recentWeekKeys', () => {
  it('is twelve Sundays ending with this week, oldest first', () => {
    const k = recentWeekKeys(today);
    expect(k).toHaveLength(12); expect(k[11]).toBe('2026-12-27'); expect(k[0]).toBe('2026-10-11'); expect(k[10]).toBe('2026-12-20');
    expect(recentWeekKeys(new Date(2026, 11, 30))[11]).toBe('2026-12-27'); // mid-week reads the week's Sunday
  });
});

describe('cardioProgressOf', () => {
  it('is null with no cardio, and ignores lifts and skip marks', () => {
    expect(cardioProgressOf({}, today, name)).toBeNull();
    const lifts: Logs = { squat: [{ d: '2026-12-21', ph: 'strength', w: 100, s: 1, r: 5 }] };
    expect(cardioProgressOf(lifts, today, name)).toBeNull();
  });
  it('weekly minutes sum the sessions of a week across exercises and leave an empty week out', () => {
    const logs: Logs = { bike: [run('2026-12-22', 1800, {}, { wk: '2026-12-20' }), run('2026-12-24', 1200, {}, { wk: '2026-12-20' })], run: [run('2026-12-13', 600)] };
    const v = cardioProgressOf(logs, today, name)!;
    expect(v.weeks).toEqual([{ d: '2026-12-13', v: 10 }, { d: '2026-12-20', v: 50 }]);
  });
  it('pace needs a distance and heart rate needs one, at the effort logged most', () => {
    const logs: Logs = { bike: [
      run('2026-12-01', 1800, { eff: 6, dist: 9, hr: 150 }), run('2026-12-08', 1800, { eff: 6, dist: 10, hr: 146 }), run('2026-12-15', 1800, { eff: 5, hr: 130 }), run('2026-12-22', 900),
    ] };
    const ex = cardioProgressOf(logs, today, name)!.exercises[0]!;
    expect(ex.pace.map(p => p.d)).toEqual(['2026-12-01', '2026-12-08']);
    expect(ex.pace[0]!.v).toBeCloseTo(30 / 9, 5);
    expect(ex.heartRateEffort).toBe(6);
    expect(ex.heartRate).toEqual([{ d: '2026-12-01', v: 150 }, { d: '2026-12-08', v: 146 }]);
    expect(ex.sessions).toBe(4);
  });
  it('a series with no points is empty so the chart is hidden', () => {
    const ex = cardioProgressOf({ bike: [run('2026-12-22', 1800)] }, today, name)!.exercises[0]!;
    expect(ex.pace).toEqual([]); expect(ex.heartRate).toEqual([]); expect(ex.heartRateEffort).toBeNull();
  });
  it('lists the newest sessions first with their lines, capped, and orders exercises by latest session', () => {
    const many = Array.from({ length: 8 }, (_, i) => run(`2026-12-0${i + 1}`, 1800, { eff: 6 }));
    const v = cardioProgressOf({ bike: many, run: [run('2026-12-26', 600)] }, today, name)!;
    expect(v.exercises.map(e => e.name)).toEqual(['Run', 'Zone 2 bike']);
    const bike = v.exercises[1]!;
    expect(bike.recent).toHaveLength(CARDIO_RECENT); expect(bike.recent[0]).toEqual({ d: '2026-12-08', line: '30 min · effort 6' });
  });
});
