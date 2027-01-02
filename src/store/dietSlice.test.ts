import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearStorage } from '../test/browserStubs.js';
import { effectivePlan } from '../lib/dailySnacks.js';
import { handyOn } from '../lib/repeats.js';
import { shiftDay } from '../lib/dietLog.js';
import { MAX_DAY_ITEMS, MAX_DIET_PER_DAY } from '../shared/diet.js';
import { ymd } from '../shared/dates.js';

// Your food log and typed targets (ADR 086): added, fixed, removed with Undo, capped per day, and carried through the data file.
let useAppStore: typeof import('./useAppStore.js').useAppStore;
const st = () => useAppStore.getState();
beforeAll(async () => { ({ useAppStore } = await import('./useAppStore.js')); await st().init(); });
beforeEach(() => { clearStorage(); useAppStore.setState({ diet: [], removed: null }); st().mutateCfg(c => { delete c.diet; }); });

const day = '2026-10-29';
const rice = { d: day, n: 'Rice', kcal: 200, p: 4 };

describe('a diet key this build does not know (ADR 122)', () => {
  it('survives the writers that rebuild cfg.diet', () => {
    st().mutateCfg(c => { c.diet = { kcal: 3000, future: { on: true } } as never; });
    st().saveDailySnacks([{ id: 'yog' }]);
    expect(st().cfg.diet).toMatchObject({ kcal: 3000, snacks: [{ id: 'yog' }], future: { on: true } });
  });
});

describe('addDietEntry', () => {
  it('adds an entry with an id and keeps the numbers', () => {
    const r = st().addDietEntry(rice);
    expect(r.error).toBeNull();
    expect(st().diet).toEqual([{ id: r.id, ...rice }]);
  });
  it('refuses bad numbers or a blank name and changes nothing', () => {
    expect(st().addDietEntry({ ...rice, kcal: 0 }).error).toMatch(/calories/);
    expect(st().addDietEntry({ ...rice, n: ' ' }).error).toMatch(/name/);
    expect(st().addDietEntry({ ...rice, p: NaN }).error).toBeTruthy();
    expect(st().diet).toEqual([]);
  });
  it('refuses a day too far back to keep, saying so', () => {
    const r = st().addDietEntry({ ...rice, d: '2020-01-01' });
    expect(r.id).toBeNull(); expect(r.error).toMatch(/400 days/);
    expect(st().diet).toEqual([]);
  });
  it('refuses the 21st entry of a day but not of another day', () => {
    for (let i = 0; i < MAX_DIET_PER_DAY; i++) expect(st().addDietEntry(rice).error).toBeNull();
    expect(st().addDietEntry(rice).error).toBe('You can log 20 things a day.');
    expect(st().addDietEntry({ ...rice, d: '2026-10-28' }).error).toBeNull();
  });
});

describe('the hour of an entry', () => {
  it('is stamped on an entry for today and left off one for another day', () => {
    const today = ymd(new Date());
    const before = new Date().getHours();
    const a = st().addDietEntry({ ...rice, d: today }), b = st().addDietEntry(rice);
    expect([before, new Date().getHours()]).toContain(st().diet.find(e => e.id === a.id)!.t); // the hour may turn while the test runs
    expect(st().diet.find(e => e.id === b.id)!.t).toBeUndefined();
  });
  it('survives an edit', () => {
    const today = ymd(new Date());
    const id = st().addDietEntry({ ...rice, d: today }).id!;
    const t = st().diet[0]!.t;
    expect(t).toBeDefined();
    st().updateDietEntry(id, { kcal: 250 });
    expect(st().diet[0]!.t).toBe(t);
  });
});

describe('carbs and fat', () => {
  it('adds an entry with carbs and fat, and one without', () => {
    st().addDietEntry({ ...rice, c: 44, f: 0.5 }); st().addDietEntry({ ...rice, n: 'Toast' });
    expect(st().diet[0]).toMatchObject({ c: 44, f: 0.5 });
    expect(st().diet[1]).not.toHaveProperty('c');
  });
  it('an edit can set and clear them', () => {
    const id = st().addDietEntry(rice).id!;
    expect(st().updateDietEntry(id, { c: 30, f: 5 })).toBeNull();
    expect(st().diet[0]).toMatchObject({ c: 30, f: 5 });
    expect(st().updateDietEntry(id, { c: null })).toBeNull();
    expect(st().diet[0]).not.toHaveProperty('c');
    expect(st().diet[0]).toMatchObject({ f: 5 });
  });
  it('typed targets can include carbs and fat, and clear one at a time', () => {
    expect(st().setDietTarget('carbs', 400)).toBeNull(); expect(st().setDietTarget('fat', 80)).toBeNull();
    expect(st().cfg.diet).toEqual({ carbs: 400, fat: 80 });
    expect(st().setDietTarget('fat', 5)).toMatch(/Fat/);
    st().setDietTarget('carbs', null);
    expect(st().cfg.diet).toEqual({ fat: 80 });
  });
});

describe('setDietPortion (Less and More)', () => {
  it('scales the entry\'s own numbers and records the count', () => {
    const { id } = st().addDietEntry({ ...rice, c: 40, f: 2, x: 2, micro: { calcium: 100 } });
    expect(st().setDietPortion(id!, 3)).toBeNull();
    expect(st().diet[0]).toMatchObject({ kcal: 300, p: 6, c: 60, f: 3, x: 3, micro: { calcium: 150 } });
  });
  it('an entry with no count reads as 1', () => {
    const { id } = st().addDietEntry(rice);
    st().setDietPortion(id!, 1.5);
    expect(st().diet[0]).toMatchObject({ kcal: 300, p: 6, x: 1.5 });
  });
  it('the same count writes nothing', () => {
    const { id } = st().addDietEntry({ ...rice, x: 2 });
    const before = st().diet;
    expect(st().setDietPortion(id!, 2)).toBeNull();
    expect(st().setDietPortion(id!, 2.001)).toBeNull();
    expect(st().diet).toBe(before);
    const { id: id2 } = st().addDietEntry(rice); const b2 = st().diet;
    expect(st().setDietPortion(id2!, 1)).toBeNull(); // no count reads as 1
    expect(st().diet).toBe(b2);
  });
  it('Less works on an entry above the food\'s limit; More does not', () => {
    const { id } = st().addDietEntry({ ...rice, kcal: 1200, x: 8 });
    expect(st().setDietPortion(id!, 8.5, 5)).toMatch(/range/);
    expect(st().setDietPortion(id!, 7.5, 5)).toBeNull();
    expect(st().diet[0]).toMatchObject({ kcal: 1125, x: 7.5 });
  });
  it('Less then More keeps amounts and lands on a count the cleaner accepts', () => {
    const { id } = st().addDietEntry({ ...rice, kcal: 300, x: 3, micro: { calcium: 100 } });
    st().setDietPortion(id!, 1.333);
    expect(st().diet[0]).toMatchObject({ x: 1.33 });
    st().setDietPortion(id!, 2.5);
    st().setDietPortion(id!, 3);
    expect(st().diet[0]).toMatchObject({ x: 3, micro: { calcium: 100 } });
  });
  it('refuses a gone entry, half a portion down, the limit and 9,999 kcal; changes nothing', () => {
    const { id } = st().addDietEntry({ ...rice, kcal: 4000 });
    expect(st().setDietPortion('nope', 2)).toMatch(/gone/);
    expect(st().setDietPortion(id!, 0.25)).toMatch(/range/);
    expect(st().setDietPortion(id!, 3)).toMatch(/range/);
    expect(st().setDietPortion(id!, 2, 1.5)).toMatch(/range/);
    expect(st().diet[0]).toEqual({ id, d: day, n: 'Rice', kcal: 4000, p: 4 });
  });
});

describe('the stored portion x (brief portion-scaled-micros)', () => {
  it('is kept on an entry, and updated with an explicit micro: a portion change never drops amounts', () => {
    const { id } = st().addDietEntry({ ...rice, x: 1, micro: { calcium: 100 } });
    expect(st().diet[0]).toMatchObject({ x: 1, micro: { calcium: 100 } });
    expect(st().updateDietEntry(id!, { kcal: 400, p: 8, micro: { calcium: 200 }, x: 2 })).toBeNull();
    expect(st().diet[0]).toMatchObject({ kcal: 400, x: 2, micro: { calcium: 200 } });
  });
  it('changed calories with no micro in the patch still drop the amounts (the old rule), x stays', () => {
    const { id } = st().addDietEntry({ ...rice, x: 2, micro: { calcium: 100 } });
    st().updateDietEntry(id!, { kcal: 250 });
    expect(st().diet[0]).toMatchObject({ x: 2 }); expect(st().diet[0]!.micro).toBeUndefined();
  });
  it('a hand edit of the vitamins clears the estimated mark; so do changed calories that drop them (PR 1009 review)', () => {
    const { id } = st().addDietEntry({ ...rice, micro: { calcium: 100 } });
    useAppStore.setState({ diet: st().diet.map(e => ({ ...e, est: true as const })) }); // an entry eaten from an estimated recipe
    expect(st().diet[0]).toMatchObject({ est: true });
    st().updateDietEntry(id!, { p: 9 }); // not a vitamin edit: the mark stays
    expect(st().diet[0]).toMatchObject({ est: true });
    st().updateDietEntry(id!, { micro: { calcium: 150 } });
    expect(st().diet[0]!.est).toBeUndefined();
    useAppStore.setState({ diet: st().diet.map(e => ({ ...e, est: true as const })) });
    st().updateDietEntry(id!, { n: 'Rice again', micro: { calcium: 150 } }); // same amounts sent again by the row sheet: the mark stays (review finding 8)
    expect(st().diet[0]).toMatchObject({ est: true });
    st().updateDietEntry(id!, { micro: { calcium: 151 } });
    expect(st().diet[0]!.est).toBeUndefined();
    const b = st().addDietEntry({ ...rice, micro: { calcium: 100 } }).id!;
    useAppStore.setState({ diet: st().diet.map(e => (e.id === b ? { ...e, est: true as const } : e)) });
    st().updateDietEntry(b, { kcal: 250 });
    expect(st().diet.find(e => e.id === b)!.est).toBeUndefined();
  });
  it('setRecipeMicro writes amounts to a recipe with none and never overwrites', () => {
    useAppStore.setState({ recipes: [{ id: 'r1', n: 'Oats', cat: 'meal', ing: [{ n: 'oats' }], steps: [] }, { id: 'r2', n: 'Eggs', cat: 'meal', ing: [{ n: 'egg' }], steps: [], micro: { iron: 1 } }] as never });
    expect(st().setRecipeMicro('r1', { calcium: 120 })).toBeNull();
    expect(st().recipes.find(r => r.id === 'r1')?.micro).toEqual({ calcium: 120 });
    expect(st().setRecipeMicro('r1', { calcium: 999 })).toMatch(/already/);
    expect(st().setRecipeMicro('r2', { calcium: 5 })).toMatch(/already/);
    expect(st().recipes.find(r => r.id === 'r2')?.micro).toEqual({ iron: 1 });
    expect(st().setRecipeMicro('gone', { calcium: 1 })).toMatch(/gone/);
  });
});

describe('updateDietEntry and removeDietEntry', () => {
  it('fixes the numbers and keeps the day and the recipe link', () => {
    const id = st().addDietEntry({ ...rice, from: 'chili-1' }).id!;
    expect(st().updateDietEntry(id, { kcal: 250, p: 5 })).toBeNull();
    expect(st().diet[0]).toMatchObject({ id, d: day, kcal: 250, p: 5, from: 'chili-1' });
    expect(st().updateDietEntry(id, { kcal: 99999 })).toMatch(/calories/);
    expect(st().diet[0]!.kcal).toBe(250);
  });
  it('keeps a looked-up food\'s vitamins and minerals through an edit of the name, and drops them when the calories change', () => {
    const id = st().addDietEntry({ ...rice, micro: { calcium: 120, iron: 2 } }).id!;
    expect(st().updateDietEntry(id, { n: 'Brown rice' })).toBeNull();
    expect(st().diet[0]).toMatchObject({ n: 'Brown rice', micro: { calcium: 120, iron: 2 } });
    expect(st().updateDietEntry(id, { kcal: rice.kcal })).toBeNull(); // the same calories: nothing changed
    expect(st().diet[0]!.micro).toEqual({ calcium: 120, iron: 2 });
    expect(st().updateDietEntry(id, { kcal: rice.kcal + 50 })).toBeNull();
    expect('micro' in st().diet[0]!).toBe(false);
  });
  it('takes an explicit micro from the typed rows: it replaces the amounts even when calories change, and null clears them (brief type-food-amounts)', () => {
    const id = st().addDietEntry({ ...rice, micro: { calcium: 120, iron: 2 } }).id!;
    expect(st().updateDietEntry(id, { kcal: rice.kcal + 50, micro: { zinc: 1.5 } })).toBeNull();
    expect(st().diet[0]).toMatchObject({ kcal: rice.kcal + 50, micro: { zinc: 1.5 } });
    expect(st().updateDietEntry(id, { micro: null })).toBeNull();
    expect('micro' in st().diet[0]!).toBe(false);
    expect(st().updateDietEntry(id, { micro: { iron: 99999 } })).toBeNull(); // over the cap: cleaned away, the entry still saves
    expect('micro' in st().diet[0]!).toBe(false);
  });
  it('removes with an Undo that puts the entry back in place', () => {
    const a = st().addDietEntry(rice).id!; const b = st().addDietEntry({ ...rice, n: 'Toast' }).id!;
    st().removeDietEntry(a);
    expect(st().diet.map(e => e.id)).toEqual([b]);
    expect(st().removed?.scope).toBe('diet');
    st().undoRemoved();
    expect(st().diet.map(e => e.id)).toEqual([a, b]);
  });
  it('removes quietly when asked (the log control undo)', () => {
    const id = st().addDietEntry(rice).id!;
    st().removeDietEntry(id, false);
    expect(st().diet).toEqual([]);
    expect(st().removed).toBeNull();
  });
});

describe('setDietTarget', () => {
  it('stores only what you typed, clears with null, and drops the key when empty', () => {
    expect(st().setDietTarget('kcal', 3000)).toBeNull();
    expect(st().cfg.diet).toEqual({ kcal: 3000 });
    expect(st().setDietTarget('protein', 180)).toBeNull();
    expect(st().cfg.diet).toEqual({ kcal: 3000, protein: 180 });
    st().setDietTarget('kcal', null); st().setDietTarget('protein', null);
    expect(st().cfg).not.toHaveProperty('diet');
  });
  it('refuses a number out of range', () => {
    expect(st().setDietTarget('kcal', 100)).toMatch(/Calories/);
    expect(st().setDietTarget('protein', 5)).toMatch(/Protein/);
    expect(st().cfg).not.toHaveProperty('diet');
  });
});

describe('setDietPace', () => {
  it('stores a preset, Custom with its rate, and goes back to the default with null', () => {
    expect(st().setDietPace('fast')).toBeNull();
    expect(st().cfg.diet).toEqual({ pace: 'fast' });
    expect(st().setDietPace('custom', 0.8)).toBeNull();
    expect(st().cfg.diet).toEqual({ pace: 'custom', rate: 0.8 });
    expect(st().setDietPace('slow')).toBeNull();
    expect(st().cfg.diet).toEqual({ pace: 'slow' }); // the Custom rate does not linger
    st().setDietPace(null);
    expect(st().cfg).not.toHaveProperty('diet');
  });
  it('refuses a Custom rate out of range or missing, and keeps the typed targets when the pace changes', () => {
    expect(st().setDietPace('custom', 9)).toMatch(/Pace/);
    expect(st().setDietPace('custom')).toMatch(/Pace/);
    expect(st().cfg).not.toHaveProperty('diet');
    st().setDietTarget('kcal', 3000); st().setDietPace('steady');
    expect(st().cfg.diet).toEqual({ kcal: 3000, pace: 'steady' });
    st().setDietTarget('kcal', null);
    expect(st().cfg.diet).toEqual({ pace: 'steady' }); // clearing the typed numbers keeps the pace
  });
});

describe('the data file', () => {
  it('carries the log and the targets out and back in', async () => {
    const { buildDataFile, parseDataFile } = await import('../lib/export.js');
    st().addDietEntry(rice); st().setDietTarget('kcal', 3000);
    const text = JSON.stringify(buildDataFile(st().snapshot(), {}));
    const back = parseDataFile(text);
    expect(back.diet).toEqual(st().diet);
    expect(back.config.diet).toEqual({ kcal: 3000 });
  });
  it('leaves the log out of the file when there is none', async () => {
    const { buildDataFile } = await import('../lib/export.js');
    expect(buildDataFile(st().snapshot(), {})).not.toHaveProperty('diet');
  });
});

// The old saved-meals list (cfg.diet.meals) still exists until a later PR removes it; these tests seed it directly, since Save meal now makes a Recipes meal.
const oldMeal = (name: string, entryIds: string[]) => {
  const meals = st().cfg.diet?.meals ?? [];
  const items = st().diet.filter(e => entryIds.includes(e.id)).map(e => ({ n: e.n, kcal: e.kcal, p: e.p, ...(e.from ? { from: e.from } : {}) }));
  st().mutateCfg(c => { c.diet = { ...(c.diet || {}), meals: [...meals, { id: `m${meals.length + 1}`, n: name, items }] }; });
};

describe('Save meal makes a Recipes meal', () => {
  const log = (n: string, kcal = 100) => st().addDietEntry({ d: day, n, kcal, p: 5 }).id!;
  beforeEach(async () => { const { normGrocery } = await import('../lib/grocery.js'); useAppStore.setState({ grocery: normGrocery(null), groceryMonths: {}, recipes: [] }); });
  it('saves the ticked entries as a meal recipe with their totals, and leaves the old list alone', () => {
    const a = log('Oats', 350), b = log('Banana', 100); log('Skipped');
    expect(st().saveDietMeal('Breakfast', [a, b])).toBeNull();
    expect(st().recipes).toHaveLength(1);
    expect(st().recipes[0]).toMatchObject({ n: 'Breakfast', cat: 'other', kcal: 450, p: 10 });
    expect(st().recipes[0]!.ing.map(i => i.n)).toEqual(['Oats', 'Banana']);
    expect(st().cfg.diet?.meals).toBeUndefined();
  });
  it('refuses a blank name, nothing ticked and a name a recipe already has, and changes nothing', () => {
    const a = log('Oats');
    expect(st().saveDietMeal(' ', [a])).toMatch(/name/);
    expect(st().saveDietMeal('M', [])).toMatch(/Tick/);
    expect(st().saveDietMeal('Breakfast', [a])).toBeNull();
    expect(st().saveDietMeal('breakfast', [a])).toMatch(/already/);
    expect(st().recipes).toHaveLength(1);
  });
});

describe('moveSavedMeals', () => {
  const log = (n: string, kcal = 100) => st().addDietEntry({ d: day, n, kcal, p: 5 }).id!;
  beforeEach(() => { useAppStore.setState({ recipes: [], recipesLoaded: true }); });
  it('copies each saved meal into Recipes once, records it, and leaves the old list', () => {
    oldMeal('One', [log('Oats')]); oldMeal('Two', [log('Toast')]);
    expect(st().moveSavedMeals()).toBe(2);
    expect(st().recipes.map(r => r.n)).toEqual(['One', 'Two']);
    expect(Object.keys(st().cfg.diet!.mealsMoved!)).toEqual(['m1', 'm2']);
    expect(st().cfg.diet!.meals).toHaveLength(2);
    expect(st().moveSavedMeals()).toBe(0);
    expect(st().recipes).toHaveLength(2);
  });
  it('a second device with the recipes but no moved record adds no copy and writes the record back', () => {
    oldMeal('One', [log('Oats')]);
    st().moveSavedMeals();
    const recipes = st().recipes;
    st().mutateCfg(c => { delete c.diet!.mealsMoved; });
    expect(st().cfg.diet!.mealsMoved).toBeUndefined();
    expect(st().moveSavedMeals()).toBe(0);
    expect(st().recipes).toEqual(recipes);
    expect(st().cfg.diet!.mealsMoved).toEqual({ m1: recipes[0]!.id });
  });
  it('does nothing before the recipes list has been read', () => {
    oldMeal('One', [log('Oats')]);
    useAppStore.setState({ recipesLoaded: false });
    expect(st().moveSavedMeals()).toBe(0);
    expect(st().recipes).toHaveLength(0);
    expect(st().cfg.diet!.mealsMoved).toBeUndefined();
  });
  it('points a planned saved meal at the recipe it became', () => {
    const id = log('Oats'); oldMeal('One', [id]);
    st().addPlanItem(ymd(new Date()), 'm', 'm1');
    st().moveSavedMeals();
    const plan = st().cfg.diet!.plan![ymd(new Date())]!;
    expect(plan).toEqual([{ k: 'r', id: st().recipes[0]!.id }]);
  });
});

describe('saved meals', () => {
  const log = (n: string, kcal = 100) => st().addDietEntry({ d: day, n, kcal, p: 5 }).id!;
  it('targets and pace changes keep the old saved meals', () => {
    const a = log('Oats');
    oldMeal('One', [a]);
    st().setDietTarget('kcal', 3000); st().setDietPace('slow');
    expect(st().cfg.diet).toMatchObject({ kcal: 3000, pace: 'slow', meals: [{ n: 'One' }] });
    st().setDietTarget('kcal', null); st().setDietPace(null);
    expect(st().cfg.diet!.meals).toHaveLength(1);
  });
});

describe('the meal planner', () => {
  const today = ymd(new Date());
  const tomorrow = ymd(new Date(Date.now() + 864e5));
  const recipe = (id: string, n: string, extra = {}) => ({ id, n, cat: 'protein' as const, ing: [{ n: 'Chicken' }, { n: 'Rice' }], steps: [], kcal: 600, p: 40, ...extra });
  beforeEach(() => { useAppStore.setState({ recipes: [recipe('r1', 'Chili'), recipe('r2', 'Stir fry', { ing: [{ n: 'Chicken' }, { n: 'Peppers' }] })] }); });
  const meal = () => { const a = st().addDietEntry({ ...rice, d: today }).id!; oldMeal('Breakfast', [a]); return st().cfg.diet!.meals![0]!.id; };

  it('plans a recipe and a saved meal on a day, in order', () => {
    const m = meal();
    expect(st().addPlanItem(tomorrow, 'r', 'r1')).toBeNull();
    expect(st().addPlanItem(tomorrow, 'm', m)).toBeNull();
    expect(st().cfg.diet!.plan![tomorrow]).toEqual([{ k: 'r', id: 'r1', p: true }, { k: 'm', id: m, p: true }]);
  });
  it('refuses a recipe or meal that is gone, a repeat and a day outside the window', () => {
    expect(st().addPlanItem(today, 'r', 'zzz')).toMatch(/gone/);
    expect(st().addPlanItem(today, 'm', 'zzz')).toMatch(/gone/);
    st().addPlanItem(today, 'r', 'r1');
    expect(st().addPlanItem(today, 'r', 'r1')).toMatch(/already/);
    expect(st().addPlanItem('2020-01-01', 'r', 'r2')).toMatch(/52 weeks/);
  });
  it('sets a portion and removes an item; removing the last leaves no plan or diet key behind', () => {
    st().addPlanItem(today, 'r', 'r1');
    st().setPlanPortion(today, 0, 2);
    expect(st().cfg.diet!.plan![today]).toEqual([{ k: 'r', id: 'r1', x: 2, p: true }]);
    st().removePlanItem(today, 0);
    expect(st().cfg.diet).toBeUndefined();
  });
  it('targets, pace and saved meals keep the plan', () => {
    st().addPlanItem(today, 'r', 'r1');
    st().setDietTarget('kcal', 3000); st().setDietPace('slow'); meal();
    expect(st().cfg.diet).toMatchObject({ kcal: 3000, pace: 'slow', plan: { [today]: [{ k: 'r', id: 'r1' }] }, meals: [{ n: 'Breakfast' }] });
  });
  it('writing the plan drops days before today', () => {
    st().mutateCfg(c => { c.diet = { plan: { '2020-01-01': [{ k: 'r', id: 'r1' }] } }; });
    st().addPlanItem(today, 'r', 'r2');
    expect(Object.keys(st().cfg.diet!.plan!)).toEqual([today]);
  });
});

describe('planToShopping (week to Shopping)', () => {
  const today = ymd(new Date());
  const plan = (...items: { k: 'r' | 'm'; id: string; e?: string[] }[]) => st().mutateCfg(c => { c.diet = { plan: { [today]: items } }; });
  const itemNames = () => st().grocery.items.map(i => i.n).sort();
  beforeEach(async () => { const { normGrocery } = await import('../lib/grocery.js'); useAppStore.setState({ grocery: normGrocery(null), groceryMonths: {}, recipes: [] }); });

  it('adds each missing ingredient of the planned recipes once and reports the new items', () => {
    st().saveRecipe({ n: 'Pasta', cat: 'protein', ing: [{ n: 'garlic' }, { n: 'pasta' }], steps: [] });
    st().saveRecipe({ n: 'Bread', cat: 'carbs', ing: [{ n: 'garlic' }, { n: 'flour' }], steps: [] });
    const [a, b] = st().recipes;
    plan({ k: 'r', id: a!.id }, { k: 'r', id: b!.id });
    const r = st().planToShopping([today]);
    expect(itemNames()).toEqual(['flour', 'garlic', 'pasta']);
    expect(r).toMatchObject({ added: 3, recipes: 2, refused: null });
    expect(r.ids).toHaveLength(3);
  });
  it('leaves what is already on the list and adds nothing for an eaten item, a saved meal or no plan', () => {
    st().addGroceryItem({ n: 'Garlic', store: '', qty: '1', price: '', every: false });
    st().saveRecipe({ n: 'Pasta', cat: 'protein', ing: [{ n: 'garlic' }, { n: 'pasta' }], steps: [] });
    const id = st().recipes.find(r => !r.fromGroc)!.id;
    plan({ k: 'r', id, e: ['gone-entry'] }, { k: 'm', id: 'm1' });
    expect(st().planToShopping([today])).toMatchObject({ added: 1, already: 1 }); // the eaten mark points at a removed entry, so the item still counts
    plan({ k: 'm', id: 'm1' });
    expect(st().planToShopping([today])).toMatchObject({ added: 0, recipes: 0, ids: [] });
    expect(st().planToShopping([])).toMatchObject({ added: 0, recipes: 0 });
  });
  it('adds the missing ingredients of listed daily snacks once, not those skipped today, and counts match', () => {
    st().saveRecipe({ n: 'Yogurt bowl', cat: 'carbs', ing: [{ n: 'yogurt' }, { n: 'honey' }], steps: [] });
    st().saveRecipe({ n: 'Nuts', cat: 'protein', ing: [{ n: 'almonds' }, { n: 'honey' }], steps: [] });
    st().saveRecipe({ n: 'Fruit', cat: 'carbs', ing: [{ n: 'apple' }], steps: [] });
    const [a, b, c] = st().recipes;
    st().mutateCfg(cfg => { cfg.diet = { snacks: [{ id: a!.id, x: 2 }, { id: b!.id }, { id: c!.id }], snackSkips: { [today]: [c!.id] } }; });
    const tomorrow = shiftDay(today, 1);
    const r = st().planToShopping([today, tomorrow], undefined, today);
    expect(itemNames()).toEqual(['almonds', 'apple', 'honey', 'yogurt']); // Fruit is skipped today only, so tomorrow still brings its apple; honey once
    expect(r).toMatchObject({ added: 4, recipes: 3, refused: null });
    expect(st().planToShopping([today], undefined, today)).toMatchObject({ added: 0, recipes: 2 }); // a second tap adds nothing twice
  });
  it('lets Undo remove exactly the items the call created', () => {
    st().addGroceryItem({ n: 'Garlic', store: '', qty: '1', price: '', every: false });
    st().saveRecipe({ n: 'Pasta', cat: 'protein', ing: [{ n: 'garlic' }, { n: 'pasta' }], steps: [] });
    plan({ k: 'r', id: st().recipes.find(r => !r.fromGroc)!.id });
    const r = st().planToShopping([today]);
    for (const id of r.ids) st().removeGroceryItem(id, { quiet: true });
    expect(itemNames()).toEqual(['Garlic']);
    expect(st().planToShopping([today]).added).toBe(1); // a second tap adds it again
  });
});

describe('copyDietEntry (brief nutrition-move-copy-eaten)', () => {
  const today = ymd(new Date()), past = '2026-10-29';
  const eaten = () => st().addDietEntry({ d: today, n: 'Rice', kcal: 200, p: 4, micro: { calcium: 120 } }).id!;
  it('copies to an earlier day with the hour and micronutrients; the original stays', () => {
    const id = eaten(), t = st().diet[0]!.t;
    expect(typeof t).toBe('number');
    const r = st().copyDietEntry(id, past);
    expect(r.error).toBeNull();
    const c = st().diet.find(e => e.id === r.id)!;
    expect(c).toMatchObject({ d: past, n: 'Rice', kcal: 200, p: 4, t, micro: { calcium: 120 } });
    expect(st().diet.filter(e => e.d === today)).toHaveLength(1);
    expect(st().removed).toBeNull();
  });
  it('a move removes the original and Undo puts it back without leaving the copy', () => {
    const id = eaten();
    const r = st().copyDietEntry(id, past, true);
    expect(st().diet.map(e => e.id)).toEqual([r.id]);
    expect(st().removed?.verb).toBe('Moved');
    st().undoRemoved();
    expect(st().diet.map(e => e.id)).toEqual([id]);
  });
  it('a full target day or the same day refuses and changes nothing', () => {
    const id = eaten();
    for (let i = 0; i < MAX_DIET_PER_DAY; i++) st().addDietEntry({ ...rice, d: past });
    const before = st().diet.length;
    expect(st().copyDietEntry(id, past, true).error).toBe('You can log 20 things a day.');
    expect(st().copyDietEntry(id, today).error).toBe('Pick another day.');
    expect(st().diet).toHaveLength(before);
    expect(st().removed).toBeNull();
  });
});

describe('Undo of a move respects the 20 a day limit (brief nutrition-move-copy-eaten)', () => {
  it('refuses to put the original back onto a day that filled up', () => {
    const today = ymd(new Date());
    const id = st().addDietEntry({ d: today, n: 'Rice', kcal: 200, p: 4 }).id!;
    st().copyDietEntry(id, '2026-10-29', true);
    for (let i = 0; i < MAX_DIET_PER_DAY; i++) st().addDietEntry({ d: today, n: `F${i}`, kcal: 100, p: 1 });
    st().undoRemoved();
    expect(st().diet.filter(e => e.d === today)).toHaveLength(MAX_DIET_PER_DAY);
    expect(st().diet.some(e => e.n === 'Rice' && e.d === '2026-10-29')).toBe(true);
  });
});

describe('a food\'s meal follows it across days (owner, 2026-11-18)', () => {
  const d1 = ymd(new Date()), d2 = ymd(new Date(Date.now() + 864e5)), d3 = ymd(new Date(Date.now() + 2 * 864e5));
  beforeEach(() => { useAppStore.setState({ recipes: [{ id: 'cer', n: 'Cereal', cat: 'breakfast' as const, ing: [], steps: [], kcal: 120, p: 3 }] }); });
  it('moving a card to another meal on its day sets the usual meal and moves the hand-placed copies on other days', () => {
    st().addPlanItem(d1, 'r', 'cer', 'snack'); st().addPlanItem(d2, 'r', 'cer', 'lunch'); st().addPlanItem(d3, 'r', 'cer', 'dinner');
    expect(st().movePlanItem(d1, 0, d1, 'breakfast')).toBeNull();
    expect(st().recipes[0]!.meal).toBe('breakfast');
    const plan = st().cfg.diet!.plan!;
    expect([plan[d1]![0]!.s, plan[d2]![0]!.s, plan[d3]![0]!.s]).toEqual(['breakfast', 'breakfast', 'breakfast']);
  });
  it('moving a card to another day leaves the usual meal alone', () => {
    st().addPlanItem(d1, 'r', 'cer', 'snack');
    expect(st().movePlanItem(d1, 0, d2, 'lunch')).toBeNull();
    expect(st().recipes[0]!.meal).toBeUndefined();
  });
});

describe('daily snacks (brief daily-snacks)', () => {
  const today = ymd(new Date());
  const tomorrow = ymd(new Date(Date.now() + 864e5));
  const recipe = (id: string, n: string) => ({ id, n, cat: 'sides' as const, ing: [], steps: [], kcal: 120, p: 10 });
  beforeEach(() => { useAppStore.setState({ recipes: [recipe('yog', 'Yogurt'), recipe('bar', 'Bar')] }); });

  it('saves the list in cfg.diet and clears it when emptied', () => {
    st().saveDailySnacks([{ id: 'yog' }, { id: 'bar', x: 2 }]);
    expect(st().cfg.diet!.snacks).toEqual([{ id: 'yog' }, { id: 'bar', x: 2 }]);
    st().saveDailySnacks([]);
    expect(st().cfg.diet).toBeUndefined();
  });
  it('stores a shown snack as a real item of that day only, once, and returns its index', () => {
    st().saveDailySnacks([{ id: 'yog' }, { id: 'bar', x: 2 }]);
    expect(st().realizeDailySnack(today, 'bar')).toBe(0);
    expect(st().realizeDailySnack(today, 'bar')).toBe(0);
    expect(st().cfg.diet!.plan).toEqual({ [today]: [{ k: 'r', id: 'bar', x: 2, s: 'snack' }] });
  });
  it('ticks a shown snack on a day already holding 8 planned things: it is stored, survives the clean, and the ninth planned thing is still refused (brief snacks-day-cap)', () => {
    const eight = Array.from({ length: 8 }, (_, i) => ({ k: 'r' as const, id: `x${i}`, p: true as const }));
    st().mutateCfg(c => { c.diet = { snacks: [{ id: 'yog' }], plan: { [tomorrow]: eight } }; });
    expect(st().realizeDailySnack(tomorrow, 'yog')).toBe(8);
    expect(st().cfg.diet!.plan![tomorrow]).toHaveLength(9);
    st().saveDailySnacks([{ id: 'yog' }]); // any later write cleans the plan again
    expect(st().cfg.diet!.plan![tomorrow]).toHaveLength(9);
    expect(st().addPlanItem(tomorrow, 'r', 'bar')).toBeNull(); // available: the 8 only holds planned things
    expect(st().setPlanned(tomorrow, 9, true)).toMatch(/8 planned/); // the ninth planned thing is still refused
    expect(st().cfg.diet!.plan![tomorrow]![9]!.p).toBeUndefined();
  });
  it('setPlanned marks and unmarks a stored item, keeps the marker through a save, and says why a ninth is refused', () => {
    st().mutateCfg(c => { c.diet = { plan: { [tomorrow]: [{ k: 'r', id: 'a' }, { k: 'r', id: 'b', s: 'lunch' }] } }; });
    expect(st().setPlanned(tomorrow, 1, true)).toBeNull();
    expect(st().cfg.diet!.plan![tomorrow]![1]).toEqual({ k: 'r', id: 'b', s: 'lunch', p: true });
    st().saveDailySnacks([{ id: 'yog' }]); // a later write cleans the plan again
    expect(st().cfg.diet!.plan![tomorrow]![1]!.p).toBe(true);
    expect(st().setPlanned(tomorrow, 1, false)).toBeNull();
    expect(st().cfg.diet!.plan![tomorrow]![1]).toEqual({ k: 'r', id: 'b', s: 'lunch' });
    expect(st().setPlanned(tomorrow, 5, true)).toMatch(/gone/);
  });
  it('addPlateFix adds the food, marks the item it added as planned and leaves the rest alone, and says nothing', () => {
    st().mutateCfg(c => { c.diet = { plan: { [tomorrow]: [{ k: 'r', id: 'a' }] } }; });
    expect(st().addPlateFix(tomorrow, 'bar', 'lunch')).toBe('');
    const list = st().cfg.diet!.plan![tomorrow]!;
    expect(list.find(i => i.id === 'bar')).toEqual({ k: 'r', id: 'bar', s: 'lunch', p: true });
    expect(list.find(i => i.id === 'a')!.p).toBeUndefined();
  });
  it('addPlateFix on a day holding 8 planned things still adds the food, leaves it unmarked and says why; a duplicate is refused', () => {
    const eight = Array.from({ length: 8 }, (_, i) => ({ k: 'r' as const, id: `x${i}`, p: true as const }));
    st().mutateCfg(c => { c.diet = { plan: { [tomorrow]: eight } }; });
    expect(st().addPlateFix(tomorrow, 'bar', 'dinner')).toMatch(/^Added, not marked planned\. .*8 planned/);
    const list = st().cfg.diet!.plan![tomorrow]!;
    expect(list).toHaveLength(9);
    expect(list.find(i => i.id === 'bar')).toEqual({ k: 'r', id: 'bar', s: 'dinner' });
    expect(list.filter(i => i.p)).toHaveLength(8);
    expect(st().addPlateFix(tomorrow, 'bar', 'dinner')).toMatch(/already/);
    expect(st().addPlateFix(tomorrow, 'nope', 'dinner')).toMatch(/gone/);
  });
  it('moves a ticked snack to another day holding 8 planned things, in Snack or another meal', () => {
    const eight = Array.from({ length: 8 }, (_, i) => ({ k: 'r' as const, id: `x${i}` }));
    st().mutateCfg(c => { c.diet = { snacks: [{ id: 'yog' }], plan: { [today]: [{ k: 'r', id: 'yog', s: 'snack' }], [tomorrow]: eight.map(x => ({ ...x, p: true as const })) } }; });
    expect(st().movePlanItem(today, 0, tomorrow, 'lunch')).toBeNull(); // not marked planned: it is available wherever it goes
    expect(st().cfg.diet!.plan![tomorrow]).toHaveLength(9);
  });
  it('skips a snack on one day without touching the list or other days', () => {
    st().saveDailySnacks([{ id: 'yog' }]);
    st().skipDailySnack(today, 'yog');
    expect(st().cfg.diet!.snackSkips).toEqual({ [today]: ['yog'] });
    expect(st().cfg.diet!.snacks).toEqual([{ id: 'yog' }]);
  });
  it('a listed snack whose food has another usual meal is stored in that meal when ticked or changed', () => {
    st().setFoodMeal('yog', 'breakfast');
    st().saveDailySnacks([{ id: 'yog' }]);
    const i = st().realizeDailySnack(today, 'yog') as number;
    expect(st().cfg.diet!.plan![today]![i]).toEqual({ k: 'r', id: 'yog', s: 'breakfast' });
    expect(st().realizeDailySnack(today, 'yog')).toBe(i); // a second tap finds the stored one
  });
  it('moving a listed snack to Dinner shows it in Dinner on every other day too, not in Snack', () => {
    st().saveDailySnacks([{ id: 'yog' }]);
    const i = st().realizeDailySnack(today, 'yog') as number;
    expect(st().movePlanItem(today, i, today, 'dinner')).toBeNull();
    expect(st().recipes.find(r => r.id === 'yog')!.meal).toBe('dinner');
    const plan = effectivePlan(st().cfg.diet, [today, tomorrow], today, st().recipes);
    expect(plan[today]!.map(x => x.s)).toEqual(['dinner']);
    expect(plan[tomorrow]!.map(x => [x.id, x.s])).toEqual([['yog', 'dinner']]);
  });
  it('a listed snack stored in its food\'s usual meal is skipped on its day when removed or sent to another day, so it does not come back', () => {
    st().setFoodMeal('yog', 'breakfast');
    st().saveDailySnacks([{ id: 'yog' }]);
    const i = st().realizeDailySnack(today, 'yog') as number;
    st().removePlanItem(today, i);
    expect(st().cfg.diet!.snackSkips).toEqual({ [today]: ['yog'] });
    expect(effectivePlan(st().cfg.diet, [today], today, st().recipes)[today]).toBeUndefined();
    const j = st().realizeDailySnack(tomorrow, 'yog') as number;
    expect(st().movePlanItem(tomorrow, j, today, 'breakfast')).toBeNull();
    expect(st().cfg.diet!.snackSkips).toEqual({ [today]: ['yog'], [tomorrow]: ['yog'] });
  });
  it('a shown snack changed in portion or moved is stored first, at the index realizeDailySnack returns, and the other listed snack is untouched', () => {
    st().saveDailySnacks([{ id: 'yog' }, { id: 'bar' }]);
    const i = st().realizeDailySnack(today, 'bar') as number;
    st().setPlanPortion(today, i, 1.5);
    expect(st().cfg.diet!.plan![today]).toEqual([{ k: 'r', id: 'bar', x: 1.5, s: 'snack' }]);
    const j = st().realizeDailySnack(tomorrow, 'yog') as number;
    expect(st().movePlanItem(tomorrow, j, tomorrow, 'dinner')).toBeNull();
    expect(st().cfg.diet!.plan![tomorrow]).toEqual([{ k: 'r', id: 'yog', s: 'dinner' }]);
    expect(st().cfg.diet!.snacks).toEqual([{ id: 'yog' }, { id: 'bar' }]);
  });
  it('removing a snack from the list forgets its skips, so adding it back shows it again', () => {
    st().saveDailySnacks([{ id: 'yog' }, { id: 'bar' }]);
    st().skipDailySnack(today, 'yog'); st().skipDailySnack(today, 'bar');
    st().saveDailySnacks([{ id: 'bar' }]);
    expect(st().cfg.diet!.snackSkips).toEqual({ [today]: ['bar'] });
    st().saveDailySnacks([]);
    expect(st().cfg.diet).toBeUndefined();
  });
  it('removing a stored listed snack from its day skips that day, so it does not come back', () => {
    st().saveDailySnacks([{ id: 'yog' }]);
    const i = st().realizeDailySnack(today, 'yog') as number;
    st().removePlanItem(today, i);
    expect(st().cfg.diet!.plan).toBeUndefined();
    expect(st().cfg.diet!.snackSkips).toEqual({ [today]: ['yog'] });
  });
  it('moving a stored listed snack to another day skips the day it left; to another meal skips nothing', () => {
    st().saveDailySnacks([{ id: 'yog' }]);
    const i = st().realizeDailySnack(today, 'yog') as number;
    expect(st().movePlanItem(today, i, today, 'dinner')).toBeNull();
    expect(st().cfg.diet!.snackSkips).toBeUndefined();
    expect(st().movePlanItem(today, 0, today, 'snack')).toBeNull(); // back in Snack
    expect(st().movePlanItem(today, 0, tomorrow, 'snack')).toBeNull();
    expect(st().cfg.diet!.snackSkips).toEqual({ [today]: ['yog'] });
    expect(st().cfg.diet!.plan).toEqual({ [tomorrow]: [{ k: 'r', id: 'yog', s: 'snack' }] });
  });
  it('a recipe on the list and planned by hand in another meal hides the listed copy; taking the hand-planned one out or away leaves the listed snack as it was', () => {
    st().saveDailySnacks([{ id: 'yog' }]);
    st().addPlanItem(tomorrow, 'r', 'yog', 'lunch');
    expect(effectivePlan(st().cfg.diet, [tomorrow], today)[tomorrow]).toEqual([{ k: 'r', id: 'yog', s: 'lunch', p: true }]);
    st().removePlanItem(tomorrow, 0);
    expect(st().cfg.diet!.snackSkips).toBeUndefined();
    expect(effectivePlan(st().cfg.diet, [tomorrow], today)[tomorrow]).toEqual([{ k: 'r', id: 'yog', s: 'snack', v: true }]);
    st().addPlanItem(today, 'r', 'yog', 'lunch');
    expect(st().movePlanItem(today, 0, tomorrow, 'lunch')).toBeNull();
    expect(st().cfg.diet!.snackSkips).toBeUndefined();
    expect(effectivePlan(st().cfg.diet, [today], today)[today]).toEqual([{ k: 'r', id: 'yog', s: 'snack', v: true }]);
  });
  it('a snack stored for a tick that did not happen is taken back, but an eaten one stays', () => {
    st().saveDailySnacks([{ id: 'yog' }, { id: 'bar' }]);
    const a = st().realizeDailySnack(today, 'yog') as number;
    st().unstoreDailySnack(today, a);
    expect(st().cfg.diet!.plan).toBeUndefined();
    expect(st().cfg.diet!.snackSkips).toBeUndefined();
    const b = st().realizeDailySnack(today, 'bar') as number;
    st().setPlanEaten(today, b, ['e1']);
    st().unstoreDailySnack(today, b);
    expect(st().cfg.diet!.plan![today]).toHaveLength(1);
  });
  it('removing an unlisted planned item adds no skip', () => {
    st().addPlanItem(today, 'r', 'bar', 'snack');
    st().removePlanItem(today, 0);
    expect(st().cfg.diet).toBeUndefined();
  });
});

describe('copyDietEntries and copyPlanItems (brief nutrition-multi-day-picker)', () => {
  const today = ymd(new Date()), at = (n: number) => shiftDay(today, n);
  const recipe = { id: 'rc', n: 'Rice', cat: 'carbs' as const, ing: [], steps: [], kcal: 200, p: 4 };
  beforeEach(() => { useAppStore.setState({ recipes: [recipe] }); });
  const eaten = (extra = {}) => st().addDietEntry({ d: today, n: 'Rice', kcal: 200, p: 4, micro: { calcium: 120 }, ...extra }).id!;

  it('copies to several earlier days in one go; the original stays and each copy keeps the micronutrients', () => {
    const id = eaten();
    const r = st().copyDietEntries(id, [at(-1), at(-2), at(-3)]);
    expect(r.error).toBeNull();
    expect(r.message).toBe('Copied to 3 days.');
    expect(st().diet).toHaveLength(4);
    expect(st().diet.filter(e => e.d !== today).every(e => e.n === 'Rice' && e.micro?.calcium === 120)).toBe(true);
    expect(st().removed).toBeNull();
  });
  it('skips a full day, names it, and still copies the others', () => {
    const id = eaten();
    for (let i = 0; i < MAX_DIET_PER_DAY; i++) st().addDietEntry({ ...rice, d: at(-1) });
    const r = st().copyDietEntries(id, [at(-1), at(-2)]);
    expect(r.done).toEqual([at(-2)]);
    expect(r.message).toMatch(/^Copied to .*\. Skipped .*: full\.$/);
    expect(st().diet.filter(e => e.d === at(-1))).toHaveLength(MAX_DIET_PER_DAY);
  });
  it('a refused batch changes nothing', () => {
    const id = eaten();
    const before = st().diet, plan = st().cfg.diet?.plan;
    expect(st().copyDietEntries(id, [today]).error).toBeTruthy();
    expect(st().copyDietEntries('nope', [at(-1)]).error).toBe('That entry is gone.');
    expect(st().copyDietEntries(id, [at(-1), at(-2)], true).error).toBe('Move takes one day.');
    expect(st().diet).toBe(before);
    expect(st().cfg.diet?.plan).toEqual(plan);
  });
  it('a recipe-linked food goes ahead as plan cards; a one-off is skipped', () => {
    const id = eaten({ from: 'rc' }), one = eaten({ n: 'Bar' });
    const r = st().copyDietEntries(id, [at(1), at(2)]);
    expect(r.done).toEqual([at(1), at(2)]);
    expect(st().cfg.diet!.plan![at(1)]).toMatchObject([{ k: 'r', id: 'rc' }]);
    expect(st().diet).toHaveLength(2); // no log entry for a day ahead
    const o = st().copyDietEntries(one, [at(1)]);
    expect(o.error).toMatch(/^Nothing copied\. Skipped .*: one-off food\.$/);
  });
  it('a move to a day ahead refuses whole when its plan card does not fit, and Undo of a move takes the plan card away', () => {
    const id = eaten({ from: 'rc' });
    st().copyDietEntries(id, [at(1)]); // the card is now on that day
    const before = st().diet;
    const r = st().copyDietEntries(id, [at(1)], true);
    expect(r.error).toMatch(/already there/);
    expect(st().diet).toBe(before);
    expect(st().removed).toBeNull();
    const m = st().copyDietEntries(id, [at(2)], true);
    expect(m.error).toBeNull();
    expect(st().diet.some(e => e.id === id)).toBe(false);
    st().undoRemoved();
    expect(st().diet.some(e => e.id === id)).toBe(true);
    expect(st().cfg.diet!.plan![at(2)]).toBeUndefined();
  });
  it('a move to an earlier day keeps the existing Undo', () => {
    const id = eaten();
    const r = st().copyDietEntries(id, [at(-1)], true);
    expect(r.message).toMatch(/^Moved to /);
    expect(st().removed?.verb).toBe('Moved');
    st().undoRemoved();
    expect(st().diet.map(e => e.id)).toEqual([id]);
  });
  it('copyPlanItems puts the card in the same meal on each day in one write, skipping full and duplicate days', () => {
    expect(st().addPlanItem(today, 'r', 'rc', 'dinner')).toBeNull();
    expect(st().addPlanItem(at(2), 'r', 'rc', 'dinner')).toBeNull();
    const r = st().copyPlanItems(today, 0, [at(1), at(2), at(3), at(365)]);
    expect(r.done).toEqual([at(1), at(3)]);
    expect(r.skipped.map(s => s.reason)).toEqual(['already there', 'out of reach']);
    expect(st().cfg.diet!.plan![at(1)]).toEqual([{ k: 'r', id: 'rc', s: 'dinner', p: true }]);
    expect(st().cfg.diet!.plan![today]).toHaveLength(1);
    const before = st().cfg.diet!.plan;
    expect(st().copyPlanItems(today, 0, [today]).error).toBeTruthy();
    expect(st().copyPlanItems(today, 9, [at(1)]).error).toBe('That is gone.');
    expect(st().cfg.diet!.plan).toEqual(before);
  });
  it('a portion given to addPlanItem and addPlanItemToDays is stored as x; 1 or none stores nothing (brief planned-card-unit-and-usual)', () => {
    expect(st().addPlanItem(at(1), 'r', 'rc', 'lunch', 2)).toBeNull();
    expect(st().cfg.diet!.plan![at(1)]).toEqual([{ k: 'r', id: 'rc', x: 2, s: 'lunch', p: true }]);
    expect(st().addPlanItemToDays('r', 'rc', [at(2), at(3)], 'dinner', 2.5).error).toBeNull();
    expect(st().cfg.diet!.plan![at(3)]).toEqual([{ k: 'r', id: 'rc', x: 2.5, s: 'dinner', p: true }]);
    expect(st().addPlanItem(at(4), 'r', 'rc', 'lunch', 1)).toBeNull();
    expect(st().cfg.diet!.plan![at(4)]).toEqual([{ k: 'r', id: 'rc', s: 'lunch', p: true }]);
  });
  it('addPlanItemToDays plans one recipe on several days in one write, skipping duplicates and days out of reach', () => {
    expect(st().addPlanItem(at(2), 'r', 'rc', 'lunch')).toBeNull();
    const r = st().addPlanItemToDays('r', 'rc', [at(1), at(2), at(3), at(365)], 'lunch');
    expect(r.error).toBeNull();
    expect(r.done).toEqual([at(1), at(3)]);
    expect(r.skipped.map(x => x.reason)).toEqual(['already there', 'out of reach']);
    expect(st().cfg.diet!.plan![at(3)]).toEqual([{ k: 'r', id: 'rc', s: 'lunch', p: true }]);
    const before = st().cfg.diet!.plan;
    expect(st().addPlanItemToDays('r', 'rc', [at(1)], 'lunch').error).toBeTruthy();
    expect(st().addPlanItemToDays('r', 'nope', [at(4)], 'lunch').error).toBe('That recipe is gone.');
    expect(st().cfg.diet!.plan).toEqual(before);
  });
});

describe('repeats (brief nutrition-meal-labels-year-repeat)', () => {
  const today = ymd(new Date());
  const recipe = (id: string, n: string) => ({ id, n, cat: 'protein' as const, ing: [{ n: 'Rice' }], steps: [], kcal: 300, p: 20 });
  const every = [0, 1, 2, 3, 4, 5, 6];
  const week = (n: number) => shiftDay(today, 7 * n);
  beforeEach(() => { useAppStore.setState({ recipes: [recipe('r1', 'Oats'), recipe('r2', 'Almonds')] }); });

  it('stores one repeat and shows it on the same weekday of every week in the window', () => {
    expect(st().saveRepeat(today, { k: 'r', id: 'r1', s: 'breakfast' }, every)).toBeNull();
    expect(st().cfg.diet!.repeats).toHaveLength(1);
    expect(st().cfg.diet!.plan).toBeUndefined(); // nothing copied into days
    for (const n of [1, 12, 52]) expect(effectivePlan(st().cfg.diet, [week(n)], today)[week(n)]).toMatchObject([{ id: 'r1', s: 'breakfast', v: true }]);
    expect(effectivePlan(st().cfg.diet, [week(53)], today)[week(53)]).toBeUndefined();
  });
  it('skipping one day removes only that day; stopping removes every day', () => {
    st().saveRepeat(today, { k: 'r', id: 'r1' }, every);
    const rid = st().cfg.diet!.repeats![0]!.rid;
    st().skipRepeatDay(week(1), rid);
    const shows = (d: string) => (effectivePlan(st().cfg.diet, [d], today)[d] ?? []).length;
    expect([shows(week(1)), shows(week(2)), shows(shiftDay(week(1), 1))]).toEqual([0, 1, 1]);
    st().stopRepeat(rid);
    expect(st().cfg.diet).toBeUndefined(); // the repeat and its skip are both gone, so no diet key is left
    expect(shows(week(2))).toBe(0);
  });
  it('realizing a shown repeat stores a real item and skips the repeat there, so moving it does not bring a second one back', () => {
    st().saveRepeat(today, { k: 'r', id: 'r2', s: 'snack' }, every);
    const rid = st().cfg.diet!.repeats![0]!.rid, d = week(1);
    expect(st().realizeRepeat(d, rid)).toBe(0);
    expect(st().cfg.diet!.plan![d]).toEqual([{ k: 'r', id: 'r2', s: 'snack' }]);
    expect(st().movePlanItem(d, 0, d, 'lunch')).toBeNull();
    expect(effectivePlan(st().cfg.diet, [d], today)[d]).toEqual([{ k: 'r', id: 'r2', s: 'lunch' }]);
  });
  it('moving a stored copy of a repeated food to another meal retargets the repeat, so no second copy shows in the old meal', () => {
    st().saveRepeat(today, { k: 'r', id: 'r2', s: 'snack' }, [0, 1, 2, 3, 4, 5, 6]);
    const d = week(1);
    const i = st().realizeRepeat(d, st().cfg.diet!.repeats![0]!.rid) as number;
    expect(st().movePlanItem(d, i, d, 'lunch')).toBeNull();
    expect(st().cfg.diet!.repeats![0]!.s).toBe('lunch');
    const meals = effectivePlan(st().cfg.diet, [d, week(2)], today);
    expect(meals[d]!.map(x => x.s)).toEqual(['lunch']);
    expect(meals[week(2)]!.map(x => x.s)).toEqual(['lunch']);
  });
  it('a stored item that stands for a repeat and is removed does not come back on that day, but does on the next', () => {
    st().addPlanItem(week(1), 'r', 'r2', 'snack');
    st().saveRepeat(week(1), { k: 'r', id: 'r2', s: 'snack' }, every);
    st().removePlanItem(week(1), 0);
    expect((effectivePlan(st().cfg.diet, [week(1)], today)[week(1)] ?? []).length).toBe(0);
    expect(effectivePlan(st().cfg.diet, [week(2)], today)[week(2)]).toHaveLength(1);
  });
  it('unstoring after a failed log restores the shown repeat', () => {
    st().saveRepeat(today, { k: 'r', id: 'r1' }, every);
    const rid = st().cfg.diet!.repeats![0]!.rid, d = week(1);
    const at = st().realizeRepeat(d, rid) as number;
    st().unstoreRepeat(d, at, rid);
    expect(st().cfg.diet!.plan).toBeUndefined();
    expect(effectivePlan(st().cfg.diet, [d], today)[d]).toHaveLength(1);
  });
  it('keep handy: nothing on the card, + Add stores it on that day only, Remove puts it back in the tray', () => {
    expect(st().saveRepeat(today, { k: 'r', id: 'r1', s: 'breakfast' }, [], undefined, true)).toBeNull();
    const rid = st().cfg.diet!.repeats![0]!.rid, d = week(1);
    expect(st().cfg.diet!.repeats![0]).toMatchObject({ h: true, days: every });
    expect(effectivePlan(st().cfg.diet, [d], today)[d]).toBeUndefined();
    const at = st().realizeRepeat(d, rid) as number;
    expect(st().cfg.diet!.plan![d]).toEqual([{ k: 'r', id: 'r1', s: 'breakfast' }]);
    expect(st().cfg.diet!.repeatSkips![d]).toEqual([rid]); // gone from that day's tray only
    expect(st().cfg.diet!.repeatSkips![week(2)]).toBeUndefined();
    st().removePlanItem(d, at);
    expect(st().cfg.diet!.plan).toBeUndefined();
    expect(st().cfg.diet!.repeatSkips).toBeUndefined(); // back in the tray
  });
  it('keep handy set from a planned card: the card stays planned until Remove, then the food waits in that day\'s tray (the assistant\'s steps)', () => {
    const d = week(1), item = { k: 'r' as const, id: 'r1', s: 'breakfast' as const };
    expect(st().addPlanItem(d, 'r', 'r1', 'breakfast')).toBeNull();
    expect(st().saveRepeat(d, item, [], undefined, true)).toBeNull();
    const repeats = () => st().cfg.diet!.repeats, skips = () => st().cfg.diet!.repeatSkips;
    expect(st().cfg.diet!.plan![d]).toHaveLength(1); // Keep handy leaves the card where it was
    expect(handyOn(d, st().cfg.diet!.plan ?? {}, repeats(), skips(), today)).toHaveLength(0);
    st().removePlanItem(d, 0);
    expect(st().cfg.diet!.plan).toBeUndefined();
    expect(handyOn(d, {}, repeats(), skips(), today)).toHaveLength(1);
    expect(handyOn(week(2), {}, repeats(), skips(), today)).toHaveLength(1);
    expect(handyOn(today, {}, repeats(), skips(), today)).toHaveLength(1); // kept handy from today, not from the card's day
  });
  it('keep handy: change to Every day and back; Stop repeating removes it with its skips', () => {
    st().saveRepeat(today, { k: 'r', id: 'r1', s: 'breakfast' }, [], undefined, true);
    const rid = st().cfg.diet!.repeats![0]!.rid;
    expect(st().saveRepeat(today, { k: 'r', id: 'r1', s: 'breakfast' }, every, rid)).toBeNull();
    expect(st().cfg.diet!.repeats![0]!.h).toBeUndefined();
    expect(effectivePlan(st().cfg.diet, [week(1)], today)[week(1)]).toHaveLength(1);
    expect(st().saveRepeat(today, { k: 'r', id: 'r1', s: 'breakfast' }, [], rid, true)).toBeNull();
    expect(st().cfg.diet!.repeats![0]!.h).toBe(true);
    st().realizeRepeat(week(1), rid);
    st().stopRepeat(rid);
    expect(st().cfg.diet!.repeats).toBeUndefined();
    expect(st().cfg.diet!.repeatSkips).toBeUndefined();
  });
  it('keep handy: a full day refuses + Add and keeps the item in the tray', () => {
    st().saveRepeat(today, { k: 'r', id: 'r1', s: 'breakfast' }, [], undefined, true);
    const rid = st().cfg.diet!.repeats![0]!.rid, d = week(1);
    useAppStore.setState({ recipes: [...st().recipes, ...Array.from({ length: MAX_DAY_ITEMS }, (_, i) => recipe(`f${i}`, `F${i}`))] });
    for (let i = 0; i < MAX_DAY_ITEMS; i++) st().addPlanItem(d, 'r', `f${i}`, 'lunch'); // the available list holds 40 things
    const r = st().realizeRepeat(d, rid);
    expect(typeof r).toBe('string');
    expect(r).not.toMatch(/Skip the repeat/);
    expect(st().cfg.diet!.repeatSkips).toBeUndefined();
  });
  it('refuses no days and a thirteenth repeat, and edits the days of one that is there', () => {
    expect(st().saveRepeat(today, { k: 'r', id: 'r1' }, [])).toMatch(/at least one day/);
    st().saveRepeat(today, { k: 'r', id: 'r1' }, [1]);
    const rid = st().cfg.diet!.repeats![0]!.rid;
    expect(st().saveRepeat(today, { k: 'r', id: 'r1' }, [2, 3], rid)).toBeNull();
    expect(st().cfg.diet!.repeats![0]!.days).toEqual([2, 3]);
    for (let i = 0; i < 11; i++) st().saveRepeat(today, { k: 'r', id: `x${i}` }, [1]);
    expect(st().saveRepeat(today, { k: 'r', id: 'r2' }, [1])).toMatch(/12 repeats/);
  });
});

describe('a shown repeat on a full day, and a deleted recipe', () => {
  const today = ymd(new Date()), d = shiftDay(today, 7);
  const recipes = (n: number) => useAppStore.setState({ recipes: Array.from({ length: n }, (_, i) => ({ id: `f${i}`, n: `F${i}`, cat: 'protein' as const, ing: [{ n: 'x' }], steps: [], kcal: 100, p: 5 })) });
  it('at the 40-item limit is refused with a message and nothing is skipped or stored', () => {
    recipes(42);
    for (let i = 0; i < 40; i++) expect(st().addPlanItem(d, 'r', `f${i}`)).toBeNull();
    st().saveRepeat(today, { k: 'r', id: 'f40' }, [0, 1, 2, 3, 4, 5, 6]);
    const rid = st().cfg.diet!.repeats![0]!.rid;
    expect(st().realizeRepeat(d, rid)).toMatch(/40 things/);
    expect(st().cfg.diet!.plan![d]).toHaveLength(40);
    expect(st().cfg.diet!.repeatSkips).toBeUndefined();
    expect(effectivePlan(st().cfg.diet, [d], today)[d]).toHaveLength(41); // still shown, so a person can skip it
  });
  it('a snack repeat is stored even on a full day (like a daily snack the cleaner keeps it) and what is stored is what the cleaner keeps', () => {
    recipes(10);
    for (let i = 0; i < 8; i++) st().addPlanItem(d, 'r', `f${i}`);
    st().saveRepeat(today, { k: 'r', id: 'f8', s: 'snack' }, [0, 1, 2, 3, 4, 5, 6]);
    const rid = st().cfg.diet!.repeats![0]!.rid;
    const at = st().realizeRepeat(d, rid);
    if (typeof at === 'number') expect(st().cfg.diet!.plan![d]![at]).toMatchObject({ id: 'f8', s: 'snack' }); // the index points at the stored item
    else expect(st().cfg.diet!.repeatSkips).toBeUndefined(); // refused: nothing skipped
  });
  it('deleting a recipe takes its repeats and their skips; Undo brings them back', () => {
    recipes(3);
    st().saveRepeat(today, { k: 'r', id: 'f0' }, [1, 2]);
    st().saveRepeat(today, { k: 'r', id: 'f1' }, [1, 2]);
    st().skipRepeatDay(d, st().cfg.diet!.repeats![0]!.rid);
    st().removeRecipe('f0');
    expect(st().cfg.diet!.repeats!.map(r => r.id)).toEqual(['f1']);
    expect(st().cfg.diet!.repeatSkips).toBeUndefined();
    st().undoRemoved();
    expect(st().cfg.diet!.repeats!.map(r => r.id).sort()).toEqual(['f0', 'f1']);
  });
});

describe('plate hints (brief nutrition-plate-hints-per-meal)', () => {
  const today = ymd(new Date());
  it('switches a meal off and on, keeps meal order, and leaves no diet key when all are on again', () => {
    st().setPlateHint('dinner', false);
    st().setPlateHint('breakfast', false);
    expect(st().cfg.diet!.hintsOff).toEqual(['breakfast', 'dinner']);
    st().setPlateHint('breakfast', true);
    st().setPlateHint('dinner', true);
    expect(st().cfg.diet).toBeUndefined();
  });
  it('dismisses one meal for one day, once, and keeps other days and other settings', () => {
    st().setDietTarget('kcal', 2200);
    st().dismissPlateHint(shiftDay(today, 1), 'breakfast');
    st().dismissPlateHint(shiftDay(today, 1), 'breakfast');
    st().dismissPlateHint(shiftDay(today, 2), 'lunch');
    expect(st().cfg.diet).toMatchObject({ kcal: 2200, hintSkips: { [shiftDay(today, 1)]: ['breakfast'], [shiftDay(today, 2)]: ['lunch'] } });
  });
});

describe('Plan, forward Plan and Unplan (brief nutrition-planned-available-tray)', () => {
  const today = ymd(new Date());
  const recipe = (id: string, n: string) => ({ id, n, cat: 'ready' as const, ing: [], steps: [], kcal: 100, p: 5 });
  const every = [0, 1, 2, 3, 4, 5, 6];
  const d1 = shiftDay(today, 1), d2 = shiftDay(today, 2), d3 = shiftDay(today, 3);
  const plan = () => st().cfg.diet?.plan ?? {};
  const put = (p: Record<string, object[]>) => st().mutateCfg(c => { c.diet = { ...(c.diet ?? {}), plan: p as never }; });
  beforeEach(() => { useAppStore.setState({ recipes: [recipe('a', 'Almonds'), recipe('b', 'Banana'), ...Array.from({ length: 9 }, (_, i) => recipe(`x${i}`, `Food ${i}`))], removed: null }); });

  it('Plan marks one stored item planned and never changes what the day holds', () => {
    put({ [d1]: [{ k: 'r', id: 'a', s: 'snack' }, { k: 'r', id: 'b', s: 'snack' }] });
    expect(st().planRow(d1, { index: 0 }, false)).toEqual({ ok: true, message: '' });
    expect(plan()[d1]).toEqual([{ k: 'r', id: 'a', s: 'snack', p: true }, { k: 'r', id: 'b', s: 'snack' }]);
  });
  it('a ninth Plan is refused with the reason and the item stays unplanned (a shown repeat is not stored either)', () => {
    put({ [d1]: [...Array.from({ length: 8 }, (_, i) => ({ k: 'r', id: `x${i}`, s: 'lunch', p: true })), { k: 'r', id: 'a', s: 'snack' }] });
    expect(st().planRow(d1, { index: 8 }, false)).toEqual({ ok: false, message: 'A day can hold 8 planned things. Unplan one to plan another.' });
    expect(plan()[d1]![8]).toEqual({ k: 'r', id: 'a', s: 'snack' });
    st().saveRepeat(today, { k: 'r', id: 'b', s: 'snack' }, every);
    const rid = st().cfg.diet!.repeats![0]!.rid;
    expect(st().planRow(d1, { rid }, false).ok).toBe(false);
    expect(plan()[d1]).toHaveLength(9); // nothing was stored for the repeat
    expect(st().cfg.diet!.repeatSkips).toBeUndefined();
  });
  it('This day only on a shown repeat stores a real planned item, skips the repeat there and leaves the repeat unplanned', () => {
    st().saveRepeat(today, { k: 'r', id: 'b', s: 'snack' }, every);
    const rid = st().cfg.diet!.repeats![0]!.rid;
    expect(st().planRow(d1, { rid }, false).ok).toBe(true);
    expect(plan()[d1]).toEqual([{ k: 'r', id: 'b', s: 'snack', p: true }]);
    expect(st().cfg.diet!.repeats![0]).not.toHaveProperty('p');
    expect(effectivePlan(st().cfg.diet, [d2], today)[d2]![0]!.p).toBeUndefined();
  });
  it('This day and every future day marks the stored copies and the repeat in one write, skipping and naming a full day', () => {
    st().saveRepeat(today, { k: 'r', id: 'b', s: 'snack' }, every);
    const rid = st().cfg.diet!.repeats![0]!.rid;
    put({ [d1]: [{ k: 'r', id: 'b', s: 'snack' }], [d2]: [{ k: 'r', id: 'b', s: 'snack' }], [d3]: [...Array.from({ length: 8 }, (_, i) => ({ k: 'r', id: `x${i}`, s: 'lunch', p: true })), { k: 'r', id: 'b', s: 'snack' }] });
    const r = st().planRow(d1, { index: 0 }, true);
    expect(r.ok).toBe(true);
    expect(r.message).toContain('every future day it appears');
    expect(r.message).toContain('8 things are planned there already');
    expect(plan()[d1]![0]!.p).toBe(true);
    expect(plan()[d2]![0]!.p).toBe(true);
    expect(plan()[d3]![8]!.p).toBeUndefined();
    expect(st().cfg.diet!.repeats!.find(x => x.rid === rid)!.p).toBe(true);
    const later = shiftDay(today, 10);
    expect(effectivePlan(st().cfg.diet, [later], today)[later]!.find(i => i.id === 'b')!.p).toBe(true);
  });
  it('Undo of a forward Plan takes back exactly what it marked', () => {
    st().saveRepeat(today, { k: 'r', id: 'b', s: 'snack' }, every);
    put({ [d1]: [{ k: 'r', id: 'b', s: 'snack' }], [d2]: [{ k: 'r', id: 'b', s: 'snack' }, { k: 'r', id: 'a', s: 'snack', p: true }] });
    st().planRow(d1, { index: 0 }, true);
    expect(st().removed!.verb).toBe('Planned');
    expect(st().removed!.restore()).toBe(true);
    expect(plan()[d1]![0]).toEqual({ k: 'r', id: 'b', s: 'snack' });
    expect(plan()[d2]).toEqual([{ k: 'r', id: 'b', s: 'snack' }, { k: 'r', id: 'a', s: 'snack', p: true }]); // the other food's plan is kept
    expect(st().cfg.diet!.repeats![0]).not.toHaveProperty('p');
  });
  it('Plan of a handy food stores it planned for this day only; a day at 8 refuses it and it stays handy', () => {
    st().saveRepeat(today, { k: 'r', id: 'a', s: 'snack' }, every, undefined, true);
    const rid = st().cfg.diet!.repeats![0]!.rid;
    expect(st().planRow(d1, { rid }, true).ok).toBe(true); // handy: no forward, this day only
    expect(plan()[d1]).toEqual([{ k: 'r', id: 'a', s: 'snack', p: true }]);
    expect(st().cfg.diet!.repeats![0]).not.toHaveProperty('p');
    put({ [d2]: Array.from({ length: 8 }, (_, i) => ({ k: 'r', id: `x${i}`, s: 'lunch', p: true })) });
    expect(st().planRow(d2, { rid }, false).ok).toBe(false);
    expect(plan()[d2]).toHaveLength(8);
    expect(st().cfg.diet!.repeatSkips?.[d2]).toBeUndefined(); // still in that day's tray
  });
  it('Unplan puts the item in the tray, never removes it, and Undo plans it again; other days stay planned', () => {
    put({ [d1]: [{ k: 'r', id: 'a', s: 'snack', p: true }], [d2]: [{ k: 'r', id: 'a', s: 'snack', p: true }] });
    expect(st().unplanRow(d1, 0)).toBeNull();
    expect(plan()[d1]).toEqual([{ k: 'r', id: 'a', s: 'snack' }]);
    expect(plan()[d2]![0]!.p).toBe(true);
    expect(st().removed!.verb).toBe('Unplanned');
    expect(st().removed!.restore()).toBe(true);
    expect(plan()[d1]![0]!.p).toBe(true);
  });
  it('Unplan of a shown planned repeat stores that day unplanned and leaves the repeat planned for other days', () => {
    st().saveRepeat(today, { k: 'r', id: 'b', s: 'snack' }, every);
    const rid = st().cfg.diet!.repeats![0]!.rid;
    st().planRow(d1, { rid }, true); // marks the repeat planned (this day stored planned)
    const rid2 = st().cfg.diet!.repeats![0]!.rid;
    expect(st().unplanRow(d2, 0, rid2)).toBeNull();
    expect(plan()[d2]).toEqual([{ k: 'r', id: 'b', s: 'snack' }]);
    expect(st().cfg.diet!.repeats![0]!.p).toBe(true);
    expect(effectivePlan(st().cfg.diet, [d3], today)[d3]![0]!.p).toBe(true);
  });
  it('an old plan with no p anywhere loads unchanged: everything is available and nothing is lost', () => {
    put({ [d1]: [{ k: 'r', id: 'a', s: 'snack' }, { k: 'r', id: 'b', s: 'lunch' }] });
    expect(plan()[d1]).toHaveLength(2);
    expect(plan()[d1]!.every(i => i.p === undefined)).toBe(true);
  });
  it('adding food to a day with Plan puts it on the plate, and on a day that holds 8 planned things it is stored unplanned and waits in the tray', () => {
    put({ [d1]: Array.from({ length: 7 }, (_, i) => ({ k: 'r', id: `x${i}`, s: 'lunch', p: true })) });
    expect(st().addPlanItem(d1, 'r', 'a', 'snack')).toBeNull();
    expect(plan()[d1]!.at(-1)).toEqual({ k: 'r', id: 'a', s: 'snack', p: true }); // the 8th planned
    expect(st().addPlanItem(d1, 'r', 'b', 'snack')).toBeNull(); // never refused for the 8
    expect(plan()[d1]!.at(-1)).toEqual({ k: 'r', id: 'b', s: 'snack' });
    expect(st().addPlanItemToDays('r', 'x8', [d1, d2], 'dinner').done).toEqual([d1, d2]);
    expect(plan()[d1]!.at(-1)).toEqual({ k: 'r', id: 'x8', s: 'dinner' });
    expect(plan()[d2]!.at(-1)).toEqual({ k: 'r', id: 'x8', s: 'dinner', p: true });
  });
  it('storing a planned repeat (a tick, Less, More or Move) keeps it planned; on a day at 8 it is stored unplanned; Unplan stores it without the marker', () => {
    st().saveRepeat(today, { k: 'r', id: 'b', s: 'snack' }, every);
    const rid = st().cfg.diet!.repeats![0]!.rid;
    st().planRow(d1, { rid }, true); // marks the repeat planned
    expect(st().realizeRepeat(d2, rid)).toBe(0);
    expect(plan()[d2]).toEqual([{ k: 'r', id: 'b', s: 'snack', p: true }]);
    expect(st().realizeRepeat(d3, rid, false)).toBe(0); // what Unplan does
    expect(plan()[d3]).toEqual([{ k: 'r', id: 'b', s: 'snack' }]);
    const d4 = shiftDay(today, 4);
    put({ ...plan(), [d4]: Array.from({ length: 8 }, (_, i) => ({ k: 'r', id: `x${i}`, s: 'lunch', p: true })) });
    expect(st().realizeRepeat(d4, rid)).toBe(8); // never refused for the 8: it is stored unplanned
    expect(plan()[d4]![8]).toEqual({ k: 'r', id: 'b', s: 'snack' });
  });
});

describe('a combined entry keeps its parts (brief meal-composer)', () => {
  const parts = [{ n: 'Bread', q: 2, kcal: 160, p: 6, c: 30, f: 2 }, { n: 'Turkey', q: 1, kcal: 60, p: 12, c: 0, f: 1 }];
  const combo = { d: day, n: 'Bread with Turkey', kcal: 220, p: 18, c: 30, f: 3, parts };

  it('log: one entry with its parts, and Undo (remove) takes only that entry', () => {
    const other = st().addDietEntry(rice).id!;
    const r = st().addDietEntry(combo);
    expect(r.error).toBeNull();
    expect(st().diet.find(e => e.id === r.id)!.parts).toEqual(parts);
    st().removeDietEntry(r.id!, false);
    expect(st().diet.map(e => e.id)).toEqual([other]);
  });
  it('the 20 a day limit holds with its message, and another day is free', () => {
    for (let i = 0; i < MAX_DIET_PER_DAY; i++) expect(st().addDietEntry(i % 2 ? combo : rice).error).toBeNull();
    expect(st().addDietEntry(combo).error).toBe('You can log 20 things a day.');
    expect(st().addDietEntry({ ...combo, d: '2026-10-28' }).error).toBeNull();
  });
  it('the 400 day limit holds', () => {
    expect(st().addDietEntry({ ...combo, d: '2020-01-01' }).error).toMatch(/400 days/);
  });
  it('a bad parts list is dropped and the entry keeps its totals', () => {
    const r = st().addDietEntry({ ...combo, parts: [{ n: '', q: 1, kcal: 1, p: 1 }] });
    expect(r.error).toBeNull();
    expect(st().diet[0]).toMatchObject({ kcal: 220 });
    expect(st().diet[0]!.parts).toBeUndefined();
  });
  it('an edit that brings new parts rewrites totals and parts together', () => {
    const id = st().addDietEntry(combo).id!;
    const next = [parts[0]!];
    expect(st().updateDietEntry(id, { n: 'Toast', kcal: 160, p: 6, c: 30, f: 2, parts: next })).toBeNull();
    expect(st().diet[0]).toMatchObject({ n: 'Toast', kcal: 160, parts: next });
  });
  it('a rename alone keeps the parts; a totals change without parts drops them (never out of step)', () => {
    const id = st().addDietEntry(combo).id!;
    st().updateDietEntry(id, { n: 'Lunch' });
    expect(st().diet[0]!.parts).toEqual(parts);
    st().updateDietEntry(id, { kcal: 300 });
    expect(st().diet[0]).toMatchObject({ kcal: 300 });
    expect(st().diet[0]!.parts).toBeUndefined();
  });
  it('Less and More refuse a combined entry and change nothing', () => {
    const id = st().addDietEntry(combo).id!;
    expect(st().setDietPortion(id, 1.5)).toMatch(/Edit/);
    expect(st().diet[0]).toMatchObject({ kcal: 220, parts });
  });
  it('Copy to another day carries the parts', () => {
    const today = ymd(new Date());
    const id = st().addDietEntry({ ...combo, d: shiftDay(today, -1) }).id!;
    const r = st().copyDietEntry(id, today);
    expect(r.error).toBeNull();
    expect(st().diet.find(e => e.id === r.id)!.parts).toEqual(parts);
  });
  it('Move to another day carries the parts', () => {
    const today = ymd(new Date());
    const id = st().addDietEntry({ ...combo, d: shiftDay(today, -1) }).id!;
    const r = st().copyDietEntry(id, today, true);
    expect(st().diet.map(e => e.id)).toEqual([r.id]);
    expect(st().diet[0]!.parts).toEqual(parts);
  });
  it('Undo of a Move puts the original back with its parts and leaves no copy', () => {
    const today = ymd(new Date());
    const from = shiftDay(today, -1);
    const id = st().addDietEntry({ ...combo, d: from }).id!;
    st().copyDietEntry(id, today, true);
    st().undoRemoved();
    expect(st().diet).toHaveLength(1);
    expect(st().diet[0]).toMatchObject({ id, d: from, kcal: 220, parts });
  });
  it('Undo of a delete brings the entry back with its parts', () => {
    const id = st().addDietEntry(combo).id!;
    st().removeDietEntry(id);
    st().undoRemoved();
    expect(st().diet[0]).toMatchObject({ id, parts });
  });
});

describe('a logged saved meal keeps its parts (brief saved-meal-parts)', () => {
  const oats = { id: 'oats', n: 'Oat cereal', cat: 'ready', type: 'ingredient', ing: [], steps: [], kcal: 150, p: 5 };
  const bowl = { id: 'bowl', n: 'Cereal bowl', cat: 'breakfast', ing: [{ n: 'Oat cereal', rid: 'oats', q: 2 }], steps: [], kcal: 300, p: 10 };
  const setRecipes = () => useAppStore.setState({ recipes: [oats, bowl] as never });
  it('adds parts scaled by the portions, totals untouched', () => {
    setRecipes();
    const r = st().addDietEntry({ d: day, n: 'Cereal bowl', kcal: 600, p: 20, from: 'bowl', x: 2 });
    const e = st().diet.find(x => x.id === r.id)!;
    expect(e).toMatchObject({ kcal: 600, p: 20, x: 2, from: 'bowl' });
    expect(e.parts).toEqual([{ n: 'Oat cereal', from: 'oats', q: 4, kcal: 600, p: 20 }]);
  });
  it('adds none when the totals were typed or the entry has no meal behind it', () => {
    setRecipes();
    const a = st().addDietEntry({ d: day, n: 'Cereal bowl', kcal: 500, p: 20, from: 'bowl', x: 2 });
    const b = st().addDietEntry(rice);
    expect(st().diet.find(x => x.id === a.id)!.parts).toBeUndefined();
    expect(st().diet.find(x => x.id === b.id)).toEqual({ id: b.id, ...rice });
  });
  it('clears the portions and the meal link when its parts are rewritten', () => {
    setRecipes();
    const r = st().addDietEntry({ d: day, n: 'Cereal bowl', kcal: 600, p: 20, from: 'bowl', x: 2 });
    expect(st().diet.find(x => x.id === r.id)).toMatchObject({ x: 2, from: 'bowl' }); // stored before the rewrite
    expect(st().updateDietEntry(r.id!, { kcal: 200, p: 5, x: null, from: null, parts: [{ n: 'Oat cereal', from: 'oats', q: 1, kcal: 150, p: 5 }, { n: 'Egg', q: 1, kcal: 50, p: 0 }] })).toBeNull();
    const e = st().diet.find(x => x.id === r.id)!;
    expect(e.x).toBeUndefined(); expect(e.from).toBeUndefined(); expect(e.parts).toHaveLength(2);
  });
});

describe('replaceDietEntry (brief goes-with-combine)', () => {
  const parts = [{ n: 'Cereal', q: 1, kcal: 150, p: 3 }, { n: 'Milk', q: 1, kcal: 100, p: 8 }];
  const combo = { d: day, n: 'Cereal with Milk', kcal: 250, p: 11, parts };

  it('takes the single entry out and puts one combined entry in its place, keeping the hour and position', () => {
    const a = st().addDietEntry({ ...rice, s: 'lunch' } as never).id!;
    const mid = st().addDietEntry({ ...rice, n: 'Cereal', s: 'lunch' } as never).id!;
    const b = st().addDietEntry(rice).id!;
    useAppStore.setState({ diet: st().diet.map(e => (e.id === mid ? { ...e, t: 9 } : e)) });
    const r = st().replaceDietEntry(mid, { ...combo, s: 'lunch' });
    expect(r).toMatchObject({ error: null, replaced: true });
    expect(st().diet.map(e => e.id)).toEqual([a, r.id, b]);
    expect(st().diet[1]).toMatchObject({ n: 'Cereal with Milk', s: 'lunch', parts, t: 9 });
  });
  it('at 20 entries the replace is net zero and allowed; a plain add is still refused', () => {
    for (let i = 0; i < MAX_DIET_PER_DAY; i++) st().addDietEntry(rice);
    const one = st().diet[3]!.id;
    expect(st().addDietEntry(combo).error).toBe('You can log 20 things a day.');
    const r = st().replaceDietEntry(one, combo);
    expect(r.error).toBeNull();
    expect(st().diet).toHaveLength(MAX_DIET_PER_DAY);
    expect(st().diet.some(e => e.id === one)).toBe(false);
  });
  it('Undo puts the single entry back in its place and removes the combined one', () => {
    const a = st().addDietEntry(rice).id!;
    const mid = st().addDietEntry({ ...rice, n: 'Cereal' }).id!;
    const before = JSON.stringify(st().diet);
    const r = st().replaceDietEntry(mid, combo);
    expect(r.undo!()).toBe(true);
    expect(JSON.stringify(st().diet)).toBe(before);
    expect(st().diet.map(e => e.id)).toEqual([a, mid]);
  });
  it('Undo leaves both alone once the combined entry was edited or removed', () => {
    const mid = st().addDietEntry({ ...rice, n: 'Cereal' }).id!;
    const r = st().replaceDietEntry(mid, combo);
    st().updateDietEntry(r.id!, { n: 'Breakfast' });
    expect(r.undo!()).toBe(false);
    expect(st().diet.map(e => e.n)).toEqual(['Breakfast']);
    const r2 = st().replaceDietEntry(r.id!, combo);
    st().removeDietEntry(r2.id!, false);
    expect(r2.undo!()).toBe(false);
    expect(st().diet).toEqual([]);
  });
  it('when the single entry is already gone, the combined one is just added and says so', () => {
    const r = st().replaceDietEntry('nope', combo);
    expect(r).toMatchObject({ error: null, replaced: false });
    expect(st().diet).toHaveLength(1);
  });
});

describe('restoreDietEntry (brief meal-addon)', () => {
  const parts = [{ n: 'Cereal', q: 1, kcal: 150, p: 3 }, { n: 'Milk', q: 1, kcal: 100, p: 8 }];
  const added = () => {
    const a = st().addDietEntry({ ...rice, s: 'lunch' } as never).id!;
    const id = st().addDietEntry({ ...rice, n: 'Cereal', s: 'lunch', x: 1 } as never).id!;
    const b = st().addDietEntry(rice).id!;
    const orig = st().diet.find(e => e.id === id)!;
    expect(st().updateDietEntry(id, { n: 'Cereal with Milk', kcal: 250, p: 11, c: null, f: null, micro: null, x: null, from: null, parts })).toBeNull();
    return { a, id, b, orig, written: st().diet.find(e => e.id === id)! };
  };
  it('an add-on saved in place keeps the id, the position and the day count', () => {
    const { a, id, b, written } = added();
    expect(st().diet.map(e => e.id)).toEqual([a, id, b]);
    expect(written).toMatchObject({ n: 'Cereal with Milk', parts, s: 'lunch' });
  });
  it('puts the original back in its place while the entry is as it was written', () => {
    const { a, id, b, orig, written } = added();
    expect(st().restoreDietEntry(orig, written)).toBe(true);
    expect(st().diet.map(e => e.id)).toEqual([a, id, b]);
    expect(st().diet[1]).toEqual(orig);
    expect(st().diet[1]!.parts).toBeUndefined();
  });
  it('leaves everything alone when the entry changed since, or is gone', () => {
    const { id, orig, written } = added();
    st().updateDietEntry(id, { n: 'Renamed' });
    expect(st().restoreDietEntry(orig, written)).toBe(false);
    expect(st().diet.find(e => e.id === id)!.n).toBe('Renamed');
    st().removeDietEntry(id, false);
    expect(st().restoreDietEntry(orig, written)).toBe(false);
    expect(st().diet.some(e => e.id === id)).toBe(false);
  });
  it('at 20 entries nothing is added or removed', () => {
    for (let i = 0; i < MAX_DIET_PER_DAY - 3; i++) st().addDietEntry(rice);
    const { orig, written } = added();
    expect(st().diet).toHaveLength(MAX_DIET_PER_DAY);
    expect(st().restoreDietEntry(orig, written)).toBe(true);
    expect(st().diet).toHaveLength(MAX_DIET_PER_DAY);
  });
});

describe('addWeekDraft and undoWeekDraft (brief assistant-week-draft)', () => {
  const today = ymd(new Date()), at = (n: number) => shiftDay(today, n);
  const recipes = [{ id: 'rc', n: 'Rice', cat: 'carbs' as const, ing: [], steps: [], kcal: 200, p: 4 }, { id: 'rd', n: 'Beans', cat: 'carbs' as const, ing: [], steps: [], kcal: 300, p: 12 }];
  beforeEach(() => { useAppStore.setState({ recipes }); });
  const line = (n: number, slot: 'lunch' | 'dinner', id: string, x = 1) => ({ day: at(n), slot, id, x });

  it('writes nothing until it is called, then every usable line in one plan write', () => {
    expect(st().cfg.diet?.plan).toBeUndefined();
    const r = st().addWeekDraft([line(1, 'lunch', 'rc'), line(1, 'dinner', 'rd', 2), line(2, 'lunch', 'rc')]);
    expect(r.error).toBeNull();
    expect(r.added).toHaveLength(3);
    expect(st().cfg.diet!.plan![at(1)]).toEqual([{ k: 'r', id: 'rc', s: 'lunch', p: true }, { k: 'r', id: 'rd', x: 2, s: 'dinner', p: true }]);
  });
  it('keeps what the person planned and skips a meal that holds it', () => {
    expect(st().addPlanItem(at(1), 'r', 'rd', 'lunch')).toBeNull();
    const r = st().addWeekDraft([line(1, 'lunch', 'rc'), line(1, 'dinner', 'rc')]);
    expect(r.skipped).toEqual([{ day: at(1), slot: 'lunch', why: 'filled' }]);
    expect(st().cfg.diet!.plan![at(1)]).toEqual([{ k: 'r', id: 'rd', s: 'lunch', p: true }, { k: 'r', id: 'rc', s: 'dinner', p: true }]);
  });
  it('is all or none: a day that now holds 8 planned things gives an error and an unchanged plan', () => {
    const many = Array.from({ length: 8 }, (_, i) => ({ id: `m${i}`, n: `M${i}`, cat: 'carbs' as const, ing: [], steps: [], kcal: 100, p: 1 }));
    useAppStore.setState({ recipes: [...recipes, ...many] });
    many.forEach(m => expect(st().addPlanItem(at(2), 'r', m.id, 'snack')).toBeNull());
    const before = JSON.stringify(st().cfg.diet?.plan);
    expect(Object.values(st().cfg.diet!.plan!).flat()).toHaveLength(8);
    const r = st().addWeekDraft([line(1, 'lunch', 'rc'), line(2, 'lunch', 'rc')]);
    expect(r.error).toMatch(/now holds 8 planned things/);
    expect(JSON.stringify(st().cfg.diet?.plan)).toBe(before);
  });
  it('undoes exactly the items it added and no more, after another edit', () => {
    expect(st().addPlanItem(at(1), 'r', 'rd', 'lunch')).toBeNull();
    const r = st().addWeekDraft([line(1, 'dinner', 'rc'), line(3, 'lunch', 'rc')]);
    expect(st().addPlanItem(at(4), 'r', 'rd', 'dinner')).toBeNull();
    expect(st().undoWeekDraft(r.added)).toBe(2);
    expect(st().cfg.diet!.plan).toEqual({ [at(1)]: [{ k: 'r', id: 'rd', s: 'lunch', p: true }], [at(4)]: [{ k: 'r', id: 'rd', s: 'dinner', p: true }] });
  });
});
