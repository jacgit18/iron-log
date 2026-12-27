import { describe, expect, it } from 'vitest';
import { addItems, addPayload, addWeekday, presetDays } from './stretchAdd.js';

describe('addWeekday', () => {
  it('a phone adds for the selected column, which is weekday col - 1', () => {
    expect(addWeekday(false, 1, 3)).toBe(0);
    expect(addWeekday(false, 2, 3)).toBe(1);
    expect(addWeekday(false, 7, 3)).toBe(6);
  });
  it('a wide screen adds for today', () => { expect(addWeekday(true, 2, 5)).toBe(5); });
  it('a column that is not a day gives none', () => {
    expect(addWeekday(false, 0, 3)).toBeNull();
    expect(addWeekday(false, 8, 3)).toBeNull();
    expect(addWeekday(false, NaN, 3)).toBeNull();
  });
});

describe('addItems', () => {
  it('offers Pre-workout then Post-workout, each for that weekday', () => {
    const it = addItems(1);
    expect(it.map(i => i.label)).toEqual(['Pre-workout stretch, Monday', 'Post-workout stretch, Monday']);
    expect(it.map(i => i.phase)).toEqual(['dynamic', 'static']);
    expect(it.every(i => i.days.length === 1 && i.days[0] === 1)).toBe(true);
  });
  it('the payload carries the phase and the weekday to the stretch form', () => {
    expect(addPayload(addItems(6)[1]!)).toEqual({ type: 'stretch', phase: 'static', days: [6] });
  });
});

describe('presetDays', () => {
  it('keeps valid weekdays, sorted and without repeats', () => { expect(presetDays([3, 1, 3, 0])).toEqual([0, 1, 3]); });
  it('drops anything that is not a weekday, and a non-list means no preset', () => {
    expect(presetDays([7, -1, 1.5, '2', null])).toEqual([]);
    expect(presetDays(undefined)).toEqual([]);
    expect(presetDays('1')).toEqual([]);
  });
});
