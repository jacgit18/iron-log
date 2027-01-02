import { describe, expect, it } from 'vitest';
import { cleanRecipeDraft } from '../shared/recipeDraft.js';
import type { LineMatch } from '../shared/ingredientMatch.js';
import { normRecipe } from '../shared/recipes.js';
import { canPrice, suggestUsual, typedUsual, ingredientOf, numbersLine, priceFromResolve, priceLine, recipeFromDraft, savedLine, type Price } from './recipeDraftState.js';
import { cardAmount, proteinToday } from './proteinToday.js';
import { fillLines } from './recipeFill.js';

const draft = cleanRecipeDraft({ name: 'Chicken bowl', servings: 2, lines: ['2 chicken breasts, 400 g', '1 1/2 cups rice', '400g broccoli', 'salt to taste', 'olive oil'], steps: ['Cook.'], minutes: 25 }).event!;
const matched = (line: string, kcal: number, grams: number): LineMatch => ({ line, status: 'matched', food: 'USDA row', confidence: 'high', grams, gramsFrom: 'text', per100: { kcal, p: 20, c: 10, f: 5 } }) as LineMatch;
const lines: LineMatch[] = [matched('a', 200, 400), matched('b', 100, 300), { line: 'salt to taste', status: 'skip' } as LineMatch, { line: 'c', status: 'none' } as LineMatch, matched('d', 900, 14)];

describe('ingredientOf', () => {
  it('splits a leading amount from the rest, and leaves a line with none whole', () => {
    expect(ingredientOf('400 g chicken breast')).toEqual({ n: 'chicken breast', amt: '400 g' });
    expect(ingredientOf('1 1/2 cups rice')).toEqual({ n: 'rice', amt: '1 1/2 cups' });
    expect(ingredientOf('400g broccoli')).toEqual({ n: 'broccoli', amt: '400g' });
    expect(ingredientOf('2 chicken breasts, 400 g')).toEqual({ n: 'chicken breasts, 400 g', amt: '2' });
    expect(ingredientOf('½ tsp salt')).toEqual({ n: 'salt', amt: '½ tsp' });
    expect(ingredientOf('olive oil')).toEqual({ n: 'olive oil' });
    expect(ingredientOf('x'.repeat(200)).n).toHaveLength(80);
  });
  it('the text Fill nutrition reads from the saved rows is the draft line itself', () => {
    const r = recipeFromDraft(draft, undefined);
    expect(fillLines({ ing: r.ing })).toEqual(draft.lines);
  });
});

describe('priceFromResolve', () => {
  it('works the numbers out per serving from the matched rows only, with the n of m mark', () => {
    const p = priceFromResolve({ ok: true, lines, left: 4, max: 5 }, draft);
    expect(p.s).toBe('done');
    if (p.s !== 'done') return;
    expect(p.filled.kcal).toBe(Math.round((800 + 300 + 126) / 2)); // 200 x 4, 100 x 3, 900 x 0.14, over 2 servings
    expect(p.filled.est).toEqual({ of: 3, n: 4 }); // the skipped line cannot count; the unmatched one could
    expect(numbersLine(p.filled)).toMatch(/^\d+ kcal · [\d.]+ g protein · [\d.]+ g carbs · [\d.]+ g fat$/);
  });
  it('is none when nothing could be counted, and carries a plain reason when the fill failed', () => {
    expect(priceFromResolve({ ok: true, lines: [{ line: 'x', status: 'none' } as LineMatch], left: null, max: null }, draft)).toEqual({ s: 'none', missed: ['x'] });
    expect(priceFromResolve({ ok: false, reason: 'cap', retryAfterSec: 3600 }, draft)).toEqual({ s: 'failed', reason: 'cap', retryAfterSec: 3600 });
    expect(priceFromResolve({ ok: false, reason: 'offline' }, draft)).toEqual({ s: 'failed', reason: 'offline', retryAfterSec: null });
  });
});

describe('priceLine and canPrice', () => {
  const done = priceFromResolve({ ok: true, lines, left: null, max: null }, draft);
  it('says what is known, and a failure still says it can be saved', () => {
    expect(priceLine({ s: 'pricing' }, true)).toMatch(/Working out/);
    expect(priceLine(done, true)).toBe('Estimated from USDA, per serving · 3 of 4 counted');
    expect(priceLine({ s: 'failed', reason: 'cap', retryAfterSec: 7200 }, true)).toMatch(/daily limit.*about 2 hours.*still save it/);
    expect(priceLine({ s: 'failed', reason: 'offline', retryAfterSec: null }, true)).toMatch(/offline.*still save it/);
    expect(priceLine({ s: 'none' }, true)).toMatch(/still save it/);
    expect(priceLine(undefined, false)).toBe('');
    expect(priceLine(undefined, true)).toMatch(/not worked out yet/);
  });
  it('offers the numbers again only when there is no answer here (tried) or the fill failed; never after an answer, even one that counted nothing (one fill per draft)', () => {
    const cases: [Price | undefined, boolean, boolean][] = [[undefined, false, false], [undefined, true, true], [{ s: 'pricing' }, true, false], [done, true, false], [{ s: 'none' }, true, false], [{ s: 'failed', reason: 'offline', retryAfterSec: null }, true, true]];
    for (const [p, tried, want] of cases) expect(canPrice(p, tried), JSON.stringify([p?.s, tried])).toBe(want);
  });
});

describe('recipeFromDraft', () => {
  it('without numbers still makes a savable custom recipe with no kcal and no mark', () => {
    for (const price of [undefined, { s: 'none' } as Price, { s: 'failed', reason: 'cap', retryAfterSec: null } as Price]) {
      const r = recipeFromDraft(draft, price);
      expect(r).toMatchObject({ n: 'Chicken bowl', cat: 'other', servings: 2, minutes: 25, steps: ['Cook.'] });
      expect(r).not.toHaveProperty('kcal');
      expect(r).not.toHaveProperty('est');
      expect(normRecipe({ id: 'x', ...r })).not.toBeNull();
      expect(r).not.toHaveProperty('from');
    }
  });
  it('with numbers carries them per serving with the Estimated mark, and they come only from the fill', () => {
    const price = priceFromResolve({ ok: true, lines, left: null, max: null }, draft);
    const r = recipeFromDraft(draft, price);
    expect(r.kcal).toBe(613);
    expect(r.est).toEqual({ of: 3, n: 4 });
    expect(normRecipe({ id: 'x', ...r })).toMatchObject({ kcal: 613, est: { of: 3, n: 4 } });
  });
});

describe('savedLine', () => {
  const done = { s: 'done' } as Price;
  it('says without numbers only when it knows the save had none', () => {
    expect(savedLine(false, done)).toBe('Saved to Recipes, without numbers. You can change it there.');
    expect(savedLine(true, { s: 'none' })).toBe('Saved to Recipes. You can change it there.');
    expect(savedLine(null, { s: 'none' })).toMatch(/without numbers/);
    expect(savedLine(null, done)).not.toMatch(/without/);
  });
  it('says nothing about numbers for a restored card (no tap seen, no price)', () => {
    expect(savedLine(null, undefined)).toBe('Saved to Recipes. You can change it there.');
  });
});

describe('a draft with a category, a unit and saved-food links (brief assistant-recipe-gaps)', () => {
  const wings = cleanRecipeDraft({ name: 'Honey Sriracha wings', category: 'protein', servings: 12, unit: 'Wing', plural: 'wings', lines: [{ text: '2 lb chicken wings' }, { text: '1 tbsp green marinade seasoning', food_id: 'marinade' }] }, new Set(['marinade'])).event!;
  it('is saved in its category with the unit, the chosen usual amount and a link with no amount, and survives the recipe cleaner', () => {
    const r = recipeFromDraft(wings, undefined, { usual: 10, recipes: [{ id: 'marinade' }] });
    expect(r).toMatchObject({ cat: 'protein', unit: 'wing', plural: 'wings', usual: 10, servings: 12 });
    expect(r.ing[1]).toEqual({ n: 'green marinade seasoning', amt: '1 tbsp', rid: 'marinade' });
    expect(normRecipe({ ...r, id: 'w' })).toMatchObject({ unit: 'wing', plural: 'wings', usual: 10 });
  });
  it('saves a line without its link once that food is gone, and a glaze goes under Sauces', () => {
    expect(recipeFromDraft(wings, undefined, { recipes: [] }).ing[1]).not.toHaveProperty('rid');
    expect(recipeFromDraft(cleanRecipeDraft({ name: 'Glaze', category: 'sauces', servings: 4, lines: ['3 tbsp honey'] }).event!, undefined).cat).toBe('sauces');
  });
  it('takes no ready-made category, no "serving" as a unit, and reads a kept draft back with its links', () => {
    const e = cleanRecipeDraft({ name: 'x', category: 'ready', unit: 'servings', usual: 2.3, servings: 2, lines: ['1 egg'] }).event!;
    expect(e).not.toHaveProperty('cat');
    expect(e).not.toHaveProperty('unit');
    expect(e).not.toHaveProperty('usual');
    expect(cleanRecipeDraft(wings).event).toEqual(wings);
  });
  it('names the lines that were not counted, but not a skipped one', () => {
    expect(priceFromResolve({ ok: true, lines, left: null, max: null }, draft)).toMatchObject({ s: 'done', missed: ['c'] });
    expect(priceLine(priceFromResolve({ ok: true, lines, left: null, max: null }, draft), true, 'wing')).toMatch(/per wing/);
  });
  it('suggests about a third of the protein target: whole pieces, half servings, nothing for a sauce or with no target', () => {
    expect(suggestUsual({ cat: 'protein', unit: 'wing', servings: 12 }, 4.4, 125)).toBe(9);
    expect(suggestUsual({ cat: 'carbs', servings: 4 }, 5, 125)).toBeNull(); // 8.5 servings of a 4-serving dish is more than it makes
    expect(suggestUsual({ cat: 'protein', servings: 12 }, 30, 125)).toBe(1.5);
    expect(suggestUsual({ cat: 'sauces', servings: 12 }, 2, 125)).toBeNull();
    expect(suggestUsual({ cat: 'protein', servings: 12 }, 30, null)).toBeNull();
    expect(suggestUsual({ cat: 'protein', servings: 12 }, 0.5, 125)).toBeNull();
    expect([typedUsual('10'), typedUsual('2,5'), typedUsual('2.3'), typedUsual(''), typedUsual('0'), typedUsual('abc')]).toEqual([10, 2.5, 2.5, null, null, null]);
  });
  it('reads today\'s protein target and what is left from the log', () => {
    const cfg = { diet: { protein: 125, kcal: 2000 } } as never;
    const entries = [{ id: 'e', d: '2027-01-01', n: 'x', kcal: 100, p: 25 }] as never;
    expect(proteinToday({ cfg, entries, recipes: [], body: [], today: '2027-01-01' })).toEqual({ target: 125, left: 100 });
    expect(proteinToday({ cfg: {} as never, entries: [], recipes: [], body: [], today: '2027-01-01' })).toEqual({ target: null, left: null });
  });
});

describe('cardAmount: the box and the protein line on a card', () => {
  const event = { cat: 'protein' as const, unit: 'wing', plural: 'wings', servings: 12 };
  it('takes the typed amount, then what was said, then the suggestion, and says what is left after what was eaten and planned', () => {
    const today = { target: 125, left: 40 };
    expect(cardAmount({ event, protein: 8.7, today })).toEqual({ usual: 5, note: '8.7 g of protein per wing. About a third of your 125 g a day is 5 wings. 40 g of protein left today after what you’ve eaten and planned.' });
    expect(cardAmount({ typed: 10, event: { ...event, usual: 6 }, protein: 8.7, today }).usual).toBe(10);
    expect(cardAmount({ event: { ...event, usual: 6 }, protein: 8.7, today }).usual).toBe(6);
    expect(cardAmount({ event, protein: 8.7, today: { target: 125, left: 0 } }).note).toContain('covers your protein target');
    expect(cardAmount({ event, protein: null, today: null })).toEqual({ usual: null, note: '' });
  });
});
