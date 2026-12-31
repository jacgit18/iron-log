import { describe, expect, it } from 'vitest';
import { skipSummary, skipSummaryLine } from './skipSummary.js';
import type { LogEntry } from '../types.ts';

const W = ['2026-11-08', '2026-11-15', '2026-11-22', '2026-11-29', '2026-12-06', '2026-12-13', '2026-12-20', '2026-12-27']; // eight weeks, oldest first
const NOW = W[7];
const skip = (wk: string, id = wk) => ({ id: `S${id}`, d: wk, wk, auto: true, n: 'Skipped' }) as LogEntry;
const real = (wk: string) => ({ id: `R${wk}`, d: wk, wk, w: 100, s: 3, r: 8 }) as LogEntry;

describe('skipSummary', () => {
  it('is null with no marks, or under two skipped weeks', () => {
    expect(skipSummary([real(W[0]), real(W[7])], NOW)).toBeNull();
    expect(skipSummary([real(W[0]), skip(W[3])], NOW)).toBeNull();
    expect(skipSummary([], NOW)).toBeNull();
  });
  it('shows at two skipped weeks', () => expect(skipSummary([real(W[0]), skip(W[3]), skip(W[5])], NOW)).toEqual({ skipped: 2, of: 8 }));
  it('counts the current week', () => expect(skipSummary([real(W[0]), skip(W[6]), skip(W[7])], NOW)).toEqual({ skipped: 2, of: 8 }));
  it('counts several marks in one week once', () => {
    expect(skipSummary([real(W[0]), skip(W[3], 'a'), skip(W[3], 'b'), skip(W[3], 'c')], NOW)).toBeNull();
    expect(skipSummary([real(W[0]), skip(W[3], 'a'), skip(W[3], 'b'), skip(W[4])], NOW)).toEqual({ skipped: 2, of: 8 });
  });
  it('ignores a skip older than the window (edge: the eighth week back is in, the ninth is out)', () => {
    expect(skipSummary([real('2026-10-01'), skip('2026-11-01'), skip(W[0])], NOW)).toBeNull(); // 2026-11-01 is nine weeks back
    expect(skipSummary([real('2026-10-01'), skip('2026-11-01'), skip(W[0]), skip(W[1])], NOW)).toEqual({ skipped: 2, of: 8 });
  });
  it('clamps the window to the first entry for a new exercise', () => expect(skipSummary([real(W[5]), skip(W[6]), skip(W[7])], NOW)).toEqual({ skipped: 2, of: 3 }));
  it('takes the week from the date when an entry has no week key', () => {
    const a = { id: 'a', d: '2026-12-23', auto: true, n: 'Skipped' } as LogEntry; // a Wednesday, week of 12-20
    expect(skipSummary([real(W[0]), a, skip(W[7])], NOW)).toEqual({ skipped: 2, of: 8 });
  });
  it('does not count a week that also has a real session (or a check-off) of the exercise', () => {
    expect(skipSummary([real(W[0]), skip(W[3]), real(W[3]), skip(W[5])], NOW)).toBeNull(); // one skipped week left
    expect(skipSummary([real(W[0]), skip(W[3]), { ...real(W[3]), auto: true }, skip(W[5]), skip(W[6])], NOW)).toEqual({ skipped: 2, of: 8 });
    expect(skipSummary([real(W[0]), skip(W[3]), skip(W[5]), real(W[7])], NOW)).toEqual({ skipped: 2, of: 8 }); // a session in another week changes nothing
  });
  it('ignores a session older than the window or after the current week', () => {
    expect(skipSummary([real('2026-10-01'), skip(W[3]), skip(W[5])], NOW)).toEqual({ skipped: 2, of: 8 }); // older than the window
    expect(skipSummary([real(W[0]), skip(W[3]), skip(W[5]), real('2027-01-03')], NOW)).toEqual({ skipped: 2, of: 8 }); // a week ahead
  });
  it('does not count an ordinary auto check-off', () => expect(skipSummary([real(W[0]), { ...real(W[3]), auto: true }, skip(W[5])], NOW)).toBeNull());
});

describe('skipSummaryLine', () => {
  it('reads as one line, or nothing', () => {
    expect(skipSummaryLine({ skipped: 5, of: 8 })).toBe('Skipped 5 of the last 8 weeks');
    expect(skipSummaryLine(null)).toBeNull();
  });
});
