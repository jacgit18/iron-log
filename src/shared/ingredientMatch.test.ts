import { describe, expect, it } from 'vitest';
import { bracketGrams, cleanAnswer, cleanLineMatch, cleanLines, cleanPicks, cleanPlan, cleanTerm, confidenceOf, hasAmount, isSaltOnly, leadingGrams, MAX_LINE, MAX_LINES, normalizeLine, rankForTerm, termMatchesLine, termScore, statesOwnAmount, textGrams, textVolumeMl } from './ingredientMatch.js';

const hit = { id: 7, name: 'Flour, wheat', kcal: 360, p: 10, c: 76, f: 1, micro: { iron: 4.6 } };
const ok = { status: 'matched', fdcId: 7, food: 'Flour, wheat', grams: 100, gramsFrom: 'text', confidence: 'high', per100: hit };

describe('cleanLines', () => {
  it('squeezes, cuts and keeps order', () => {
    expect(cleanLines(['  2   eggs ', 'x'.repeat(200)])).toEqual(['2 eggs', 'x'.repeat(MAX_LINE)]);
  });
  it('refuses a bad shape, an empty line and too many', () => {
    expect(cleanLines('eggs')).toBeNull();
    expect(cleanLines([])).toBeNull();
    expect(cleanLines(['eggs', ' '])).toBeNull();
    expect(cleanLines(['eggs', 3])).toBeNull();
    expect(cleanLines(Array(MAX_LINES + 1).fill('egg'))).toBeNull();
    expect(cleanLines(Array(MAX_LINES).fill('egg'))).toHaveLength(MAX_LINES);
  });
});

describe('normalizeLine', () => {
  it('ignores case, spacing and a trailing stop', () => expect(normalizeLine(' 2  Eggs, ')).toBe(normalizeLine('2 eggs')));
});

describe('grams from the text', () => {
  it.each([
    ['½ cup (100 g) all-purpose flour', 100],
    ['1 cup [120 g, sifted] flour', 120],
    ['2 cups (1 lb) sugar', 453.6],
    ['1 cup (about 100 g) flour', null],
    ['1 cup (100-120 g) flour', null],
    ['2 cups flour', null],
    ['2 (14 oz) cans tomatoes', 793.8],
    ['3 cans (14 oz) beans', 1190.7],
    ['1 (8 oz) package cream cheese', 226.8],
    ['2 cups (240 g) milk', 240],
    ['2-3 (14 oz) cans tomatoes', null],
    ['100 (100 oz) cans', null],
  ])('bracket: %s', (line, g) => expect(bracketGrams(line)).toBe(g));
  it.each([
    ['200 g flour', 200], ['½ lb butter', 226.8], ['1 1/2 kg potatoes', 1500], ['8 oz cream cheese', 226.8], ['1.5 lb beef', 680.4],
    ['2-3 oz ham', null], ['2 cups flour', null], ['100 grams', 100], ['6000 g water', null], ['0 g salt', null], ['1 lb 4 oz beef', 567], ['1 kg 200 g flour', 1200], ['1 lb 2 cups', 453.6], ['1 lb 4 g beef', null],
  ])('leading: %s', (line, g) => expect(leadingGrams(line)).toBe(g));
  it('reads a leading metric volume and says when a line states its own amount (ADR 204 gap)', () => {
    expect(['5 L stock', '2.5 litres cream', '750 ml milk', '1,5 l water', 'stock, 5 L', '3 cups stock', '5 Lemons', '5,000 ml stock', '6,000 ml stock', '1,000 ml milk', '5000 ml stock', '5.1 L stock', '1.2.3 L x'].map(textVolumeMl)).toEqual([5000, 2500, 750, 1500, null, null, null, 5000, 6000, 1000, 5000, 5100, null]);
    expect(['5 L stock', '5 kg flour', '6 L stock', '80 pound pig', 'a vat of stock', '5,000 ml stock', '6,000 ml stock', '5000 ml stock', '5.1 L stock'].map(statesOwnAmount)).toEqual([true, true, false, false, false, true, false, true, false]);
  });
  it('leading weight wins over brackets', () => expect(textGrams('200 g flour (1 lb)')).toBe(200));
});

describe('hasAmount', () => {
  it.each([['2 eggs', true], ['½ cup milk', true], ['a pinch of salt', false], ['an onion', false], ['One medium onion', true], ['Olive oil', false], ['Salt', false]])('%s', (line, yes) => expect(hasAmount(line)).toBe(yes));
});

describe('termMatchesLine', () => {
  it.each([['eggs', '2 large eggs', true], ['egg, whole, raw', '2 large eggs', true], ['onions, raw', '1 medium onion', true], ['lard', '2 large eggs', false], [null, 'eggs', false], ['ab', 'ab', false]])('%s for %s', (term, line, yes) => expect(termMatchesLine(term, line)).toBe(yes));
  it('keeps the retry flag on none and nowhere else', () => {
    expect(cleanLineMatch({ status: 'none', retry: true }, 'l')).toEqual({ line: 'l', status: 'none', retry: true });
    expect(cleanLineMatch({ status: 'skip', retry: true }, 'l')).toEqual({ line: 'l', status: 'skip' });
  });
});

describe('rankForTerm: USDA answers ordered for the term (names as USDA gave them, 2026-11-16)', () => {
  const food = (name: string) => ({ name });
  const top = (term: string, names: string[], n: number) => rankForTerm(term, names.map(food)).slice(0, n).map(f => f.name);
  it('puts whole milk in the shown foods, where USDA had it at place 27', () => {
    const usda = ['Cheese, mozzarella, whole milk', 'Cheese, ricotta, whole milk', 'Milk, buttermilk, fluid, whole', 'Yogurt, plain, whole milk', 'Cheese, feta, whole milk, crumbled', 'Yogurt, Greek, fruit, whole milk',
      'Milk, dry, whole, with added vitamin D', 'Crackers, milk', 'Candies, milk chocolate', 'Milk, whole, 3.25% milkfat, with added vitamin D'];
    const shown = top('milk, whole', usda, 3);
    expect(shown).toContain('Milk, whole, 3.25% milkfat, with added vitamin D');
    expect(shown).not.toContain('Cheese, mozzarella, whole milk');
    // The dried form is not what "milk" means: it comes after the fluid ones.
    expect(top('milk, whole', usda, 10).indexOf('Milk, dry, whole, with added vitamin D')).toBeGreaterThan(top('milk, whole', usda, 10).indexOf('Milk, whole, 3.25% milkfat, with added vitamin D'));
  });
  it('puts the whole potato before its skin', () => {
    const usda = ['Potatoes, raw, skin', 'Potatoes, flesh and skin, raw', 'Sweet potato leaves, raw', 'Potatoes, gold, without skin, raw', 'Potatoes, red, flesh and skin, raw'];
    const shown = top('potatoes, raw', usda, 5);
    expect(shown[0]).not.toBe('Potatoes, raw, skin');
    expect(shown.indexOf('Potatoes, flesh and skin, raw')).toBeLessThan(shown.indexOf('Potatoes, raw, skin'));
    expect(shown.at(-1)).toBe('Sweet potato leaves, raw');
  });
  it('puts rolled oats first, ahead of the rolls and the oat bran', () => {
    const usda = ['Rolls, dinner, oat bran', 'Oats, whole grain, rolled, old fashioned', 'Oats, puffed', 'Oil, oat', 'Rolls, french', 'Bagels, oat bran'];
    expect(top('oats, rolled', usda, 1)).toEqual(['Oats, whole grain, rolled, old fashioned']);
  });
  it('meets singular and plural terms, and sinks a lead that is a made-over form (apple juice, tomato powder)', () => {
    const apples = ['Apple juice, canned', 'Applesauce, canned', 'Apples, raw, with skin', 'Apples, dehydrated (low moisture)'];
    expect(top('apple, raw', apples, 1)).toEqual(['Apples, raw, with skin']);
    expect(top('apples, raw', apples, 1)).toEqual(['Apples, raw, with skin']);
    expect(top('olive oil', ['Olives, ripe, canned', 'Oil, olive, salad or cooking', 'Olive oil'], 1)).toEqual(['Olive oil']);
    expect(top('tomatoes, raw', ['Tomato powder', 'Tomatoes, sun-dried', 'Tomatoes, red, ripe, raw, year round average'], 1)).toEqual(['Tomatoes, red, ripe, raw, year round average']);
  });
  it('does not prefer a short name: equal scores keep USDA\'s order', () => {
    expect(top('tomatoes, raw', ['Tomatoes, red, ripe, raw, year round average', 'Tomatoes, green, raw'], 1)).toEqual(['Tomatoes, red, ripe, raw, year round average']);
  });
  it('keeps a part or form the term asks for, keeps USDA\'s order between equals, and never drops a food', () => {
    expect(termScore('milk, dry', 'Milk, dry, whole, with added vitamin D')).toBeGreaterThan(termScore('milk, dry', 'Milk, whole, 3.25% milkfat, with added vitamin D'));
    expect(top('eggs', ['Egg, whole, raw, fresh', 'Egg, whole, raw, frozen'], 2)[0]).toBe('Egg, whole, raw, fresh');
    expect(top('', ['B', 'A'], 2)).toEqual(['B', 'A']);
    expect(top('zzz', ['B', 'A'], 2)).toHaveLength(2);
  });
  it('keeps every real baking powder inside the shown foods, behind the baking chocolates (names as USDA gave them for "baking powder", 2026-12-31): a bonus that put them first demoted the right food for brown sugar, olive oil, sour cream, ground beef, chicken breast and sweet potato, so the pick step chooses among them', () => {
    const usda = ['Baking chocolate, mexican, squares', 'Baking chocolate, unsweetened, liquid', 'Baking chocolate, unsweetened, squares', 'Leavening agents, baking powder, low-sodium',
      'Leavening agents, baking powder, double-acting, straight phosphate', 'Leavening agents, baking powder, double-acting, sodium aluminum sulfate', 'Baobab powder', 'Tomato powder'];
    const shown = top('baking powder', usda, 8).slice(0, 8);
    expect(shown.filter(n => n.startsWith('Leavening agents, baking powder'))).toHaveLength(3);
  });
});

describe('isSaltOnly', () => {
  it.each([['salt', true], ['Salt, table', true], ['sea salt', true], ['salt, kosher', true], ['iodized table salt', true], [null, false], ['', false],
    ['salt pork', false], ['butter, salted', false], ['salmon, raw', false], ['cod, salted, dried', false], ['pretzels, hard, plain, salted', false]])('%s is %s', (term, want) => {
    expect(isSaltOnly(term)).toBe(want);
  });
});

describe('confidenceOf', () => {
  it('is high only for text or converted grams on an exact pick', () => {
    expect(confidenceOf('text', false)).toBe('high');
    expect(confidenceOf('converted', false)).toBe('high');
    expect(confidenceOf('converted', true)).toBe('low');
    expect(confidenceOf('guess', false)).toBe('low');
  });
});

describe('model answers are checked', () => {
  it('cleanTerm blanks brackets and keeps the search rule', () => {
    expect(cleanTerm('baking apples (granny smith)')).toBe('baking apples granny smith');
    expect(cleanTerm('a')).toBeNull();
    expect(cleanTerm(5)).toBeNull();
  });
  it('a spice under a gram keeps its grams, an amount under 0.1 g does not (owner eval rerun 2026-12-31: "¼ tsp nutmeg" ended as try again every time)', () => {
    const grams = (g: number) => cleanPlan({ lines: [{ term: 'nutmeg, ground', grams: g, gramsFrom: 'converted' }] }, 1)![0]!.grams;
    expect([0.6, 0.1, 0.04, 0, 1, 5].map(grams)).toEqual([0.6, 0.1, null, null, 1, 5]);
    expect(leadingGrams('0.5 g saffron')).toBe(0.5);
  });

  it('cleanPlan needs one entry per line and drops grams out of range', () => {
    expect(cleanPlan({ lines: [] }, 1)).toBeNull();
    expect(cleanPlan({ lines: [{ term: 'eggs', grams: 6000, gramsFrom: 'text' }, { skip: true }, 'junk'] }, 3)).toEqual([
      { skip: false, term: 'eggs', grams: null, gramsFrom: 'text', over: true },
      { skip: true, term: null, grams: null, gramsFrom: 'guess', over: false },
      { skip: false, term: null, grams: null, gramsFrom: 'guess', over: false },
    ]);
  });
  it('cleanPlan marks an amount at the 5000 g cap as over (the model clamps to the range the prompt gives it), and 4999.9 is still an amount', () => {
    const [capped, under, zero] = cleanPlan({ lines: [{ term: 'pork', grams: 5000, gramsFrom: 'converted' }, { term: 'pork', grams: 4999.9, gramsFrom: 'converted' }, { term: 'pork', grams: 0, gramsFrom: 'guess' }] }, 3)!;
    expect([capped!.grams, capped!.over]).toEqual([null, true]);
    expect([under!.grams, under!.over]).toEqual([4999.9, false]);
    expect([zero!.grams, zero!.over]).toEqual([null, false]); // too small is a poor answer to retry, not a huge line
  });
  it('cleanPicks keeps only ids that were shown for that line', () => {
    const shown = new Map([[0, new Set([7, 8])], [1, new Set([9])]]);
    const picks = cleanPicks({ picks: [{ i: 0, id: 8, approximate: false }, { i: 1, id: 7 }, { i: 5, id: 9 }, { i: 0, id: 7 }] }, shown);
    expect(picks.get(0)).toEqual({ id: 8, approximate: false });
    expect(picks.get(1)).toEqual({ id: null, approximate: true });
    expect(picks.has(5)).toBe(false);
  });
});

describe('cleanLineMatch', () => {
  it('keeps a good match', () => expect(cleanLineMatch(ok, '100 g flour')).toEqual({ line: '100 g flour', ...ok }));
  it.each([
    ['grams out of range', { ...ok, grams: 9000 }],
    ['grams zero', { ...ok, grams: 0 }],
    ['food id not the per-100 row', { ...ok, fdcId: 8 }],
    ['no per-100 row', { ...ok, per100: undefined }],
    ['unknown grams source', { ...ok, gramsFrom: 'magic' }],
    ['no confidence', { ...ok, confidence: undefined }],
    ['junk', 'x'],
  ])('a matched line with %s becomes none', (_n, raw) => expect(cleanLineMatch(raw, 'l')).toEqual({ line: 'l', status: 'none' }));
  it('keeps skip', () => expect(cleanLineMatch({ status: 'skip', fdcId: 3 }, 'water')).toEqual({ line: 'water', status: 'skip' }));
  it('cleanAnswer is one per line sent or nothing', () => {
    expect(cleanAnswer({ lines: [ok] }, ['a', 'b'])).toBeNull();
    expect(cleanAnswer({ lines: [ok, { status: 'none' }] }, ['a', 'b'])?.map(m => m.status)).toEqual(['matched', 'none']);
  });
});
