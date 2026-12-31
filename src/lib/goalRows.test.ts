import { describe, it, expect } from 'vitest';
import type { Cfg } from '../types.ts';
import { goalExercises, headlineGoal, splitGoalRows, type RowGoal } from './goalRows.js';
import { exerciseOptions } from './exerciseOptions.js';

const cfg = (liftGoals: Cfg['liftGoals'], ex: Cfg['ex'] = {}) => ({ ex, liftGoals } as unknown as Cfg);

describe('goalExercises', () => {
  it('lists exercises with a goal A to Z, logged or not, by name', () => {
    const c = cfg({ latpd: { any: { w: 315, start: 0 } }, 'c:fe:zzz': { hyp: { w: 40, start: 0 } } }, { 'c:fe:zzz': { n: 'Zzz Test Curl' } });
    expect(goalExercises(c).map(r => r.name)).toEqual(['Lat Pulldown, alternating single-arm', 'Zzz Test Curl']);
  });
  it('skips an exercise whose goals have no weight', () => {
    expect(goalExercises(cfg({ latpd: { any: { w: 0, start: 0 } } }))).toEqual([]);
    expect(goalExercises(cfg(undefined))).toEqual([]);
  });
});

describe('exerciseOptions', () => {
  it('lists each name once and marks a catalog exercise Library', () => {
    const c = cfg({}, { 'c:fe:zzz': { n: 'Zzz Test Curl' } });
    const o = exerciseOptions(c, ['latpd']);
    expect(o.filter(x => x.id === 'latpd')).toHaveLength(1);
    expect(o.find(x => x.id === 'c:fe:zzz')).toMatchObject({ badge: 'Library', name: 'Zzz Test Curl' });
  });
});

const g = (key: string, pct: number, reached = false): RowGoal => ({ key, target: 100, pct, reached });

describe('headlineGoal', () => {
  it('is null with no goal', () => { expect(headlineGoal([])).toBeNull(); });
  it('leads with the open goal nearest to done, not a reached one', () => {
    expect(headlineGoal([g('any', 100, true), g('hyp', 40), g('str', 70)])).toEqual({ goal: g('str', 70), reached: false });
  });
  it('takes the first listed on a tie', () => {
    expect(headlineGoal([g('any', 50), g('hyp', 50)])?.goal.key).toBe('any');
  });
  it('is reached only when every goal is', () => {
    expect(headlineGoal([g('any', 100, true), g('hyp', 100, true)])).toEqual({ goal: g('any', 100, true), reached: true });
  });
});

describe('splitGoalRows', () => {
  const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  const goals: Record<string, RowGoal[]> = { a: [g('any', 100, true)], b: [g('any', 100, true), g('hyp', 20)], c: [g('any', 10)], d: [] };
  it('puts only all-reached exercises in the fold, in order', () => {
    expect(splitGoalRows(rows, id => goals[id])).toEqual({ open: [{ id: 'b' }, { id: 'c' }, { id: 'd' }], reached: [{ id: 'a' }] });
  });
  it('keeps an exercise with no goal in the open list', () => {
    expect(splitGoalRows([{ id: 'd' }], id => goals[id]).open).toEqual([{ id: 'd' }]);
  });
  it('is empty both ways for no rows', () => { expect(splitGoalRows([], () => [])).toEqual({ open: [], reached: [] }); });
});
