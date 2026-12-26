import { describe, expect, it } from 'vitest';
import { atGoalCap, doneGoals, goalCounts, goalStepLine, goalTitle, inIdeas, isOverdue, linkedExercise, noteParts, openGoals } from './todoGoals.js';
import { cleanGoalList } from '../shared/goalList.js';
import type { TodoGoal } from '../types.ts';

const g = (id: string, extra: Partial<TodoGoal> = {}): TodoGoal => ({ id, t: id, ...extra });
const cfgWith = (ex: Record<string, unknown>) => ({ ex }) as never;

describe('open, done and counts', () => {
  const list = [g('a'), g('b', { done: '2026-12-01' }), g('c'), g('d', { done: '2026-12-10' }), g('e', { done: '2026-12-10' })];
  it('splits open and done; done is latest first, ties in stored order', () => {
    expect(openGoals(list).map(x => x.id)).toEqual(['a', 'c']);
    expect(doneGoals(list).map(x => x.id)).toEqual(['d', 'e', 'b']);
    expect(goalCounts(list)).toEqual({ open: 2, done: 3, total: 5 });
  });
  it('caps at 60', () => {
    expect(atGoalCap(Array.from({ length: 59 }, (_, i) => g('x' + i)))).toBe(false);
    expect(atGoalCap(Array.from({ length: 60 }, (_, i) => g('x' + i)))).toBe(true);
  });
});

describe('overdue and titles', () => {
  it('overdue only when open, dated and before today', () => {
    expect(isOverdue(g('a', { by: '2026-12-01' }), '2026-12-02')).toBe(true);
    expect(isOverdue(g('a', { by: '2026-12-02' }), '2026-12-02')).toBe(false);
    expect(isOverdue(g('a', { by: '2026-12-01', done: '2026-12-01' }), '2026-12-02')).toBe(false);
    expect(isOverdue(g('a'), '2026-12-02')).toBe(false);
  });
  it('trims and cuts a title to 80', () => {
    expect(goalTitle('  hi  ')).toBe('hi');
    expect(goalTitle('x'.repeat(100))).toHaveLength(80);
    expect(goalTitle('   ')).toBe('');
  });
});

describe('exercise link, ideas and step line', () => {
  const prog = [{ n: 'Wall pistol' }, { n: 'Box pistol' }, { n: 'Pistol' }];
  const cfg = cfgWith({ pu: { n: 'Pull-up' }, pist: { n: 'Pistol Squat', prog, progAt: 2 }, one: { n: 'Solo', prog: [{ n: 'Only' }] } });
  it('drops the link when the exercise left the library', () => {
    expect(linkedExercise(cfg, g('a', { ex: 'pu' }))).toBe('pu');
    expect(linkedExercise(cfg, g('a', { ex: 'gone' }))).toBe('');
    expect(linkedExercise(cfg, g('a'))).toBe('');
  });
  it('In Ideas to try is derived from the list', () => {
    expect(inIdeas(cfg, g('a', { ex: 'pu' }), [{ ex: 'pu' }])).toBe(true);
    expect(inIdeas(cfg, g('a', { ex: 'pu' }), [{ ex: 'x' }])).toBe(false);
    expect(inIdeas(cfg, g('a', { ex: 'gone' }), [{ ex: 'gone' }])).toBe(false);
  });
  it('step line follows the exercise own steps; none for fewer than two', () => {
    expect(goalStepLine(cfg, g('a', { ex: 'pist' }))).toEqual({ caption: 'Step 2 of 3', name: 'Box pistol' });
    expect(goalStepLine(cfg, g('a', { ex: 'pu' }))).toBeNull();
    expect(goalStepLine(cfg, g('a', { ex: 'one' }))).toBeNull();
    expect(goalStepLine(cfg, g('a'))).toBeNull();
    expect(goalStepLine(cfgWith({ pist: { n: 'P', prog, progAt: 3 } }), g('a', { ex: 'pist' }))?.name).toBe('Pistol'); // moved on the Board
  });
});

describe('noteParts', () => {
  it('finds links and leaves trailing punctuation outside', () => {
    expect(noteParts('see https://a.com/x, then go')).toEqual([{ text: 'see ' }, { text: 'https://a.com/x', url: 'https://a.com/x' }, { text: ', then go' }]);
    expect(noteParts('plain')).toEqual([{ text: 'plain' }]);
    expect(noteParts('javascript:alert(1)')).toEqual([{ text: 'javascript:alert(1)' }]);
  });
});

describe('cleanGoalList', () => {
  it('drops bad rows, trims, caps and removes bad dates', () => {
    const out = cleanGoalList([
      { id: 'a', t: '  Pull-up ', note: ' n ', by: '2026-12-31', ex: 'pu', done: '2026-13-01' },
      { id: 'a', t: 'dup' }, { id: '', t: 'no id' }, { id: 'b', t: '   ' }, { id: 'c' }, null, 5, [],
      { id: 'd', t: 'x'.repeat(200), note: 'y'.repeat(900), by: 'soon' },
    ]);
    expect(out).toEqual([{ id: 'a', t: 'Pull-up', note: 'n', by: '2026-12-31', ex: 'pu' }, { id: 'd', t: 'x'.repeat(80), note: 'y'.repeat(500) }]);
  });
  it('keeps at most 60 and returns [] for a non-list', () => {
    expect(cleanGoalList(Array.from({ length: 80 }, (_, i) => ({ id: 'g' + i, t: 't' }))).length).toBe(60);
    expect(cleanGoalList('x')).toEqual([]);
  });
});
