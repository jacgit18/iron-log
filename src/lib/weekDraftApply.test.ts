import { describe, expect, it } from 'vitest';
import type { PlanItem } from '../types.ts';
import { dayTotals, type Plan } from './dietPlan.js';
import { applyWeekDraft, undoWeekDraft, type ApplyContext } from './weekDraftApply.js';
import type { WeekDraftItem } from '../shared/weekDraft.js';

const TODAY = '2026-12-30';
const ctx: ApplyContext = { today: TODAY, recipeIds: new Set(['a', 'b', 'c']) };
const w = (day: string, slot: WeekDraftItem['slot'], id: string, x = 1): WeekDraftItem => ({ day, slot, id, x });
const planned = (id: string, s: PlanItem['s']): PlanItem => ({ k: 'r', id, s, p: true });

describe('applyWeekDraft', () => {
  it('adds every line as a planned item of its meal, with a portion only when it is not 1', () => {
    const r = applyWeekDraft({}, [w(TODAY, 'lunch', 'a'), w(TODAY, 'dinner', 'b', 1.5)], ctx);
    expect(r.ok && r.plan).toEqual({ [TODAY]: [{ k: 'r', id: 'a', s: 'lunch', p: true }, { k: 'r', id: 'b', x: 1.5, s: 'dinner', p: true }] });
  });
  it('does not change the plan it was given, and never overwrites, moves or removes a stored item', () => {
    const plan: Plan = { [TODAY]: [planned('c', 'lunch')] };
    const before = JSON.stringify(plan);
    const r = applyWeekDraft(plan, [w(TODAY, 'lunch', 'a'), w(TODAY, 'dinner', 'a')], ctx);
    expect(JSON.stringify(plan)).toBe(before);
    expect(r.ok && r.plan[TODAY]).toEqual([planned('c', 'lunch'), { k: 'r', id: 'a', s: 'dinner', p: true }]);
    expect(r.ok && r.skipped).toEqual([{ day: TODAY, slot: 'lunch', why: 'filled' }]);
  });
  it('fails whole, changing nothing, when a day now holds 8 planned things', () => {
    const plan: Plan = { '2026-12-31': Array.from({ length: 8 }, (_, i) => planned(`p${i}`, 'snack')) };
    const r = applyWeekDraft(plan, [w(TODAY, 'lunch', 'a'), w('2026-12-31', 'dinner', 'b')], ctx);
    expect(r).toEqual({ ok: false, error: 'Thursday now holds 8 planned things. Nothing was added.' });
  });
  it('skips and lists a past day, a deleted recipe and a fifth day of one recipe', () => {
    const days = ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'];
    const r = applyWeekDraft({}, [w('2026-12-29', 'lunch', 'a'), w(TODAY, 'lunch', 'gone'), ...days.map(d => w(d, 'dinner', 'a'))], ctx);
    expect(r.ok && r.added).toHaveLength(4);
    expect(r.ok && r.skipped.map(s => s.why)).toEqual(['filled', 'filled', 'repeat']);
  });
  it('fails when nothing could be added, and for an empty or oversize draft', () => {
    expect(applyWeekDraft({}, [], ctx).ok).toBe(false);
    expect(applyWeekDraft({}, [w(TODAY, 'lunch', 'gone')], ctx).ok).toBe(false);
    expect(applyWeekDraft({}, Array.from({ length: 29 }, () => w(TODAY, 'lunch', 'a')), ctx).ok).toBe(false);
  });
  it('treats a recipe already available in that meal as skipped, not an error', () => {
    const plan: Plan = { [TODAY]: [{ k: 'r', id: 'a', s: 'lunch' }] };
    const r = applyWeekDraft(plan, [w(TODAY, 'lunch', 'a'), w(TODAY, 'dinner', 'a')], ctx);
    expect(r.ok && r.added.map(a => a.item.s)).toEqual(['dinner']);
    expect(r.ok && r.skipped).toEqual([{ day: TODAY, slot: 'lunch', why: 'filled' }]);
  });
  it('does not mark a listed daily snack or a drink as planned, and does not count it towards 8', () => {
    const r = applyWeekDraft({ [TODAY]: Array.from({ length: 8 }, (_, i) => planned(`p${i}`, 'snack')) }, [w(TODAY, 'breakfast', 'a')], { ...ctx, drinks: new Set(['a']) });
    expect(r.ok && r.plan[TODAY]!.at(-1)).toEqual({ k: 'r', id: 'a', s: 'breakfast' });
  });
});

describe('undoWeekDraft', () => {
  it('removes exactly what Add to plan put there, leaving what the person planned and later edits', () => {
    const start: Plan = { [TODAY]: [planned('c', 'lunch')] };
    const r = applyWeekDraft(start, [w(TODAY, 'dinner', 'a'), w('2026-12-31', 'lunch', 'b')], ctx);
    if (!r.ok) throw new Error('apply');
    const later: Plan = { ...r.plan, '2027-01-02': [planned('c', 'dinner')] }; // another edit after
    const u = undoWeekDraft(later, r.added);
    expect(u.removed).toBe(2);
    expect(u.plan).toEqual({ [TODAY]: [planned('c', 'lunch')], '2027-01-02': [planned('c', 'dinner')] });
  });
  it('leaves an item that was eaten since, and one already gone', () => {
    const r = applyWeekDraft({}, [w(TODAY, 'dinner', 'a'), w('2026-12-31', 'lunch', 'b')], ctx);
    if (!r.ok) throw new Error('apply');
    const edited: Plan = { [TODAY]: [{ ...r.plan[TODAY]![0]!, e: ['x1'] }] }; // the second day was removed by hand
    const u = undoWeekDraft(edited, r.added);
    expect(u.removed).toBe(0);
    expect(u.plan).toEqual(edited);
  });
});

describe('totals', () => {
  it('a planned day totals what the board adds up for the resulting plan, with the draft items counted at their portions', () => {
    const recipes = [{ id: 'a', n: 'A', kcal: 600, p: 40 }, { id: 'b', n: 'B', kcal: 400, p: 30 }] as never[];
    const r = applyWeekDraft({}, [w(TODAY, 'lunch', 'a', 1.5), w(TODAY, 'dinner', 'b')], { ...ctx, recipeIds: new Set(['a', 'b']) });
    if (!r.ok) throw new Error('apply');
    expect(dayTotals(r.plan[TODAY]!, recipes, [])).toEqual({ kcal: 1300, protein: 90, without: 0 });
  });
});
