import { describe, it, expect } from 'vitest';
import type { Tip } from '../types.ts';
import { dayNumber, pinnedTips, tipHiddenToday, tipOfDay } from './tipOfDay.js';

const tip = (id: string, pin?: boolean): Tip => ({ id, t: id, body: 'text', ...(pin ? { pin: true } : {}) });

describe('dayNumber', () => {
  it('counts calendar days from 1970-01-01', () => {
    expect(dayNumber('1970-01-01')).toBe(0);
    expect(dayNumber('1970-01-02')).toBe(1);
    expect(dayNumber('2026-12-30')).toBe(20817);
  });
  it('rejects a bad key', () => { expect(dayNumber('nope')).toBeNaN(); expect(dayNumber('2026-1-5')).toBeNaN(); });
});

describe('pinnedTips', () => {
  it('keeps pinned tips in list order', () => {
    expect(pinnedTips([tip('a'), tip('b', true), tip('c'), tip('d', true)]).map(t => t.id)).toEqual(['b', 'd']);
  });
  it('is empty for no list or none pinned', () => { expect(pinnedTips(undefined)).toEqual([]); expect(pinnedTips([tip('a')])).toEqual([]); });
});

describe('tipOfDay', () => {
  const p = [tip('a', true), tip('b', true), tip('c', true)];
  it('is null with nothing pinned or a bad date', () => { expect(tipOfDay([], '2026-12-30')).toBeNull(); expect(tipOfDay(p, 'x')).toBeNull(); });
  it('picks number dayNumber mod count', () => {
    const n = dayNumber('2026-12-30');
    expect(tipOfDay(p, '2026-12-30')?.id).toBe(p[n % 3].id);
  });
  it('gives the same tip for the same date and the next one the next day, wrapping', () => {
    const ids = ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'].map(d => tipOfDay(p, d)?.id);
    expect(tipOfDay(p, '2026-12-30')?.id).toBe(ids[0]);
    const idx = ids.map(id => p.findIndex(t => t.id === id));
    expect(idx[1]).toBe((idx[0] + 1) % 3); expect(idx[2]).toBe((idx[1] + 1) % 3); expect(idx[3]).toBe((idx[2] + 1) % 3);
  });
  it('shows the one pinned tip every day', () => { const one = [tip('x', true)]; expect(tipOfDay(one, '2026-12-30')?.id).toBe('x'); expect(tipOfDay(one, '2026-12-31')?.id).toBe('x'); });
  it('steps one tip a day across daylight-saving changes (date-only, no clock)', () => {
    for (const [a, b] of [['2026-03-07', '2026-03-08'], ['2026-03-08', '2026-03-09'], ['2026-03-28', '2026-03-29'], ['2026-03-29', '2026-03-30'], ['2026-10-24', '2026-10-25'], ['2026-10-25', '2026-10-26'], ['2026-11-01', '2026-11-02']]) {
      expect(dayNumber(b) - dayNumber(a)).toBe(1);
      const ia = p.findIndex(t => t.id === tipOfDay(p, a)?.id); const ib = p.findIndex(t => t.id === tipOfDay(p, b)?.id);
      expect(ib).toBe((ia + 1) % 3);
    }
  });
  it('handles dates before 1970', () => { expect(tipOfDay(p, '1969-12-31')?.id).toBe('c'); });
});

describe('tipHiddenToday', () => {
  it('is true only for today\'s stored date', () => { expect(tipHiddenToday('2026-12-30', '2026-12-30')).toBe(true); expect(tipHiddenToday('2026-12-29', '2026-12-30')).toBe(false); expect(tipHiddenToday(null, '2026-12-30')).toBe(false); });
});
