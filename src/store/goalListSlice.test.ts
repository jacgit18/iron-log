import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearStorage, saved } from '../test/browserStubs.js';
import { ymd } from '../shared/dates.js';

let useAppStore: typeof import('./useAppStore.js').useAppStore; const st = () => useAppStore.getState();
beforeAll(async () => { ({ useAppStore } = await import('./useAppStore.js')); await st().init(); });
beforeEach(() => { clearStorage(); useAppStore.setState({ experiments: [], removed: null }); st().mutateCfg(c => { delete c.goalList; }); });
const list = () => st().cfg.goalList || [];

describe('to-do goals store', () => {
  it('adds at the top, trims, refuses an empty title and the 61st goal, and saves the config', () => {
    expect(st().addTodoGoal('  ')).toMatch(/title/);
    expect(st().addTodoGoal('  Strict pull-up ')).toBeNull();
    expect(st().addTodoGoal('Jump rope')).toBeNull();
    expect(list().map(g => g.t)).toEqual(['Jump rope', 'Strict pull-up']);
    expect((saved('config/main') as { goalList: unknown[] }).goalList).toHaveLength(2);
    for (let i = 0; i < 58; i++) st().addTodoGoal('g' + i);
    expect(list()).toHaveLength(60);
    expect(st().addTodoGoal('one more')).toMatch(/60/);
    expect(list()).toHaveLength(60);
  });
  it('tick dates today with Undo; untick reopens', () => {
    st().addTodoGoal('A');
    const id = list()[0].id;
    st().toggleTodoGoal(id);
    expect(list()[0].done).toBe(ymd(new Date()));
    expect(st().removed?.scope).toBe('todogoal');
    st().undoRemoved();
    expect(list()[0].done).toBeUndefined();
    st().toggleTodoGoal(id); st().toggleTodoGoal(id);
    expect(list()[0].done).toBeUndefined();
  });
  it('saves title, note, date and exercise; an empty title is refused; delete has Undo in place', () => {
    st().addTodoGoal('B'); st().addTodoGoal('A');
    const [a, b] = list();
    expect(st().saveTodoGoal({ id: a.id, t: ' ', note: '', by: '', ex: '' })).toMatch(/title/);
    expect(st().saveTodoGoal({ id: a.id, t: 'A2', note: ' n ', by: '2027-01-02', ex: '' })).toBeNull();
    expect(list()[0]).toEqual({ id: a.id, t: 'A2', note: 'n', by: '2027-01-02' });
    expect(st().saveTodoGoal({ id: a.id, t: 'A2', note: '', by: '2027-02-31', ex: '' })).toMatch(/date/);
    st().deleteTodoGoal(a.id);
    expect(list().map(g => g.id)).toEqual([b.id]);
    st().undoRemoved();
    expect(list().map(g => g.id)).toEqual([a.id, b.id]);
  });
  it('deleting the last goal removes the key, so the saved config carries no list', () => {
    st().addTodoGoal('Only');
    st().deleteTodoGoal(list()[0].id);
    expect('goalList' in st().cfg).toBe(false);
    expect((saved('config/main') as Record<string, unknown>).goalList).toBeUndefined();
  });
  it('Add to Ideas puts the exercise there once and Undo takes it out', () => {
    const ex = st().createExercise({ nn: 'Strict Pull-up', nu: '' });
    st().addTodoGoal('Pull-up');
    const id = list()[0].id;
    expect(st().addTodoGoalToIdeas(id)).toBe(false); // no exercise yet
    st().saveTodoGoal({ id, t: 'Pull-up', note: '', by: '', ex });
    expect(st().addTodoGoalToIdeas(id)).toBe(true);
    expect(st().experiments.map(x => x.ex)).toEqual([ex]);
    expect(st().addTodoGoalToIdeas(id)).toBe(false);
    expect(st().experiments).toHaveLength(1);
    st().undoRemoved();
    expect(st().experiments).toEqual([]);
  });
});
