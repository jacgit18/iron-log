import { describe, it, expect } from 'vitest';
import { DEFAULT_CFG, backoffOf, maxLineOf, progressionOf, stallOf, targetOf } from './logic.js';

// Loose types on purpose: the tests also feed unusable stored values (a string max, 0) that the real types forbid.
const cfg = (over: Record<string, unknown> = {}): any => ({ ...structuredClone(DEFAULT_CFG), ...over });
const withEx = (exo: Record<string, unknown>) => cfg({ ex: { hack: exo } });
const item: any = { ex: 'hack', ph: 'hyp' };
const e = (d: string, w: number, r: number, ph = 'hyp', s = 4): any => ({ d, ph, w, s, r });
const two = (w: number, r = 15, ph = 'hyp'): any => ({ hack: [e('2026-09-01', w, r, ph), e('2026-09-08', w, r, ph)] });

describe('the suggestion stops at the machine max', () => {
  it('with no max it is exactly today (270 plus the default step)', () => {
    expect(progressionOf(cfg(), two(270), item, 'hyp')).toEqual({ w: 275, from: 270 });
    expect(maxLineOf(cfg(), two(270), item, 'hyp')).toBeNull();
  });
  it('clamps to the max when the next step would pass it', () => {
    const c = withEx({ max: 272.5 });
    expect(progressionOf(c, two(270), item, 'hyp')).toEqual({ w: 272.5, from: 270, capped: true });
    expect(targetOf(c, two(270), item, 'hyp')).toEqual({ w: 272.5, src: 'suggested, up to your max', up: true });
  });
  it('a step that lands exactly on the max is not marked capped', () => {
    expect(progressionOf(withEx({ max: 275 }), two(270), item, 'hyp')).toEqual({ w: 275, from: 270 });
  });
  it('suggests nothing once the weight is at or past the max, and the target stays the last weight', () => {
    expect(progressionOf(withEx({ max: 270 }), two(270), item, 'hyp')).toBeNull();
    expect(progressionOf(withEx({ max: 250 }), two(270), item, 'hyp')).toBeNull();
    expect(targetOf(withEx({ max: 270 }), two(270), item, 'hyp')).toEqual({ w: 270, src: 'last session' });
  });
  it('an unusable stored max is ignored', () => {
    ([0, -5, 'x', 2001, 150.25] as unknown[]).forEach(max => expect(progressionOf(withEx({ max }), two(270), item, 'hyp')).toEqual({ w: 275, from: 270 }));
  });
  it('another exercise\'s max does not leak', () => {
    expect(progressionOf(cfg({ ex: { other: { max: 100 } } }), two(270), item, 'hyp')).toEqual({ w: 275, from: 270 });
  });
});

describe('Stalled is not shown at the max', () => {
  const flat: any = { hack: ['2026-09-01', '2026-09-08', '2026-09-15'].map(d => e(d, 270, 12)) };
  it('is shown with no max or a higher one, and not at the max', () => {
    expect(stallOf(cfg(), flat, 'hack', 'hyp')).not.toBeNull();
    expect(stallOf(withEx({ max: 300 }), flat, 'hack', 'hyp')).not.toBeNull();
    expect(stallOf(withEx({ max: 270 }), flat, 'hack', 'hyp')).toBeNull();
  });
});

describe('the At max state of a card', () => {
  it('is none below the max and for cardio', () => {
    expect(maxLineOf(withEx({ max: 300 }), two(270), item, 'hyp')).toBeNull();
    expect(maxLineOf(withEx({ max: 300 }), two(270), { ex: 'hack', ph: 'cardio' }, 'cardio')).toBeNull();
  });
  it('is on when the last weight reaches the max, with the line from the rep goal and next phase', () => {
    const m = maxLineOf(withEx({ max: 270 }), two(270), item, 'hyp');
    expect(m!.max).toBe(270);
    expect(m!.advice).toBe('At your machine max (270 lb). Go for 18 reps a set, switch to Isometric, or try a harder variation or a new exercise.');
  });
  it('uses the program weight when nothing was logged', () => {
    expect(maxLineOf(withEx({ max: 100 }), {}, { ...item, w: 120 }, 'hyp')).not.toBeNull();
    expect(maxLineOf(withEx({ max: 100 }), {}, { ...item, w: 80 }, 'hyp')).toBeNull();
  });
  it('drops the reps option once every set at the max lifted the goal', () => {
    const goal: any = { hack: [e('2026-09-01', 270, 18), e('2026-09-08', 270, 18)] };
    expect(maxLineOf(withEx({ max: 270 }), goal, item, 'hyp')!.advice).toContain('and 18 reps a set. Switch to Isometric');
    const short: any = { hack: [e('2026-09-08', 270, 17)] };
    expect(maxLineOf(withEx({ max: 270 }), short, item, 'hyp')!.advice).toContain('Go for 18 reps');
  });
  it('names the next progression step first, and none on the last step', () => {
    const prog: any = [{ n: 'Two-arm' }, { n: 'Single-arm' }, { n: 'Weighted single-arm' }];
    expect(maxLineOf(withEx({ max: 270, prog, progAt: 1 }), two(270), item, 'hyp')!.advice).toContain('Move to the next step (Single-arm)');
    expect(maxLineOf(withEx({ max: 270, prog, progAt: 3 }), two(270), item, 'hyp')!.advice).not.toContain('next step');
  });
  it('gives a badge but no line for Explosive and Mobility', () => {
    const x = (ph: string): any => ({ hack: [e('2026-09-01', 270, 10, ph), e('2026-09-08', 270, 10, ph)] });
    expect(maxLineOf(withEx({ max: 270 }), x('exp'), { ex: 'hack', ph: 'exp' }, 'exp')).toEqual({ max: 270, advice: '' });
    expect(maxLineOf(withEx({ max: 270 }), x('mob'), { ex: 'hack', ph: 'mob' }, 'mob')).toEqual({ max: 270, advice: '' });
  });
  it('back off is judged as before (the card shows it instead of the line)', () => {
    const it2: any = { ex: 'hack', ph: 'strength', rx: '4 × 6' };
    const short: any = { hack: ['2026-09-01', '2026-09-08'].map(d => ({ d, ph: 'strength', w: 270, s: 4, r: 3 })) };
    expect(backoffOf(withEx({ max: 270 }), short, it2, 'strength')).not.toBeNull();
  });
});
