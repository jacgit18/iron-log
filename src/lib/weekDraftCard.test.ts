import { describe, expect, it } from 'vitest';
import type { Recipe } from '../types.ts';
import { dayTotals } from './dietPlan.js';
import { applyWeekDraft } from './weekDraftApply.js';
import { skipText, weekCardDays } from './weekDraftCard.js';

const TODAY = '2026-09-24';
const recipes = [{ id: 'a', n: 'Bowl', kcal: 600, p: 40, unit: 'bowl' }, { id: 'b', n: 'Chili', kcal: 400, p: 30 }, { id: 'c', n: 'Bare' }] as unknown as Recipe[];
const event = { items: [{ day: '2026-09-25', slot: 'dinner' as const, id: 'b', x: 1.5 }, { day: '2026-09-25', slot: 'lunch' as const, id: 'a', x: 1 }], notSaved: [], skipped: [] };

describe('weekCardDays', () => {
  it('orders a day by meal, names the recipes and says the portion in the recipe\'s unit', () => {
    const [d] = weekCardDays(event, recipes, {});
    expect(d!.rows).toEqual([{ slot: 'Lunch', name: 'Bowl', portion: '1 bowl', gone: false }, { slot: 'Dinner', name: 'Chili', portion: '1.5 portions', gone: false }]);
    expect(d!.label).toBe('Fri, Sep 25');
  });
  it('shows the day total the board shows once the draft is added, counting what is already planned', () => {
    const plan = { '2026-09-25': [{ k: 'r' as const, id: 'c', s: 'snack' as const, p: true as const }, { k: 'r' as const, id: 'a', s: 'breakfast' as const, p: true as const }] };
    const [d] = weekCardDays(event, recipes, plan);
    const after = applyWeekDraft(plan, event.items, { today: TODAY, recipeIds: new Set(['a', 'b', 'c']) });
    if (!after.ok) throw new Error('apply');
    const board = dayTotals(after.plan['2026-09-25']!, recipes, []);
    expect(d!.totals).toBe(`${board.kcal.toLocaleString('en-US')} kcal · ${board.protein} g protein · 1 without calories`);
  });
  it('marks a removed recipe', () => {
    expect(weekCardDays({ ...event, items: [{ day: '2026-09-25', slot: 'lunch', id: 'zz', x: 1 }] }, recipes, {})[0]!.rows[0]).toMatchObject({ name: 'Removed', gone: true });
  });
});
describe('skipText', () => {
  it('says each reason in plain words', () => {
    expect(skipText({ day: '2026-09-25', slot: 'lunch', why: 'filled' })).toBe('Fri, Sep 25 lunch: already planned');
    expect(skipText({ day: '2026-09-25', slot: 'lunch', why: 'full' })).toContain('8 planned things');
    expect(skipText({ day: '2026-09-25', slot: 'lunch', why: 'repeat' })).toContain('at most 4 days');
  });
});
