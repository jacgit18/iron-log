import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearStorage } from '../test/browserStubs.js';
import type { CatalogItem } from '../types.ts';

// Your recipes (ADR 084): saved as recipes/main, copied from the library, removed with Undo, checked against At home, and carried through the data file.
let useAppStore: typeof import('./useAppStore.js').useAppStore;
const st = () => useAppStore.getState();
beforeAll(async () => { ({ useAppStore } = await import('./useAppStore.js')); await st().init(); });
beforeEach(async () => {
  clearStorage();
  const { normGrocery } = await import('../lib/grocery.js');
  useAppStore.setState({ grocery: normGrocery(null), groceryMonths: {}, recipes: [] });
});

const draft = { n: 'Chili', cat: 'protein' as const, ing: [{ n: 'beans' }], steps: ['Simmer.'] };
const lib: CatalogItem = { id: 'c:wbc:r1', name: 'Garlic Dressing', data: { recipe: { cat: 'sauces', ing: ['2 cloves garlic', '1 cup olive oil'], steps: ['Whisk.'] } } };

describe('saveRecipe', () => {
  it('creates a recipe with an id, then updates it in place', () => {
    expect(st().saveRecipe(draft)).toBeNull();
    const id = st().recipes[0]!.id;
    expect(st().saveRecipe({ ...draft, id, n: 'Better chili' })).toBeNull();
    expect(st().recipes).toHaveLength(1);
    expect(st().recipes[0]).toMatchObject({ id, n: 'Better chili' });
  });
  it('keeps the saved-meal mark when a moved meal is edited, and gives a new recipe none', () => {
    expect(st().saveRecipe({ ...draft, fromMeal: 'm1' })).toBeNull();
    const id = st().recipes[0]!.id;
    expect(st().saveRecipe({ ...draft, id, n: 'Better chili' })).toBeNull(); // the form does not pass the mark
    expect(st().recipes[0]).toMatchObject({ id, n: 'Better chili', fromMeal: 'm1' });
    expect(st().saveRecipe({ ...draft, n: 'Second chili' })).toBeNull();
    expect(st().recipes[1]).not.toHaveProperty('fromMeal');
  });
  it('refuses a recipe with no name or no ingredient and changes nothing', () => {
    expect(st().saveRecipe({ ...draft, n: ' ' })).toBe('Give the recipe a name.');
    expect(st().saveRecipe({ ...draft, ing: [] })).toBe('Add at least one ingredient.');
    expect(st().recipes).toEqual([]);
  });
});

describe('Edited mark', () => {
  const copy = () => { st().copyCatalogRecipe(lib); return st().recipes[0]!; };
  const resave = (r: ReturnType<typeof copy>, patch: object = {}) => st().saveRecipe({ ...r, ...patch });
  it('stays off an untouched copy, also when it is saved again as it is', () => {
    const r = copy();
    expect(r).not.toHaveProperty('edited');
    expect(resave(r)).toBeNull();
    expect(st().recipes[0]).not.toHaveProperty('edited');
  });
  it('turns on when a swap or a skip is saved, and stays on', () => {
    const r = copy();
    resave(r, { ing: [{ ...r.ing[0]!, sub: 'shallot' }, ...r.ing.slice(1)] });
    expect(st().recipes[0]).toMatchObject({ edited: true, ing: [{ n: 'garlic', sub: 'shallot' }, { n: 'olive oil' }] });
    resave(st().recipes[0]!);
    expect(st().recipes[0]).toHaveProperty('edited', true);
  });
  it('never appears on a recipe you wrote', () => {
    st().saveRecipe(draft);
    const r = st().recipes[0]!;
    resave(r, { n: 'Chili 2' });
    expect(st().recipes[0]).not.toHaveProperty('edited');
  });
  it('is not set by pinning an ingredient to an At home item, and a pin keeps the swap', () => {
    const r = copy();
    resave(r, { ing: [{ ...r.ing[0]!, sub: 'shallot' }, ...r.ing.slice(1)] });
    st().linkIngredient(r.id, 0, 'item-1');
    expect(st().recipes[0]!.ing[0]).toEqual({ n: 'garlic', amt: '2 cloves', sub: 'shallot', home: 'item-1' });
    st().linkIngredient(r.id, 0, null);
    expect(st().recipes[0]!.ing[0]).toEqual({ n: 'garlic', amt: '2 cloves', sub: 'shallot' });
  });
});

describe('copyCatalogRecipe', () => {
  it('adds a copy that remembers the library recipe, once', () => {
    expect(st().copyCatalogRecipe(lib)).toBeNull();
    expect(st().recipes[0]).toMatchObject({ n: 'Garlic Dressing', from: 'c:wbc:r1', ing: [{ n: 'garlic', amt: '2 cloves' }, { n: 'olive oil', amt: '1 cup' }] });
    expect(st().copyCatalogRecipe(lib)).toBe('That recipe is already in Mine.');
    expect(st().recipes).toHaveLength(1);
  });
});

describe('makeMealFromPair', () => {
  const two = () => { st().saveRecipe(draft); st().saveRecipe({ ...draft, n: 'Rice', cat: 'carbs' }); const [a, b] = st().recipes; return [a!.id, b!.id] as const; };
  it('builds one meal linked to both, and a second press opens that meal instead of adding another', () => {
    const [a, b] = two();
    const first = st().makeMealFromPair(a, b);
    expect(first).toHaveProperty('id');
    expect(st().recipes).toHaveLength(3);
    const again = st().makeMealFromPair(b, a);
    expect(again).toEqual(first);
    expect(st().recipes).toHaveLength(3);
  });
  it('refuses a pair with a sauce in it and adds nothing', () => {
    st().saveRecipe(draft); st().saveRecipe({ ...draft, n: 'Salsa', cat: 'sauces' });
    const [a, b] = st().recipes;
    expect(st().makeMealFromPair(a!.id, b!.id)).toEqual({ error: 'Salsa is a sauce, so it can’t be one part of a meal.' });
    expect(st().recipes).toHaveLength(2);
  });
});

describe('removeRecipe', () => {
  it('removes it and Undo puts it back where it was', () => {
    st().saveRecipe(draft); st().saveRecipe({ ...draft, n: 'Second' });
    const [first, second] = st().recipes;
    st().removeRecipe(first!.id);
    expect(st().recipes.map(r => r.id)).toEqual([second!.id]);
    expect(st().removed?.scope).toBe('recipes');
    expect(st().removed!.restore()).toBe(true);
    expect(st().recipes.map(r => r.id)).toEqual([first!.id, second!.id]);
  });
});

describe('undoCatalogCopy', () => {
  it('takes back a Library copy, and does not touch a recipe you wrote', () => {
    useAppStore.setState({ removed: null });
    st().saveRecipe(draft);
    expect(st().undoCatalogCopy(st().recipes[0]!.id)).toBe(false);
    st().copyCatalogRecipe(lib);
    const copyId = st().recipes.find(r => r.from)!.id;
    expect(st().undoCatalogCopy(copyId)).toBe(true);
    expect(st().recipes.map(r => r.n)).toEqual(['Chili']);
    expect(st().removed).toBeNull();
  });
  it('leaves a meal that already used the copy resolving as a plain line, not a link to a missing recipe', async () => {
    const { linkedRecipe } = await import('../lib/recipeSuggest.js');
    st().copyCatalogRecipe(lib);
    const cid = st().recipes[0]!.id;
    expect(st().saveRecipe({ n: 'Salad', cat: 'protein', ing: [{ n: 'Garlic Dressing', amt: '1 serving', q: 1, rid: cid }], steps: [] })).toBeNull();
    expect(st().recipes.find(r => r.n === 'Salad')!.ing[0]).toHaveProperty('rid', cid);
    expect(st().undoCatalogCopy(cid)).toBe(true);
    const salad = st().recipes.find(r => r.n === 'Salad')!;
    expect(salad.ing[0]!.n).toBe('Garlic Dressing');
    expect(salad.ing[0]).not.toHaveProperty('rid');
    expect(salad.ing[0]).not.toHaveProperty('q');
    expect(linkedRecipe(salad.ing[0]!, st().recipes)).toBeUndefined();
  });
});

describe('acceptSuggestions', () => {
  it('pins every Maybe at once, leaves matched, skipped and water ingredients alone, and then has nothing left', async () => {
    const { monthKey } = await import('../lib/grocery.js');
    for (const n of ['Peanut butter', 'Roasted garlic powder', 'Rice']) st().addGroceryItem({ n, store: '', qty: '1', price: '', every: false });
    const id_ = (n: string) => st().grocery.items.find(i => i.n === n)!.id;
    const pb = { id: id_('Peanut butter') }, gp = { id: id_('Roasted garlic powder') };
    st().saveRecipe({ n: 'Sauce', cat: 'sauces', ing: [{ n: 'butter' }, { n: 'garlic' }, { n: 'rice' }, { n: 'water' }, { n: 'butter', skip: true }], steps: [] });
    const id = st().recipes.find(r => !r.fromGroc)!.id;
    expect(st().acceptSuggestions(id, monthKey(new Date()))).toBe(2);
    expect(st().recipes.find(r => !r.fromGroc)!.ing.map(i => i.home ?? null)).toEqual([pb.id, gp.id, null, null, null]);
    expect(st().acceptSuggestions(id, monthKey(new Date()))).toBe(0);
    expect(st().acceptSuggestions('gone', monthKey(new Date()))).toBe(0);
  });
});

describe('addMissingToGrocery', () => {
  it('adds each missing ingredient once as an item to get, and counts those already on the list', async () => {
    const { monthKey } = await import('../lib/grocery.js');
    st().addGroceryItem({ n: 'Garlic', store: '', qty: '1', price: '', every: false });
    const garlic = st().grocery.items[0]!;
    st().saveRecipe({ n: 'Dressing', cat: 'sauces', ing: [{ n: 'garlic' }, { n: 'parsley' }, { n: 'fresh parsley' }], steps: [] });
    const id = st().recipes.find(r => !r.fromGroc)!.id;
    expect(st().addMissingToGrocery(id, monthKey(new Date()))).toEqual({ added: 1, already: 1, refused: null });
    expect(st().grocery.items.map(i => i.n).sort()).toEqual(['Garlic', 'parsley']);
    st().setGroceryHave(monthKey(new Date()), garlic.id, true);
    expect(st().addMissingToGrocery(id, monthKey(new Date()))).toEqual({ added: 0, already: 1, refused: null }); // parsley is an item now: on To get, not added twice
  });
});

describe('addMissingToGrocery with a full list', () => {
  it('reports why nothing was added instead of saying everything is at home', async () => {
    const { monthKey, MAX_ITEMS } = await import('../lib/grocery.js');
    const { normGrocery } = await import('../lib/grocery.js');
    useAppStore.setState({ grocery: normGrocery({ stores: [], items: Array.from({ length: MAX_ITEMS }, (_, i) => ({ id: `i${i}`, n: `Item ${i}`, store: '', qty: 1, cents: null, every: false, out: false })) }) });
    st().saveRecipe({ n: 'Dip', cat: 'sauces', ing: [{ n: 'saffron' }], steps: [] });
    const r = st().addMissingToGrocery(st().recipes.find(r => !r.fromGroc)!.id, monthKey(new Date()));
    expect(r).toMatchObject({ added: 0, already: 0 });
    expect(r.refused).toBeTruthy();
  });
});

describe('the data file', () => {
  it('carries recipes out and back in, and a file without any reads the same', async () => {
    const { buildDataFile, normalizeData } = await import('../lib/export.js');
    st().saveRecipe(draft);
    const file = buildDataFile(st().snapshot(), {});
    expect(file.recipes).toHaveLength(1);
    expect(normalizeData(JSON.parse(JSON.stringify(file))).recipes).toEqual(file.recipes);
    useAppStore.setState({ recipes: [] });
    expect(buildDataFile(st().snapshot(), {})).not.toHaveProperty('recipes');
    expect(normalizeData({ config: {} })).not.toHaveProperty('recipes');
  });
});

describe('linked sauces', () => {
  const sauce = { n: 'Taco seasoning', cat: 'seasonings' as const, ing: [{ n: 'cumin' }], steps: [] };
  const setup = async () => {
    const { linkedRecipe } = await import('../lib/recipeSuggest.js');
    st().saveRecipe(sauce);
    const sid = st().recipes[0]!.id;
    expect(st().saveRecipe({ n: 'Tacos', cat: 'protein', ing: [{ n: 'Taco seasoning', amt: '2 tbsp', rid: sid }, { n: 'beef' }], steps: [] })).toBeNull();
    const taco = () => st().recipes.find(r => r.n === 'Tacos')!;
    return { sid, taco, linkedRecipe };
  };
  it('keeps the link when saved, and the pantry counts the line as before', async () => {
    const { sid, taco } = await setup();
    expect(taco().ing[0]).toEqual({ n: 'Taco seasoning', amt: '2 tbsp', rid: sid });
    const { pantryStatus } = await import('../lib/recipePantry.js');
    expect(pantryStatus(taco(), st().grocery, { lines: {}, pulled: [] })).toMatchObject({ have: 0, total: 2 });
  });
  it('deleting the sauce leaves the ingredient as plain text, and Undo brings the link back', async () => {
    const { sid, taco, linkedRecipe } = await setup();
    st().removeRecipe(sid);
    expect(taco().ing[0]!.n).toBe('Taco seasoning');
    expect(linkedRecipe(taco().ing[0]!, st().recipes)).toBeUndefined();
    expect(st().removed!.restore()).toBe(true);
    expect(linkedRecipe(taco().ing[0]!, st().recipes)?.id).toBe(sid);
  });
  it('renaming the sauce shows the new name on the link, and the stored name is refreshed when the recipe is saved again', async () => {
    const { sid, taco, linkedRecipe } = await setup();
    expect(st().saveRecipe({ ...st().recipes[0]!, n: 'Taco mix' })).toBeNull();
    expect(linkedRecipe(taco().ing[0]!, st().recipes)?.n).toBe('Taco mix');
    const { refreshLink } = await import('../lib/recipeSuggest.js');
    expect(st().saveRecipe({ ...taco(), ing: taco().ing.map(i => refreshLink(i, st().recipes)) })).toBeNull();
    expect(taco().ing[0]).toEqual({ n: 'Taco mix', amt: '2 tbsp', rid: sid });
  });
});


describe('recipe tags', () => {
  const tagged = async () => {
    for (const [n, tags] of [['Chili', ['weeknight', 'Meal prep']], ['Tacos', ['Weeknight']], ['Soup', ['meal prep']], ['Cake', []]] as const) {
      expect(st().saveRecipe({ ...draft, n, ...(tags.length ? { tags: [...tags] } : {}) })).toBeNull();
    }
    return (n: string) => st().recipes.find(r => r.n === n)!;
  };
  it('saves tags on the recipe and cleans them', () => {
    expect(st().saveRecipe({ ...draft, tags: ['  weeknight ', 'WEEKNIGHT'] })).toBeNull();
    expect(st().recipes[0]!.tags).toEqual(['weeknight']);
  });
  it('refuses a recipe that would take the list past the tag limit', () => {
    for (let i = 0; i < 5; i++) expect(st().saveRecipe({ ...draft, n: `R${i}`, tags: Array.from({ length: 6 }, (_, j) => `t${i * 6 + j}`) })).toBeNull();
    expect(st().saveRecipe({ ...draft, n: 'Last', tags: ['one more'] })).toMatch(/up to 30 different tags/);
    expect(st().saveRecipe({ ...draft, n: 'Last', tags: ['T0'] })).toBeNull(); // a tag already in use is not new
  });
  it('renames a tag on every recipe that has it, without touching the rest', async () => {
    const get = await tagged();
    expect(st().renameTag('weeknight', 'quick')).toEqual({ error: null, name: 'quick' });
    expect(get('Chili').tags).toEqual(['quick', 'Meal prep']);
    expect(get('Tacos').tags).toEqual(['quick']);
    expect(get('Soup').tags).toEqual(['meal prep']);
    expect(st().recipes).toHaveLength(4);
  });
  it('merges into a tag that exists, keeping its spelling and not doubling it on a recipe', async () => {
    const get = await tagged();
    expect(st().renameTag('weeknight', 'MEAL PREP')).toEqual({ error: null, name: 'Meal prep' }); // the spelling in use, not the typed one
    expect(get('Chili').tags).toEqual(['Meal prep']); // had both: now one
    expect(get('Tacos').tags).toEqual(['Meal prep']);
    expect(get('Soup').tags).toEqual(['meal prep']);
  });
  it('refuses an empty new name and changes nothing', async () => {
    const get = await tagged();
    expect(st().renameTag('weeknight', '   ').error).toMatch(/name/);
    expect(get('Tacos').tags).toEqual(['Weeknight']);
  });
  it('deletes a tag from every recipe and says how many had it; the recipes stay', async () => {
    const get = await tagged();
    expect(st().removeTag('WEEKNIGHT')).toBe(2);
    expect(get('Chili').tags).toEqual(['Meal prep']);
    expect('tags' in get('Tacos')).toBe(false);
    expect(st().recipes).toHaveLength(4);
    expect(st().removeTag('weeknight')).toBe(0);
  });
  it('restores a deleted tag from the list as it was, and saves it', async () => {
    const get = await tagged();
    const before = st().recipes;
    expect(st().removeTag('weeknight')).toBe(2);
    expect(st().restoreTag(before, 'weeknight')).toEqual({ restored: 2, skipped: 0 });
    expect(get('Chili').tags).toEqual(['weeknight', 'Meal prep']); // each recipe's own spelling and order
    expect(get('Tacos').tags).toEqual(['Weeknight']);
    expect(st().restoreTag(before, 'weeknight')).toEqual({ restored: 0, skipped: 0 }); // already back
  });
});

describe('setRecipeChips', () => {
  it('saves the chip setting in the settings and clears it', () => {
    st().setRecipeChips({ hide: ['drinks'] });
    expect(st().cfg.recipeChips).toEqual({ hide: ['drinks'] });
    st().setRecipeChips(undefined);
    expect('recipeChips' in st().cfg).toBe(false);
  });
});

describe('setFoodTypes (the Review types screen)', () => {
  const food = (n: string) => ({ n, cat: 'ready' as const, ing: [], steps: [], kcal: 100, p: 5 });
  const seed = () => { st().saveRecipe(food('Whole milk')); st().saveRecipe(food('Egg')); st().saveRecipe(food('Lasagna')); st().saveRecipe(draft); };
  const ids = () => Object.fromEntries(st().recipes.map(r => [r.n, r.id]));
  it('saves every choice in one go and leaves other recipes alone', () => {
    seed();
    const i = ids();
    const r = st().setFoodTypes({ [i['Whole milk']!]: 'drink', [i['Egg']!]: 'ingredient', [i['Lasagna']!]: 'ready', [i['Chili']!]: 'drink' });
    expect(r.changed).toBe(3);
    expect(st().recipes.map(x => x.type)).toEqual(['drink', 'ingredient', 'ready', undefined]); // the protein recipe never gets a type
  });
  it('saves several labels as `uses` beside the Type, and Undo takes both back', () => {
    seed();
    const i = ids();
    const r = st().setFoodTypes({ [i['Egg']!]: 'ingredient', [i['Whole milk']!]: 'drink' }, { [i['Egg']!]: ['ingredient', 'ready'] });
    expect(st().recipes.find(x => x.n === 'Egg')).toMatchObject({ type: 'ingredient', uses: ['ingredient', 'ready'] });
    expect(st().recipes.find(x => x.n === 'Whole milk')!.uses).toBeUndefined();
    expect(r.undo()).toBe(true);
    expect(st().recipes.some(x => 'uses' in x || 'type' in x)).toBe(false);
  });
  it('does not overwrite a food that already has a type', () => {
    seed();
    const i = ids();
    st().setFoodTypes({ [i['Egg']!]: 'ingredient' });
    expect(st().setFoodTypes({ [i['Egg']!]: 'drink' }).changed).toBe(0);
    expect(st().recipes.find(x => x.n === 'Egg')!.type).toBe('ingredient');
  });
  it('Undo puts the whole batch back to untyped, and refuses once a food changed since', () => {
    seed();
    const i = ids();
    const r = st().setFoodTypes({ [i['Whole milk']!]: 'drink', [i['Egg']!]: 'ingredient' });
    expect(r.undo()).toBe(true);
    expect(st().recipes.every(x => !('type' in x))).toBe(true);
    const again = st().setFoodTypes({ [i['Whole milk']!]: 'drink' });
    st().saveRecipe({ ...st().recipes.find(x => x.n === 'Whole milk')!, type: 'ready' });
    expect(again.undo()).toBe(false);
    expect(st().recipes.find(x => x.n === 'Whole milk')!.type).toBe('ready');
  });
  it('keeps the type when the food is saved again from its form', () => {
    st().saveRecipe({ ...food('Kefir'), type: 'drink' });
    const k = st().recipes[0]!;
    expect(k.type).toBe('drink');
    expect(st().saveRecipe({ ...k, kcal: 120 })).toBeNull();
    expect(st().recipes[0]).toMatchObject({ type: 'drink', kcal: 120 });
  });
});

describe('toggleRecipeFav (brief recipes-find-type-tabs)', () => {
  it('stars and unstars a recipe, and an edit keeps the star', () => {
    st().saveRecipe(draft);
    const id = st().recipes[0]!.id;
    st().toggleRecipeFav(id);
    expect(st().recipes[0]!.fav).toBe(true);
    expect(st().saveRecipe({ ...draft, id, n: 'Chili 2' })).toBeNull();
    expect(st().recipes[0]).toMatchObject({ n: 'Chili 2', fav: true });
    st().toggleRecipeFav(id);
    expect(st().recipes[0]).not.toHaveProperty('fav');
    st().toggleRecipeFav('nope'); // an unknown id changes nothing
    expect(st().recipes).toHaveLength(1);
  });
  it('does not mark a library copy Edited when only the star changes', () => {
    st().copyCatalogRecipe(lib);
    st().toggleRecipeFav(st().recipes[0]!.id);
    expect(st().recipes[0]!.fav).toBe(true);
    expect(st().recipes[0]!.edited).toBeUndefined();
  });
});

describe('setRecipeUsual', () => {
  it('sets, replaces and clears the usual portion and changes nothing else on the recipe', () => {
    st().saveRecipe(draft);
    const before = st().recipes[0]!;
    expect(st().setRecipeUsual(before.id, 2)).toBeNull();
    expect(st().recipes[0]).toEqual({ ...before, usual: 2 });
    expect(st().setRecipeUsual(before.id, 1.5)).toBeNull();
    expect(st().recipes[0]!.usual).toBe(1.5);
    expect(st().setRecipeUsual(before.id, undefined)).toBeNull();
    expect(st().recipes[0]).toEqual(before);
  });
  it('says so when the recipe is gone', () => {
    expect(st().setRecipeUsual('nope', 2)).toBe('That food is gone.');
  });
});

describe('Library estimates through the store (brief library-recipe-nutrition)', () => {
  const est: CatalogItem = { id: 'c:wbc:e1', name: 'Pancakes', data: { recipe: { cat: 'breakfast', ing: ['2 cups flour', '1 egg'], steps: ['Mix.'], servings: 4, kcal: 300, p: 9, c: 40, f: 10, est: { of: 1, n: 2, sEst: true } } } };
  it('copies with the numbers and the mark, a later catalog change touches no copy, and a servings change rescales an untouched copy while a typed number clears the mark', () => {
    expect(st().copyCatalogRecipe(est)).toBeNull();
    const copy = st().recipes[0]!;
    expect(copy).toMatchObject({ kcal: 300, p: 9, est: { of: 1, n: 2, sEst: true } });
    const form = (over: object) => { const { est: _e, ...rest } = st().recipes[0]!; return { ...rest, ...over }; };
    expect(st().saveRecipe(form({ servings: 8 }))).toBeNull();
    expect(st().recipes[0]).toMatchObject({ servings: 8, kcal: 150, p: 4.5, est: { of: 1, n: 2 } });
    expect(st().recipes[0]!.est).not.toHaveProperty('sEst');
    expect(st().saveRecipe(form({ kcal: 999 }))).toBeNull();
    expect(st().recipes[0]!.est).toBeUndefined();
  });
});

describe('fillRecipeNumbers (brief recipe-auto-nutrition)', () => {
  const fields = { kcal: 300, p: 12, micro: { iron: 2 }, servings: 4, est: { of: 3, n: 4 } };
  const made = (extra = {}) => { st().saveRecipe({ ...draft, ...extra }); return st().recipes[0]!.id; };
  it('writes numbers, servings and the estimate mark in one save, with no edited mark', () => {
    const id = made({ servings: 2 });
    const r = st().fillRecipeNumbers(id, fields);
    expect(typeof r).toBe('object');
    expect(st().recipes[0]).toMatchObject({ kcal: 300, p: 12, micro: { iron: 2 }, servings: 4, est: { of: 3, n: 4 } });
    expect(st().recipes[0]!.edited).toBeUndefined();
  });
  it('Undo puts back the old numbers, servings and mark, and refuses once the recipe changed since', () => {
    const id = made({ kcal: 100, servings: 2 });
    const r = st().fillRecipeNumbers(id, fields) as { undo: () => boolean };
    expect(r.undo()).toBe(true);
    expect(st().recipes[0]).toMatchObject({ kcal: 100, servings: 2 });
    expect(st().recipes[0]!.micro).toBeUndefined(); expect(st().recipes[0]!.est).toBeUndefined();
    const r2 = st().fillRecipeNumbers(id, fields) as { undo: () => boolean };
    st().saveRecipe({ ...draft, id, kcal: 350, p: 12, micro: { iron: 2 }, servings: 4 }); // a hand edit after the fill
    expect(r2.undo()).toBe(false);
    expect(st().recipes[0]).toMatchObject({ kcal: 350 });
  });
  it('Undo still works when the vitamin keys came back in another order (review finding 9)', () => {
    const id = made({ servings: 2 });
    const r = st().fillRecipeNumbers(id, { ...fields, micro: { iron: 2, zinc: 1 } }) as { undo: () => boolean };
    useAppStore.setState({ recipes: st().recipes.map(x => (x.id === id ? { ...x, micro: { zinc: 1, iron: 2 } } : x)) }); // the same values, the other order
    expect(r.undo()).toBe(true);
    expect(st().recipes[0]!.micro).toBeUndefined();
  });
  it('says so when the recipe is gone', () => {
    expect(st().fillRecipeNumbers('nope', fields)).toBe('That recipe is gone.');
  });
});

describe('setRecipeHome (brief ready-made-have-gate)', () => {
  const food = { n: 'Greek yogurt', cat: 'ready' as const, ing: [], steps: [], kcal: 120, p: 15 };
  it('pins a ready-made food to an item or to Not tracked, clears it, and an edit keeps it', () => {
    expect(st().saveRecipe(food)).toBeNull();
    const id = st().recipes[0]!.id;
    st().setRecipeHome(id, 'item-1');
    expect(st().recipes[0]).not.toHaveProperty('home'); // no such item on Groceries: nothing is stored
    useAppStore.setState({ grocery: { stores: ['Anywhere'], items: [{ id: 'item-1', n: 'Greek yogurt', store: 'Anywhere', qty: 1, cents: null, every: false, out: false }] } });
    st().setRecipeHome(id, 'item-1');
    expect(st().recipes[0]!.home).toBe('item-1');
    expect(st().saveRecipe({ ...food, id, n: 'Skyr' })).toBeNull();
    expect(st().recipes[0]).toMatchObject({ n: 'Skyr', home: 'item-1' });
    st().setRecipeHome(id, '-');
    expect(st().recipes[0]!.home).toBe('-');
    st().setRecipeHome(id, null);
    expect(st().recipes[0]).not.toHaveProperty('home');
    st().setRecipeHome('nope', 'item-1'); // an unknown id changes nothing
    expect(st().recipes).toHaveLength(1);
  });
  it('does not pin a recipe that is not a ready-made food', () => {
    st().saveRecipe(draft);
    st().setRecipeHome(st().recipes[0]!.id, 'item-1');
    expect(st().recipes[0]).not.toHaveProperty('home');
  });
});

describe('addRecipeDraft (brief recipe-draft, ADR 205)', () => {
  const event = { name: 'Chicken bowl', servings: 2, lines: ['2 chicken breasts, 400 g', '1 cup rice'], steps: ['Cook.'], minutes: 30, extra: 0 };
  it('saves one custom recipe with its lines as ingredient rows and steps, and no numbers when the card was not priced', () => {
    expect(st().addRecipeDraft(event, undefined)).toBeNull();
    expect(st().recipes).toHaveLength(1);
    const r = st().recipes[0]!;
    expect(r).toMatchObject({ n: 'Chicken bowl', cat: 'other', servings: 2, minutes: 30, steps: ['Cook.'], ing: [{ n: 'chicken breasts, 400 g', amt: '2' }, { n: 'rice', amt: '1 cup' }] });
    expect(r).not.toHaveProperty('kcal');
    expect(r).not.toHaveProperty('est');
    expect(r).not.toHaveProperty('from');
  });
  it('carries the numbers per serving and the Estimated mark when the card was priced', () => {
    const filled = { kcal: 540, p: 42, c: 50, f: 14, est: { of: 2, n: 2 } };
    expect(st().addRecipeDraft(event, { s: 'done', filled })).toBeNull();
    expect(st().recipes[0]).toMatchObject({ kcal: 540, p: 42, c: 50, f: 14, est: { of: 2, n: 2 } });
  });
  it('a failed fill still saves, and a name clash is saved as is (Recipes allows duplicates)', () => {
    expect(st().addRecipeDraft(event, { s: 'failed', reason: 'cap', retryAfterSec: null })).toBeNull();
    expect(st().addRecipeDraft(event, undefined)).toBeNull();
    expect(st().recipes.map(r => r.n)).toEqual(['Chicken bowl', 'Chicken bowl']);
  });
});
