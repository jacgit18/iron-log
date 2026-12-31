import { describe, expect, it } from 'vitest';
import type { PlanItem } from '../types.ts';
import { cleanWeekDraft, MAX_WEEK_ITEMS, readWeekEvent, slotHeld } from './weekDraft.js';

const TODAY = '2026-12-30';
const shown = new Set(['a', 'b', 'c', 'd', 'e', 'f']);
const L = (day: string, slot: string, food_id: string, portion = 1) => ({ day, slot, food_id, portion });
const planned = (id: string, s: PlanItem['s']): PlanItem => ({ k: 'r', id, s, p: true });

describe('cleanWeekDraft', () => {
  it('keeps shown ids on days from today to 13 days ahead, in the four meals, and rounds portions to halves between 0.5 and 10', () => {
    const { event, dropped } = cleanWeekDraft({ items: [L(TODAY, 'lunch', 'a', 1.26), L('2027-01-12', 'dinner', 'b', 40), L('2027-01-13', 'dinner', 'b'), L('2026-12-29', 'lunch', 'a'), L(TODAY, 'brunch', 'a'), L(TODAY, 'dinner', 'zzz'), L(TODAY, 'snack', 'a', 0.1)] }, shown, TODAY);
    expect(event?.items).toEqual([{ day: TODAY, slot: 'lunch', id: 'a', x: 1.5 }, { day: '2027-01-12', slot: 'dinner', id: 'b', x: 10 }, { day: TODAY, slot: 'snack', id: 'a', x: 0.5 }]);
    expect(dropped).toBe(4); // day 14, yesterday, unknown meal, unknown id
  });
  it('makes no card when nothing is usable, and counts the lines', () => {
    expect(cleanWeekDraft({ items: [L(TODAY, 'lunch', 'nope')] }, shown, TODAY)).toEqual({ event: null, dropped: 1 });
    expect(cleanWeekDraft(null, shown, TODAY)).toEqual({ event: null, dropped: 0 });
    expect(cleanWeekDraft({ items: 'x' }, shown, TODAY).event).toBeNull();
  });
  it('keeps one item for a meal of a day', () => {
    const { event } = cleanWeekDraft({ items: [L(TODAY, 'lunch', 'a'), L(TODAY, 'lunch', 'b')] }, shown, TODAY);
    expect(event?.items.map(i => i.id)).toEqual(['a']);
    expect(event?.skipped).toEqual([{ day: TODAY, slot: 'lunch', why: 'filled' }]);
  });
  it('never fills a meal the stored plan already holds (planned or eaten), but an available item leaves it free', () => {
    const plan = { [TODAY]: [planned('x', 'lunch'), { k: 'r', id: 'y', s: 'dinner', e: ['e1'] } as PlanItem, { k: 'r', id: 'z', s: 'snack' } as PlanItem] };
    const { event } = cleanWeekDraft({ items: [L(TODAY, 'lunch', 'a'), L(TODAY, 'dinner', 'a'), L(TODAY, 'snack', 'a'), L(TODAY, 'breakfast', 'b')] }, shown, TODAY, { plan });
    expect(event?.items.map(i => i.slot)).toEqual(['snack', 'breakfast']);
    expect(event?.skipped.map(s => s.slot)).toEqual(['lunch', 'dinner']);
    expect(slotHeld(plan[TODAY], 'snack')).toBe(false);
  });
  it('skips a day that already holds 8 planned things, counting what the draft adds to it', () => {
    const seven = Array.from({ length: 7 }, (_, i) => planned(`p${i}`, 'snack'));
    const { event } = cleanWeekDraft({ items: [L(TODAY, 'lunch', 'a'), L(TODAY, 'dinner', 'b')] }, shown, TODAY, { plan: { [TODAY]: seven } });
    expect(event?.items).toHaveLength(1);
    expect(event?.skipped).toEqual([{ day: TODAY, slot: 'dinner', why: 'full' }]);
  });
  it('never counts a drink towards a day\'s 8, as Add to plan does', () => {
    const eight = Array.from({ length: 8 }, (_, i) => planned(`p${i}`, 'snack'));
    const { event } = cleanWeekDraft({ items: [L(TODAY, 'lunch', 'a'), L(TODAY, 'dinner', 'b')] }, shown, TODAY, { plan: { [TODAY]: eight }, drinks: new Set(['a']) });
    expect(event?.items.map(i => i.id)).toEqual(['a']); // a full day still takes the drink, which counts for nothing; b is full
    expect(event?.skipped).toEqual([{ day: TODAY, slot: 'dinner', why: 'full' }]);
    const seven = cleanWeekDraft({ items: [L(TODAY, 'lunch', 'a'), L(TODAY, 'dinner', 'b')] }, shown, TODAY, { plan: { [TODAY]: eight.slice(0, 7) }, drinks: new Set(['a']) });
    expect(seven.event?.items).toHaveLength(2); // 7 + a drink + 1 food is 8: only a drink that counts for nothing leaves room for b
    expect(seven.event?.skipped).toEqual([]);
    const counted = cleanWeekDraft({ items: [L(TODAY, 'lunch', 'a'), L(TODAY, 'dinner', 'b')] }, shown, TODAY, { plan: { [TODAY]: eight.slice(0, 7) } });
    expect(counted.event?.skipped).toEqual([{ day: TODAY, slot: 'dinner', why: 'full' }]); // the same draft with no drinks known is the old count
  });
  it('never counts a listed daily snack towards a day\'s 8, and counts an unlisted snack', () => {
    const seven = Array.from({ length: 7 }, (_, i) => planned(`p${i}`, 'dinner'));
    const items = [L(TODAY, 'snack', 'a'), L(TODAY, 'lunch', 'b')];
    const listed = cleanWeekDraft({ items }, shown, TODAY, { plan: { [TODAY]: seven }, snacks: [{ id: 'a' }] });
    expect(listed.event?.items.map(i => i.id)).toEqual(['a', 'b']); // a is a daily snack: 7 + 0 + 1 is 8
    expect(listed.event?.skipped).toEqual([]);
    const unlisted = cleanWeekDraft({ items }, shown, TODAY, { plan: { [TODAY]: seven } });
    expect(unlisted.event?.skipped).toEqual([{ day: TODAY, slot: 'lunch', why: 'full' }]); // a counts, so b is the ninth
  });
  it('lets one recipe be on 4 days and skips a fifth, but not a second meal on a day it is already on', () => {
    const days = ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'];
    const { event } = cleanWeekDraft({ items: [...days.map(d => L(d, 'dinner', 'a')), L(days[0]!, 'lunch', 'a')] }, shown, TODAY);
    expect(event?.items.filter(i => i.id === 'a').map(i => i.day)).toEqual([...days.slice(0, 4), days[0]]);
    expect(event?.skipped).toEqual([{ day: days[4], slot: 'dinner', why: 'repeat' }]);
  });
  it('holds the draft to 28 lines', () => {
    const many = Array.from({ length: 40 }, (_, i) => L(`2027-01-${String(1 + (i % 12)).padStart(2, '0')}`, ['breakfast', 'lunch', 'dinner', 'snack'][i % 4]!, ['a', 'b', 'c', 'd', 'e', 'f'][i % 6]!));
    const { event, dropped } = cleanWeekDraft({ items: many }, shown, TODAY);
    expect((event?.items.length ?? 0) + (event?.skipped.length ?? 0)).toBeLessThanOrEqual(MAX_WEEK_ITEMS);
    expect(dropped).toBe(40 - (event?.items.length ?? 0) - (event?.skipped.length ?? 0));
  });
  it('cleans the name and the not-saved list', () => {
    const { event } = cleanWeekDraft({ items: [L(TODAY, 'lunch', 'a')], name: '  Batch\nweek  ', notSaved: ['miso', 3, ' tofu  stir ', '', 'a', 'b', 'c', 'd', 'e'] }, shown, TODAY);
    expect(event?.name).toBe('Batch week');
    expect(event?.notSaved).toEqual(['miso', 'tofu stir', 'a', 'b', 'c', 'd']);
  });
  it('carries no number about a food', () => {
    const { event } = cleanWeekDraft({ items: [{ ...L(TODAY, 'lunch', 'a'), kcal: 900, protein: 50 }], kcal: 2000 }, shown, TODAY);
    expect(JSON.stringify(event)).not.toMatch(/kcal|protein|900|2000/);
  });
});

describe('readWeekEvent', () => {
  const good = { items: [{ day: TODAY, slot: 'lunch', id: 'a', x: 1 }], notSaved: ['x'], skipped: [{ day: TODAY, slot: 'dinner', why: 'full' }, { day: 'bad', slot: 'dinner', why: 'full' }] };
  it('reads a good event back and drops a bad skipped line', () => {
    expect(readWeekEvent(good)).toEqual({ items: good.items, notSaved: ['x'], skipped: [good.skipped[0]] });
  });
  it('refuses anything else', () => {
    expect(readWeekEvent(null)).toBeNull();
    expect(readWeekEvent({ ...good, items: [] })).toBeNull();
    expect(readWeekEvent({ ...good, items: [{ day: TODAY, slot: 'lunch', id: 'a', x: 11 }] })).toBeNull();
    expect(readWeekEvent({ ...good, items: [{ day: '2026-02-31', slot: 'lunch', id: 'a', x: 1 }] })).toBeNull();
  });
});
