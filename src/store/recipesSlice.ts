import { newRecipeId, recipeError, recipeFromCatalog, withEditedMark } from '../lib/recipeDraft.js';
import { linkError, settleMeals } from '../lib/mealRollup.js';
import { recipeFromDraft } from '../lib/recipeDraftState.js';
import { fieldsOf, sameFields, withFields } from '../lib/recipeFill.js';
import { addPair, dropPairsTo, existingPairMeal, mealFromPair, mealPairError, pairError, removePair } from '../lib/recipePairs.js';
import { removeTag, renameTag, restoreTag, tagLimitError } from '../lib/recipeTags.js';
import { withUsual } from '../lib/usualPortion.js';
import { GROCERY_FOODS_ON, planFoodForItem } from '../lib/foodFromItem.js';
import { confirmed, isFoodReferenced, sweepFoods, untouchedFood, withFoodType } from '../lib/newFromGroceries.js';
import { cleanMicro } from '../shared/foodMicro.js';
import { missingParts, pantryStatus, suggestionPins } from '../lib/recipePantry.js';
import { MAX_RECIPES, normRecipe, normRecipes, normTags } from '../shared/recipes.js';
import type { CatalogItem, FoodType, GroceryItem, Recipe, RecipeIngredient } from '../types.ts';
import type { RecipesSlice, StoreGet, StoreSet } from './types.ts';

// Your recipes (ADR 084): one document, recipes/main, saved like every other (synced when syncing is on, in this browser otherwise). A
// recipe copied from the catalog is a snapshot of its own; what you change on it stays yours.
const MAIN = 'recipes/main';
const clean = (n: string) => n.replace(/\s+/g, ' ').trim();

export const recipesSlice = (set: StoreSet, get: StoreGet): RecipesSlice => ({
  recipes: [],
  recipesLoaded: false,

  saveRecipes() { get().saveDoc(MAIN, { items: get().recipes }); },

  // One serving's amounts onto a recipe with none (the Edit sheet's "also save to the recipe" tick, brief portion-scaled-micros): nothing else changes, and a recipe that has amounts is never overwritten.
  setRecipeMicro(id, micro) {
    const r = get().recipes.find(x => x.id === id);
    if (!r) return 'That food is gone.';
    if (r.micro && Object.keys(r.micro).length) return 'That recipe already has amounts.';
    const m = cleanMicro(micro);
    if (!m) return 'No amounts to save.';
    set({ recipes: get().recipes.map(x => (x.id === id ? { ...x, micro: m } : x)) });
    get().saveRecipes();
    return null;
  },

  // A Fill's numbers (brief recipe-auto-nutrition): kcal, protein, carbs, fat, vitamins, servings and the estimate mark in one save. Like the usual portion, it is not recipe content, so no edited mark; meals built from this recipe follow its numbers. Undo puts the old fields back while the recipe still holds the filled ones.
  fillRecipeNumbers(id, fields) {
    const list = get().recipes, cur = list.find(r => r.id === id);
    if (!cur) return 'That recipe is gone.';
    const next = normRecipe(withFields(cur, fields));
    if (!next) return 'Those numbers can’t be saved.';
    const before = fieldsOf(cur), after = fieldsOf(next);
    set({ recipes: settleMeals(list.map(r => (r.id === id ? next : r))) });
    get().saveRecipes();
    return {
      undo: () => {
        const now = get().recipes.find(r => r.id === id);
        if (get().blocked() || !now || !sameFields(fieldsOf(now), after)) return false;
        const back = normRecipe(withFields(now, before));
        if (!back) return false;
        set({ recipes: settleMeals(get().recipes.map(r => (r.id === id ? back : r))) });
        get().saveRecipes();
        return true;
      },
    };
  },

  // The usual portion alone (brief nutrition-usual-portion): no edited mark, no meal re-settling, nothing else on the recipe changes. An error text, or null.
  setRecipeUsual(id, usual) {
    if (!get().recipes.some(r => r.id === id)) return 'That food is gone.';
    set({ recipes: get().recipes.map(r => (r.id === id ? withUsual(r, usual) : r)) });
    get().saveRecipes();
    return null;
  },

  saveRecipe(d) {
    const list = get().recipes;
    const others = d.id ? list.filter(r => r.id !== d.id) : list;
    const err = recipeError(others, d);
    if (err) return err;
    const id = d.id ?? newRecipeId(list.map(r => r.id), d.n);
    const limit = tagLimitError(others, normTags(d.tags));
    if (limit) return limit;
    for (const i of d.ing) { const loop = i.rid && i.q !== undefined ? linkError(list, d.id, i.rid) : null; if (loop) return loop; } // a meal inside a meal: no loop, three levels at most
    const kept = d.id ? list.find(r => r.id === d.id) : undefined; // the star and the saved-meal mark belong to the recipe, not to the form
    const made = normRecipe({ ...d, ...(kept?.fav && d.fav === undefined ? { fav: true } : {}), ...(kept?.home && d.home === undefined ? { home: kept.home } : {}), ...(kept?.fromGroc && d.fromGroc === undefined ? { fromGroc: true as const } : {}), ...(kept?.fromMeal && d.fromMeal === undefined ? { fromMeal: kept.fromMeal } : {}), id, n: clean(d.n) });
    if (!made) return 'That recipe can’t be saved.';
    const item = withEditedMark(d.id ? list.find(r => r.id === d.id) : undefined, made);
    set({ recipes: settleMeals(d.id ? list.map(r => (r.id === d.id ? item : r)) : [...list, item]) }); // meals built from this one follow its numbers and name
    get().saveRecipes();
    if (item.meal && kept?.meal !== item.meal) get().followFoodMeal(item.id, item.meal); // a new usual meal reaches every day the food is planned on (owner, 2026-11-18)
    return null;
  },

  addRecipeDraft(draft, price, usual) { return get().saveRecipe(recipeFromDraft(draft, price, { usual, recipes: get().recipes })); },

  toggleRecipeFav(id) {
    const list = get().recipes;
    if (!list.some(r => r.id === id)) return;
    set({ recipes: list.map(r => { if (r.id !== id) return r; const { fav: _f, ...rest } = r; return r.fav ? rest : { ...rest, fav: true as const }; }) });
    get().saveRecipes();
  },

  setRecipeHome(id, home) {
    const list = get().recipes;
    const r = list.find(x => x.id === id);
    if (!r || r.cat !== 'ready') return;
    if (home && home !== '-' && !get().grocery.items.some(i => i.id === home)) return; // never store a pin to an item that is not there (a read would ignore it anyway)
    const { home: _h, ...rest } = r;
    const next = normRecipe(home ? { ...rest, home } : rest);
    if (!next) return;
    set({ recipes: list.map(x => (x.id === id ? next : x)) });
    get().saveRecipes();
  },

  foodForNewItem(item) {
    if (!GROCERY_FOODS_ON || !get().recipesLoaded) return; // a write built on an unread list could replace the account's
    const list = get().recipes, plan = planFoodForItem(item, list);
    if (plan.kind === 'make') {
      const food = normRecipe(plan.food);
      if (!food) return;
      set({ recipes: [...list, food] });
      get().saveRecipes();
    } else if (plan.kind === 'link') {
      const f = list.find(r => r.id === plan.id);
      if (f && f.cat === 'ready' && !f.home) get().setRecipeHome(f.id, item.id);
    }
  },

  foodOfRemovedItem(item, undoAdd) {
    if (!get().recipesLoaded) return [];
    const list = get().recipes, pinned = list.filter(r => r.cat === 'ready' && r.home === item.id);
    if (!pinned.length) return [];
    const st = get(), refs = { entries: st.diet, diet: st.cfg.diet, recipes: list };
    const drop = new Set(undoAdd ? pinned.filter(r => untouchedFood(r, item, isFoodReferenced(r.id, refs))).map(r => r.id) : []);
    const unpin = new Set(pinned.filter(r => !drop.has(r.id)).map(r => r.id));
    set({ recipes: list.filter(r => !drop.has(r.id)).map(r => { if (!unpin.has(r.id)) return r; const { home: _h, ...rest } = r; return rest; }) });
    get().saveRecipes();
    return [...unpin];
  },

  renameMadeFood(foodId, from, to) {
    const list = get().recipes, f = list.find(r => r.id === foodId);
    if (!get().recipesLoaded || !f || f.cat !== 'ready' || !f.fromGroc || f.n.toLowerCase() !== from.toLowerCase()) return false; // edited, confirmed or already renamed: left alone
    if (list.some(r => r.id !== foodId && r.n.toLowerCase() === to.toLowerCase())) return false; // never a second Food of that name
    set({ recipes: settleMeals(list.map(r => (r.id === foodId ? { ...r, n: to } : r))) });
    get().saveRecipes();
    return true;
  },

  repinFoods(ids, itemId) {
    for (const id of ids) { const r = get().recipes.find(x => x.id === id); if (r && !r.home) get().setRecipeHome(id, itemId); }
  },

  setGroceryFoodType(id, type: FoodType) {
    const r = get().recipes.find(x => x.id === id);
    if (!r || r.cat !== 'ready') return;
    set({ recipes: get().recipes.map(x => (x.id === id ? withFoodType(x, type) : x)) });
    get().saveRecipes();
  },

  confirmGroceryFoods(ids) {
    const list = get().recipes, next = confirmed(list, ids);
    const n = list.filter((r, i) => r.fromGroc && !next[i]!.fromGroc).length;
    if (!n) return 0;
    set({ recipes: next });
    get().saveRecipes();
    return n;
  },

  notAFood(foodId) {
    const st = get(), food = st.recipes.find(r => r.id === foodId);
    const item = food?.fromGroc && food.home ? st.grocery.items.find(i => i.id === food.home) : undefined;
    if (!food || !item) return null;
    const drop = untouchedFood(food, item, isFoodReferenced(food.id, { entries: st.diet, diet: st.cfg.diet, recipes: st.recipes })); // judged before the flag, from the item as it was
    if (get().updateGroceryItem(item.id, { nonFood: true })) return null;
    set({ recipes: drop ? get().recipes.filter(r => r.id !== foodId) : confirmed(get().recipes, [foodId]) });
    get().saveRecipes();
    return { itemId: item.id, removed: drop ? food : null, kept: drop ? null : food.id };
  },

  undoNotAFood(done) {
    get().updateGroceryItem(done.itemId, { nonFood: false });
    const list = get().recipes;
    if (done.removed && get().recipesLoaded && !list.some(r => r.id === done.removed!.id) && list.length < MAX_RECIPES) { set({ recipes: [...list, done.removed] }); get().saveRecipes(); }
    else if (done.kept && list.some(r => r.id === done.kept && !r.fromGroc)) { set({ recipes: list.map(r => (r.id === done.kept ? { ...r, fromGroc: true as const } : r)) }); get().saveRecipes(); }
  },

  makeFoodsFromItems(only, notFood) {
    if (!get().recipesLoaded) return { made: 0, waiting: 0 };
    if (notFood?.length) get().flagNotFood(notFood); // an unticked item in the preview is not a food (brief grocery-not-food)
    const s = sweepFoods(get().grocery.items, get().recipes, only ? new Set(only) : undefined);
    const make = s.make.map(normRecipe).filter((r): r is Recipe => !!r);
    if (make.length) { set({ recipes: [...get().recipes, ...make] }); get().saveRecipes(); }
    return { made: make.length, waiting: s.waiting };
  },

  copyCatalogRecipe(item: CatalogItem, servings?: number) {
    const list = get().recipes;
    if (list.some(r => r.from === item.id)) return 'That recipe is already in Mine.';
    if (list.length >= MAX_RECIPES) return recipeError(list, { n: item.name, ing: [{ n: 'x' }] });
    const r = recipeFromCatalog(item, list.map(x => x.id), servings);
    if (!r) return 'That recipe can’t be added.';
    set({ recipes: [...list, r] });
    get().saveRecipes();
    return null;
  },

  undoCatalogCopy(id) {
    const list = get().recipes;
    if (get().blocked() || !list.some(r => r.id === id && r.from)) return false; // only a copy that came from the Library
    set({ recipes: settleMeals(list.filter(r => r.id !== id)) }); // a meal that already used the copy keeps the line as plain text
    get().saveRecipes();
    return true;
  },

  renameTag(from, to) {
    const r = renameTag(get().recipes, from, to);
    if (r.changed) { set({ recipes: r.list }); get().saveRecipes(); }
    return { error: r.error, name: r.name };
  },

  removeTag(tag) {
    const r = removeTag(get().recipes, tag);
    if (r.changed) { set({ recipes: r.list }); get().saveRecipes(); }
    return r.changed;
  },

  restoreTag(before, tag) {
    const r = restoreTag(get().recipes, before, tag);
    if (r.changed) { set({ recipes: r.list }); get().saveRecipes(); }
    return { restored: r.changed, skipped: r.skipped };
  },

  setRecipeChips(chips) {
    get().mutateCfg(c => { if (chips) c.recipeChips = chips; else delete c.recipeChips; });
  },

  setFoodTypes(choices, uses = {}) {
    const list = get().recipes;
    const hit = list.filter(r => r.cat === 'ready' && !r.type && choices[r.id]);
    if (!hit.length) return { changed: 0, undo: () => false };
    const ids = new Set(hit.map(r => r.id));
    set({ recipes: list.map(r => (ids.has(r.id) ? { ...r, type: choices[r.id]!, ...(uses[r.id]?.length ? { uses: uses[r.id]! } : {}) } : r)) });
    get().saveRecipes();
    const undo = () => {
      if (get().blocked()) return false;
      const now = get().recipes;
      if (!now.some(r => ids.has(r.id) && r.type === choices[r.id])) return false;
      set({ recipes: now.map(r => { if (!ids.has(r.id) || r.type !== choices[r.id]) return r; const { type: _t, uses: _u, ...rest } = r; return rest; }) });
      get().saveRecipes();
      return true;
    };
    return { changed: hit.length, undo };
  },

  pairRecipes(aId, bId) {
    const list = get().recipes, err = pairError(list, aId, bId);
    if (err) return err;
    set({ recipes: addPair(list, aId, bId) });
    get().saveRecipes();
    return null;
  },

  unpairRecipes(aId, bId) {
    set({ recipes: removePair(get().recipes, aId, bId) });
    get().saveRecipes();
  },

  makeMealFromPair(aId, bId) {
    const list = get().recipes, a = list.find(r => r.id === aId), b = list.find(r => r.id === bId);
    if (!a || !b) return { error: 'That recipe is gone.' };
    const not = mealPairError(a, b);
    if (not) return { error: not };
    const had = existingPairMeal(list, aId, bId);
    if (had) return { id: had.id }; // a second press opens the meal that is already there
    const err = get().saveRecipe(mealFromPair(a, b));
    if (err) return { error: err };
    const known = new Set(list.map(r => r.id));
    const made = get().recipes.find(r => !known.has(r.id));
    return made ? { id: made.id } : { error: 'That meal can’t be saved.' };
  },

  removeRecipe(id) {
    const list = get().recipes; const i = list.findIndex(r => r.id === id);
    if (i < 0) return;
    const gone = list[i]!;
    const after = settleMeals(dropPairsTo(list.filter(r => r.id !== id), id)); // a meal that used it keeps the line as plain text and recounts
    const before = new Map(list.map(r => [r.id, r])), moved = after.filter(r => before.get(r.id) !== r); // the meals the delete changed: Undo gives them back as they were
    set({ recipes: after });
    get().saveRecipes();
    const repeats = get().dropRepeatsFor(id); // its repeats go with it (brief nutrition-meal-labels-year-repeat); Undo gives them back
    get().noteRemoved('recipes', gone.n, () => {
      if (get().blocked() || get().recipes.some(r => r.id === id)) return false;
      get().restoreRepeats(repeats);
      const back = new Map(moved.filter(m => get().recipes.find(r => r.id === m.id) === m).map(m => [m.id, before.get(m.id)!])); // only a meal not edited since
      const l = get().recipes.map(r => back.get(r.id) ?? r); l.splice(Math.min(i, l.length), 0, gone); set({ recipes: normRecipes(l) }); get().saveRecipes(); return true;
    });
  },

  linkIngredient(id, index, home) {
    const list = get().recipes; const r = list.find(x => x.id === id); const ing = r?.ing[index];
    if (!r || !ing) return;
    const { home: _old, ...rest } = ing;
    const next: RecipeIngredient = { ...rest, ...(home ? { home } : {}) };
    set({ recipes: list.map(x => (x.id === id ? { ...r, ing: r.ing.map((y, j) => (j === index ? next : y)) } : x)) });
    get().saveRecipes();
  },

  acceptSuggestions(id, month) {
    const list = get().recipes; const r = list.find(x => x.id === id);
    if (!r) return 0;
    const pins = new Map(suggestionPins(pantryStatus(r, get().grocery, get().groceryMonths[month] ?? { lines: {}, pulled: [] }, list)).map(p => [p.index, p.home]));
    if (!pins.size) return 0;
    set({ recipes: list.map(x => (x.id === id ? { ...r, ing: r.ing.map((y, j) => (pins.has(j) ? { ...y, home: pins.get(j)! } : y)) } : x)) });
    get().saveRecipes();
    return pins.size;
  },

  addMissingToGrocery(id, month) {
    const r = get().recipes.find(x => x.id === id);
    if (!r) return { added: 0, already: 0, refused: null };
    const status = pantryStatus(r, get().grocery, get().groceryMonths[month] ?? { lines: {}, pulled: [] }, get().recipes);
    const { already, add } = missingParts(status);
    let added = 0; let refused: string | null = null;
    for (const n of add) { const e = get().addGroceryItem({ n, store: '', qty: '1', price: '', every: false }); if (e) refused ??= e; else added++; }
    return { added, already: already.length, refused };
  },
});

export type { Recipe };
