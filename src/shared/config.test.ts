import { describe, it, expect } from 'vitest';
import { normConfig, normConfigDoc } from './config.js';

describe('normConfig lift goals', () => {
  it('keeps the body weight a scaled goal was set at', () => {
    const g = { w: 300, start: 0, bw: 120, bwd: '2026-09-01' };
    expect(normConfig({ liftGoals: { hack: { any: g } } }).liftGoals).toEqual({ hack: { any: g } });
  });
  it('drops a bad body weight pair so the goal is a plain one', () => {
    const run = (g: object) => normConfig({ liftGoals: { hack: { any: g } } }).liftGoals!.hack!.any;
    expect(run({ w: 300, bw: 1e-6, bwd: '2000-01-01' })).toEqual({ w: 300 });
    expect(run({ w: 300, bw: 120, bwd: 'soon' })).toEqual({ w: 300 });
    expect(run({ w: 300, bw: 120 })).toEqual({ w: 300 });
  });
});

describe('normConfig exercise note', () => {
  const run = (ex: object) => normConfig({ ex }).ex;
  it('keeps a good note and the rest of the entry', () => {
    expect(run({ hack: { eq: 'machine', step: 10, note: 'Pause at the bottom' } })).toEqual({ hack: { eq: 'machine', step: 10, note: 'Pause at the bottom' } });
    expect(run({ hack: { note: 'x'.repeat(200) } })).toEqual({ hack: { note: 'x'.repeat(200) } });
  });
  it('drops a note that is not text or is too long, and keeps everything else on that entry', () => {
    [5, null, {}, ['a'], 'x'.repeat(201)].forEach(note => expect(run({ hack: { eq: 'machine', step: 10, note }, bench: { note: 'ok' } })).toEqual({ hack: { eq: 'machine', step: 10 }, bench: { note: 'ok' } }));
  });
});

describe('normConfig exercise step', () => {
  const run = (ex: object) => normConfig({ ex }).ex;
  it('keeps a good step and the rest of the entry', () => {
    expect(run({ hack: { eq: 'machine', step: 10 } })).toEqual({ hack: { eq: 'machine', step: 10 } });
    expect(run({ hack: { n: 'Hack', step: 2.5 } })).toEqual({ hack: { n: 'Hack', step: 2.5 } });
  });
  it('drops a bad step and keeps everything else on that entry', () => {
    [0, -5, 51, 2.3, '10', null, NaN, {}].forEach(step => expect(run({ hack: { eq: 'machine', step } })).toEqual({ hack: { eq: 'machine' } }));
  });
  it('leaves entries without a step alone', () => {
    expect(run({ hack: { eq: 'machine' } })).toEqual({ hack: { eq: 'machine' } });
  });
});

describe('recipeChips', () => {
  it('is cleaned, and dropped when nothing usable is left', () => {
    expect(normConfig({ recipeChips: { hide: ['drinks', 'soup'] } }).recipeChips).toEqual({ hide: ['drinks'] });
    expect('recipeChips' in normConfig({ recipeChips: { hide: ['soup'] } })).toBe(false);
    expect('recipeChips' in normConfig({ recipeChips: 5 })).toBe(false);
  });
  it('is kept in the config document the API stores', () => {
    expect(normConfigDoc({ recipeChips: { order: ['sides'] } })!.recipeChips).toEqual({ order: ['sides'] });
  });
});

describe('normConfig hideKg', () => {
  it('keeps hideKg only when it is exactly true, and the config document keeps it', () => {
    expect(normConfig({ hideKg: true }).hideKg).toBe(true);
    ['yes', 1, false, null].forEach(v => expect('hideKg' in normConfig({ hideKg: v })).toBe(false));
    expect(normConfigDoc({ hideKg: true })?.hideKg).toBe(true);
  });
});

describe('profile (brief recommendations-by-age-sex)', () => {
  it('keeps a valid birth year and sex, and drops what is not usable', () => {
    expect(normConfig({ profile: { birthYear: 1985, sex: 'female', junk: 1 } }).profile).toEqual({ birthYear: 1985, sex: 'female' });
    expect(normConfig({ profile: { birthYear: 1985.5, sex: 'other' } }).profile).toBeUndefined();
    expect(normConfig({ profile: { birthYear: 1800 } }).profile).toBeUndefined();
    expect(normConfig({ profile: { birthYear: 3000, sex: 'male' } }).profile).toEqual({ sex: 'male' });
    expect(normConfig({ profile: 'x' }).profile).toBeUndefined();
  });
  it('is part of the stored config document', () => {
    expect(normConfigDoc({ profile: { birthYear: 1985, sex: 'male' } })).toEqual({ profile: { birthYear: 1985, sex: 'male' } });
  });
});

describe('normConfig progression steps on an exercise', () => {
  const PROG = [{ n: 'Dead hang' }, { n: 'Pull-up', url: 'https://youtu.be/abc123' }];
  const ex = (e: object) => normConfig({ ex: { pull: { n: 'Pull-up', step: 5, ...e } } }).ex!.pull as Record<string, unknown>;
  it('keeps prog and progAt, and the exercise\'s other fields', () => {
    expect(ex({ prog: PROG, progAt: 2 })).toEqual({ n: 'Pull-up', step: 5, prog: PROG, progAt: 2 });
  });
  it('cleans the steps like a stretch\'s and stores no place on step 1', () => {
    expect(ex({ prog: ['  Dead   hang ', '', 'Pull-up'], progAt: 1 })).toEqual({ n: 'Pull-up', step: 5, prog: [{ n: 'Dead hang' }, { n: 'Pull-up' }] });
    expect(ex({ prog: PROG, progAt: 9 }).progAt).toBe(2);
  });
  it('drops a bad prog with its place on its own, and a lone progAt', () => {
    expect(ex({ prog: 'nope', progAt: 2 })).toEqual({ n: 'Pull-up', step: 5 });
    expect(ex({ prog: [{ n: 'one' }], progAt: 1 })).toEqual({ n: 'Pull-up', step: 5 });
    expect(ex({ progAt: 3 })).toEqual({ n: 'Pull-up', step: 5 });
  });
  it('survives the stored document', () => {
    expect(normConfigDoc({ ex: { pull: { n: 'Pull-up', prog: PROG } } })!.ex).toEqual({ pull: { n: 'Pull-up', prog: PROG } });
  });
});

describe('goalList (brief todo-goals)', () => {
  it('is cleaned in normConfig and kept in the config document', () => {
    const doc = normConfigDoc({ goalList: [{ id: 'a', t: ' Pull-up ' }, { id: 'a', t: 'dup' }, { t: 'no id' }] }) as any;
    expect(doc.goalList).toEqual([{ id: 'a', t: 'Pull-up' }]);
    expect('goalList' in normConfig({ goalList: [{ t: 'x' }] })).toBe(false); // nothing usable: the key goes
    expect('goalList' in (normConfigDoc({ goalList: 'nope' }) as any)).toBe(false);
  });
});

describe('tipList (brief tips-library)', () => {
  it('is cleaned in normConfig: bad rows, unknown tags and extra tips go, the key goes when nothing is left', () => {
    const doc = normConfigDoc({ tipList: [{ id: 'a', t: ' Rest ', body: ' 1 min ', tag: 'strength', pin: true, ex: 'pull' }, { id: 'b', t: 'x', body: 'y', tag: 'bogus', pin: 'yes' }, { id: 'a', t: 'dup', body: 'dup' }, { id: 'c', t: 'no text' }, { t: 'no id', body: 'x' }] }) as any;
    expect(doc.tipList).toEqual([{ id: 'a', t: 'Rest', body: '1 min', tag: 'strength', ex: 'pull', pin: true }, { id: 'b', t: 'x', body: 'y' }]);
    const many = Array.from({ length: 130 }, (_, i) => ({ id: 'i' + i, t: 't', body: 'b' }));
    expect((normConfigDoc({ tipList: many }) as any).tipList).toHaveLength(100);
    expect('tipList' in normConfig({ tipList: [{ t: 'x' }] })).toBe(false);
    expect('tipList' in (normConfigDoc({ tipList: 'nope' }) as any)).toBe(false);
  });
});
