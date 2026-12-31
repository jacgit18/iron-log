import { describe, it, expect } from 'vitest';
import { aboveMax, maxAdviceOf, maxOf, maxText, parseMax, raisedMax, repGoalOf } from './machineMax.js';
import { normConfig } from '../shared/config.js';
import { validMax } from '../shared/validate.js';

describe('machine max input', () => {
  it('empty means no max, a good number is the max', () => {
    expect(parseMax('')).toEqual({ ok: true, max: null });
    expect(parseMax(' 150 ')).toEqual({ ok: true, max: 150 });
    expect(parseMax('147,5')).toEqual({ ok: true, max: 147.5 });
    expect(parseMax('2000')).toEqual({ ok: true, max: 2000 });
  });
  it('refuses zero, negatives, text, over 2000 and anything not on a half pound', () => {
    ['0', '-5', 'abc', '2001', '2.3', '1e2', '0x5', 'Infinity', '150 lb', '.'].forEach(t => expect(parseMax(t)).toEqual({ ok: false }));
  });
  it('shows a saved max and nothing for a missing or unusable one', () => {
    expect(maxText(150)).toBe('150');
    expect(maxText(undefined)).toBe('');
    expect(maxText(0)).toBe('');
    expect(maxText('150')).toBe('');
  });
  it('maxOf reads only a usable max', () => {
    expect(maxOf({ ex: { a: { max: 150 } } }, 'a')).toBe(150);
    expect(maxOf({ ex: { a: { max: -1 } } }, 'a')).toBeNull();
    expect(maxOf({ ex: {} }, 'a')).toBeNull();
    expect(maxOf({}, 'a')).toBeNull();
  });
});

describe('config cleaning', () => {
  it('drops a bad max on its own and keeps the rest of the exercise entry', () => {
    const c = normConfig({ ex: { a: { n: 'Press', max: 0, step: 5 }, b: { max: 150.25 }, c: { max: 150, step: 5 } } });
    expect(c.ex?.a).toEqual({ n: 'Press', step: 5 });
    expect(c.ex?.b).toEqual({});
    expect(c.ex?.c).toEqual({ max: 150, step: 5 });
  });
});

describe('above the max', () => {
  it('names the heaviest weight over the max, else null', () => {
    expect(aboveMax(['155', 150, ''], 150)).toBe(155);
    expect(aboveMax([150, 140], 150)).toBeNull();
    expect(aboveMax([200], null)).toBeNull();
    expect(aboveMax(['', null, undefined], 150)).toBeNull();
  });
});

describe('rep goal', () => {
  it('is the reps plus 3, and none for a hold or no prescription', () => {
    expect(repGoalOf('4 × 6')).toBe(9);
    expect(repGoalOf('4 × 15')).toBe(18);
    expect(repGoalOf('4 × 15–30 s')).toBeNull();
    expect(repGoalOf('2 × 30 s')).toBeNull();
    expect(repGoalOf('')).toBeNull();
  });
});

describe('advice at the max', () => {
  const base = { max: 150, ph: 'strength' as const, repGoal: 9, repsReached: false, nextStep: null };
  it('lists reps, the next phase, then a harder variation or a new exercise', () => {
    expect(maxAdviceOf(base)).toBe('At your machine max (150 lb). Go for 9 reps a set, switch to Hypertrophy, or try a harder variation or a new exercise.');
  });
  it('puts the next progression step first and drops the variation line', () => {
    expect(maxAdviceOf({ ...base, nextStep: 'Single-arm' })).toBe('At your machine max (150 lb). Move to the next step (Single-arm), go for 9 reps a set, or switch to Hypertrophy.');
  });
  it('drops the reps option once the goal was lifted', () => {
    expect(maxAdviceOf({ ...base, repsReached: true })).toBe('At your machine max (150 lb) and 9 reps a set. Switch to Hypertrophy, or try a harder variation or a new exercise.');
  });
  it('hypertrophy suggests isometric; isometric asks for a longer hold and has no phase to go to', () => {
    expect(maxAdviceOf({ ...base, ph: 'hyp', repGoal: 18 })).toContain('switch to Isometric');
    const iso = maxAdviceOf({ ...base, ph: 'iso', repGoal: null });
    expect(iso).toBe('At your machine max (150 lb). Hold each set longer, or try a harder variation or a new exercise.');
  });
  it('says add reps when the prescription has no number', () => {
    expect(maxAdviceOf({ ...base, ph: null, repGoal: null })).toBe('At your machine max (150 lb). Add reps, or try a harder variation or a new exercise.');
  });
  it('gives no line for explosive, mobility or cardio', () => {
    (['exp', 'mob', 'cardio'] as const).forEach(ph => expect(maxAdviceOf({ ...base, ph })).toBe(''));
  });
  it('shows a half pound max', () => {
    expect(maxAdviceOf({ ...base, max: 147.5 })).toContain('(147.5 lb)');
  });
});

describe('review fixes', () => {
  it('raisedMax rounds up to 0.5 and caps at 2000', () => {
    expect(raisedMax(102.25)).toBe(102.5);
    expect(raisedMax(105)).toBe(105);
    expect(raisedMax(2500)).toBe(2000);
    expect(validMax(raisedMax(102.25))).toBe(true);
  });
  it('parseMax takes a trailing or leading dot while typing', () => {
    expect(parseMax('100.')).toEqual({ ok: true, max: 100 });
    expect(parseMax('.5')).toEqual({ ok: true, max: 0.5 });
    expect(parseMax('1.2.3')).toEqual({ ok: false });
  });
});
