import { describe, expect, it } from 'vitest';
import type { LogEntry } from '../types.ts';
import { cardioFieldsOf, parseCardioFields, type CardioFields } from './cardioForm.js';

const f = (o: Partial<CardioFields> = {}): CardioFields => ({ min: '30', eff: '', dist: '', hr: '', hrMax: '', ...o });

describe('parseCardioFields', () => {
  it('takes the time alone, and builds the set with only the fields given', () => {
    expect(parseCardioFields(f())).toEqual({ ok: true, sec: 1800, set: { sec: 1800 } });
    expect(parseCardioFields(f({ min: '45.5', eff: '6', dist: '8,25', hr: '142', hrMax: '171' }))).toEqual({ ok: true, sec: 2730, set: { sec: 2730, eff: 6, dist: 8.25, hr: 142, hrMax: 171 } });
  });
  it('time is required and between 1 and 1440 minutes', () => {
    for (const min of ['', ' ', '0', '0.5', '1441', 'abc']) expect(parseCardioFields(f({ min })).ok).toBe(false);
    expect(parseCardioFields(f({ min: '1' })).ok).toBe(true);
    expect(parseCardioFields(f({ min: '1440' })).ok).toBe(true);
  });
  it('effort is a whole number 1 to 10', () => {
    for (const eff of ['0', '11', '5.5', 'x']) expect(parseCardioFields(f({ eff })).ok).toBe(false);
    expect(parseCardioFields(f({ eff: '10' })).ok).toBe(true);
  });
  it('distance is above 0 and at most 1000 km', () => {
    for (const dist of ['0', '-1', '1001', 'x']) expect(parseCardioFields(f({ dist })).ok).toBe(false);
    expect(parseCardioFields(f({ dist: '1000' })).ok).toBe(true);
  });
  it('heart rates are whole numbers 30 to 250 and the max is not below the average', () => {
    for (const hr of ['29', '251', '120.5']) expect(parseCardioFields(f({ hr })).ok).toBe(false);
    expect(parseCardioFields(f({ hrMax: '251' })).ok).toBe(false);
    expect(parseCardioFields(f({ hr: '150', hrMax: '140' }))).toMatchObject({ ok: false });
    expect(parseCardioFields(f({ hr: '150', hrMax: '150' })).ok).toBe(true);
  });
});

describe('heart rate against the max', () => {
  it('refuses a max below the average, and accepts equal or higher, or either alone', () => {
    expect(parseCardioFields(f({ hr: '150', hrMax: '149' }))).toEqual({ ok: false, error: 'Max heart rate cannot be below the average.' });
    expect(parseCardioFields(f({ hr: '150', hrMax: '150' })).ok).toBe(true);
    expect(parseCardioFields(f({ hr: '150', hrMax: '180' })).ok).toBe(true);
    expect(parseCardioFields(f({ hrMax: '120' })).ok).toBe(true);
    expect(parseCardioFields(f({ hr: '150' })).ok).toBe(true);
  });
});

describe('cardioFieldsOf', () => {
  it('starts a new session from the planned minutes and effort, or blank', () => {
    expect(cardioFieldsOf(null)).toEqual({ min: '', eff: '', dist: '', hr: '', hrMax: '' });
    expect(cardioFieldsOf(null, { minutes: 30, effort: 6 })).toMatchObject({ min: '30', eff: '6' });
    expect(cardioFieldsOf(null, { minutes: null, effort: null })).toMatchObject({ min: '', eff: '' });
  });
  it('reads a saved session back into text and round-trips through the parser', () => {
    const e: LogEntry = { d: '2026-12-21', ph: 'cardio', s: 1, sec: 2730, sets: [{ sec: 2730, eff: 6, dist: 8.25, hr: 142, hrMax: 171 }] };
    const fields = cardioFieldsOf(e);
    expect(fields).toEqual({ min: '45.5', eff: '6', dist: '8.25', hr: '142', hrMax: '171' });
    expect(parseCardioFields(fields)).toMatchObject({ ok: true, set: e.sets![0] });
  });
});
