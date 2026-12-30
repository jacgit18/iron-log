import { describe, expect, it } from 'vitest';
import { DAY_COUNT, hasValidDays, withAllDays } from './programDays.js';
import type { ProgramDraft } from '../types.ts';

const slot = (id: string, ex: string) => ({ id, sec: 'S', items: [{ ex, ph: 'strength' as const, w: null, rx: '3 × 8' }] });
const prog = (extra: object = {}): ProgramDraft => ({ key: 'A', days: [{ title: 'Up', slots: [slot('a1', 'bench')] }, { title: 'Low', slots: [slot('a2', 'squat')] }, { title: 'Rest', slots: [] }, { title: 'D4', slots: [slot('a3', 'curl')] }, { title: 'D5', slots: [] }, { title: 'D6', slots: [] }], ...extra }) as ProgramDraft;

describe('withAllDays (the built-in sled card and the seventh day)', () => {
  it('pads to seven days and gives a program with no sledAdded flag one sled card, first, on each day that has exercises', () => {
    const p = withAllDays(prog());
    expect(p.days).toHaveLength(DAY_COUNT);
    expect(p.sledAdded).toBe(true);
    expect(p.sledTop).toBe(true);
    expect(p.days.map(d => d.slots.map(s => s.id))).toEqual([['A-sled1', 'a1'], ['A-sled2', 'a2'], [], ['A-sled4', 'a3'], [], [], []]);
    expect(p.days[0]!.slots[0]!.items[0]).toMatchObject({ ex: 'sledlat', ph: 'exp', rx: '1 × 3' });
  });
  it('uses the sled (not the lateral pull) in Program B', () => {
    expect(withAllDays(prog({ key: 'B' })).days[0]!.slots[0]!.items[0]!.ex).toBe('sled');
  });
  it('adds nothing when sledAdded is set (a deleted card stays gone), and is idempotent', () => {
    const p = withAllDays(prog({ sledAdded: true, sledTop: true }));
    expect(p.days[0]!.slots.map(s => s.id)).toEqual(['a1']);
    expect(withAllDays(withAllDays(prog()) as ProgramDraft)).toEqual(withAllDays(prog()));
  });
  it('hasValidDays takes 6 or 7 days only', () => {
    expect(hasValidDays({ days: Array(5) })).toBe(false);
    expect(hasValidDays({ days: Array(6) })).toBe(true);
    expect(hasValidDays({ days: Array(8) })).toBe(false);
  });
});
