import { describe, expect, it } from 'vitest';
import { changeText, cleanChange, draftChange } from './draftChange.js';
import type { ProgramDraft } from '../shared/programDraft.js';

const item = (ex: string) => ({ ex, sets: 3, reps: 8, phase: 'hyp' as const });
const draft = (...days: string[][]): ProgramDraft => ({ title: 't', days: days.map((d, i) => ({ title: `D${i + 1}`, items: d.map(item) })) });

describe('draftChange', () => {
  it('counts added, removed and kept by exercise and day, and each day before and after', () => {
    const c = draftChange(draft(['a', 'b', 'c'], ['d', 'e']), draft(['a', 'x', 'c'], ['d']));
    expect(c).toEqual({ added: 1, removed: 2, kept: 3, days: [{ before: 3, after: 3 }, { before: 2, after: 1 }] });
  });
  it('matches by exercise id across the whole draft: reordering days or moving an exercise changes no count', () => {
    expect(draftChange(draft(['a'], ['b']), draft(['b'], ['a']))).toMatchObject({ added: 0, removed: 0, kept: 2 });
    expect(draftChange(draft(['a', 'b'], ['c']), draft(['a'], ['b', 'c']))).toMatchObject({ added: 0, removed: 0, kept: 3, days: [{ before: 2, after: 1 }, { before: 1, after: 2 }] });
  });
  it('counts a missing day as 0', () => {
    expect(draftChange(draft(['a'], ['b']), draft(['a'])).days).toEqual([{ before: 1, after: 1 }, { before: 1, after: 0 }]);
  });
});

describe('changeText', () => {
  it('says the counts and only the days that changed size', () => {
    expect(changeText(draftChange(draft(['a', 'b', 'c'], ['d', 'e']), draft(['a', 'x', 'c'], ['d'])))).toBe('Compared with the draft it changed: 1 added, 2 removed, 3 kept. Day 2: 2 → 1.');
  });
  it('says so when only sets or reps could differ', () => {
    expect(changeText(draftChange(draft(['a']), draft(['a'])))).toBe('Compared with the draft it changed: the same exercises (sets or reps may differ).');
  });
});

describe('cleanChange', () => {
  const ok = { added: 1, removed: 0, kept: 4, days: [{ before: 2, after: 3 }] };
  it('keeps the exact shape', () => { expect(cleanChange(ok)).toEqual(ok); });
  it('drops anything else', () => {
    for (const bad of [null, 'x', { ...ok, added: -1 }, { ...ok, kept: 1.5 }, { ...ok, days: 'x' }, { ...ok, days: [{ before: 1 }] }, { ...ok, days: Array(15).fill({ before: 1, after: 1 }) }]) expect(cleanChange(bad)).toBeUndefined();
  });
});
