import { describe, expect, it } from 'vitest';
import { cleanRecipeDraft } from '../shared/recipeDraft.js';
import type { LineMatch } from '../shared/ingredientMatch.js';
import { normRecipe } from '../shared/recipes.js';
import { canPrice, ingredientOf, numbersLine, priceFromResolve, priceLine, recipeFromDraft, savedLine, type Price } from './recipeDraftState.js';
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
    expect(priceFromResolve({ ok: true, lines: [{ line: 'x', status: 'none' } as LineMatch], left: null, max: null }, draft)).toEqual({ s: 'none' });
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
