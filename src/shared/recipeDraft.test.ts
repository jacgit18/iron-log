import { describe, expect, it } from 'vitest';
import { cleanRecipeDraft, readRecipeEvent, withoutClaims } from './recipeDraft.js';

const ok = { name: 'Chicken and rice bowl', servings: 2, lines: ['2 chicken breasts, 400 g', '1 cup rice', 'olive oil'], steps: ['Cook the rice.', 'Sear the chicken.'], minutes: 30 };

describe('cleanRecipeDraft (brief recipe-draft, ADR 205)', () => {
  it('keeps a good draft as it is', () => {
    expect(cleanRecipeDraft(ok)).toEqual({ event: { ...ok, extra: 0 }, dropped: 0 });
  });
  it('removes any calorie or nutrient claim the model wrote, and keeps the amounts of food', () => {
    const { event } = cleanRecipeDraft({ name: 'High-protein bowl (450 kcal)', servings: 2, lines: ['200 g chicken breast (about 330 kcal)', '30 g protein powder', '1 cup rice, 200 calories'], steps: ['Eat. This has 45 g protein and 600 kcal per serving.', 'Protein: 40 g'] });
    expect(event?.name).toBe('High-protein bowl');
    expect(event?.lines).toEqual(['200 g chicken breast', '30 g protein powder', '1 cup rice']);
    expect(event?.steps).toEqual(['Eat. This has and per serving.']);
    expect(JSON.stringify(event)).not.toMatch(/kcal|calories|\b45 g protein/);
  });
  it('drops a line that is only a claim and blank lines, and counts them', () => {
    const r = cleanRecipeDraft({ ...ok, lines: ['500 kcal', '  ', 'rice', 7, null] });
    expect(r.event?.lines).toEqual(['rice']);
    expect(r.dropped).toBe(2); // the claim-only line and the blank one; a non-text item is never read
  });
  it('cuts to 20 lines (and says how many were over), 8 steps, a name of 80 and a line of 140', () => {
    const many = Array.from({ length: 23 }, (_, i) => `${i + 1} g thing ${i}`);
    const r = cleanRecipeDraft({ name: 'x'.repeat(200), servings: 4, lines: [...many, 'y'.repeat(300)].slice(0, 22), steps: Array.from({ length: 12 }, (_, i) => `step ${i}`) });
    expect(r.event?.lines).toHaveLength(20);
    expect(r.event?.extra).toBe(2);
    expect(r.event?.steps).toHaveLength(8);
    expect(r.event?.name).toHaveLength(80);
    expect(cleanRecipeDraft({ ...ok, lines: ['z'.repeat(300)] }).event?.lines[0]).toHaveLength(140);
  });
  it('rounds servings and caps them at 24; no usable servings, name or line makes no card', () => {
    expect(cleanRecipeDraft({ ...ok, servings: 2.6 }).event?.servings).toBe(3);
    expect(cleanRecipeDraft({ ...ok, servings: 100 }).event?.servings).toBe(24);
    for (const bad of [{ servings: 0 }, { servings: '2' }, { servings: undefined }, { name: '  ' }, { name: '300 kcal' }, { lines: [] }, { lines: 'rice' }]) expect(cleanRecipeDraft({ ...ok, ...bad }).event, JSON.stringify(bad)).toBeNull();
    expect(cleanRecipeDraft(null).event).toBeNull();
    expect(cleanRecipeDraft([]).event).toBeNull();
  });
  it('minutes only from 1 to 1440, whole', () => {
    expect(cleanRecipeDraft({ ...ok, minutes: 0 }).event).not.toHaveProperty('minutes');
    expect(cleanRecipeDraft({ ...ok, minutes: 2000 }).event).not.toHaveProperty('minutes');
    expect(cleanRecipeDraft({ ...ok, minutes: 12.4 }).event?.minutes).toBe(12);
  });
  it('strips control characters and squeezes spaces; ignores unknown fields such as calories', () => {
    const r = cleanRecipeDraft({ ...ok, name: 'Bowl\u0000\n  one', kcal: 500, calories: 500, protein: 40 });
    expect(r.event?.name).toBe('Bowl one');
    expect(r.event).not.toHaveProperty('kcal');
    expect(r.event).not.toHaveProperty('protein');
  });
});

describe('withoutClaims', () => {
  it('removes only a number directly in front of an energy unit or grams of a nutrient, and leaves real food in brackets and steps (review of PR 1243)', () => {
    expect(withoutClaims('1 can coconut milk (14 oz, full fat)', false)).toBe('1 can coconut milk (14 oz, full fat)');
    expect(withoutClaims('quinoa (150 g, high in protein)', false)).toBe('quinoa (150 g, high in protein)');
    expect(withoutClaims('Stir in 20 g fat free yogurt')).toBe('Stir in 20 g fat free yogurt');
    expect(withoutClaims('Stir in 20 g fat-free yogurt')).toBe('Stir in 20 g fat-free yogurt');
    expect(withoutClaims('200 g chicken breast (about 450 kcal)', false)).toBe('200 g chicken breast');
    expect(withoutClaims('200 g chicken breast (40 g protein, 450 kcal per serving)', false)).toBe('200 g chicken breast');
    expect(withoutClaims('rice (150 g, about 200 kcal)', false)).toBe('rice (150 g)');
  });
  it('keeps food words that look like claims and removes dangling punctuation', () => {
    expect(withoutClaims('30 g protein powder', true)).toBe('30 g protein powder');
    expect(withoutClaims('Serves 2 - 600 kcal each.')).toBe('Serves 2 - each.');
    expect(withoutClaims('')).toBe('');
  });
});

describe('readRecipeEvent', () => {
  it('reads back what clean made, keeping the extra count, and refuses anything else', () => {
    const made = cleanRecipeDraft({ ...ok, lines: Array.from({ length: 22 }, (_, i) => `${i + 1} egg`) }).event!;
    expect(readRecipeEvent(JSON.parse(JSON.stringify(made)))).toEqual(made);
    expect(readRecipeEvent({ ...made, extra: -3 })?.extra).toBe(0);
    expect(readRecipeEvent({ name: 'x' })).toBeNull();
    expect(readRecipeEvent('no')).toBeNull();
  });
  it('cleans a stored event again: a claim in it is removed', () => {
    expect(readRecipeEvent({ ...ok, name: 'Bowl 500 kcal' })?.name).toBe('Bowl');
  });
});

describe('withoutClaims hyphenated nutrient words', () => {
  it('keeps a bracket that holds fat-free or low-fat, still strips a real claim', () => {
    expect(withoutClaims('1 cup yogurt (2 tbsp fat-free)', false)).toBe('1 cup yogurt (2 tbsp fat-free)');
    expect(withoutClaims('1 cup milk (1 cup low-fat)', false)).toBe('1 cup milk (1 cup low-fat)');
    expect(withoutClaims('1 cup milk (about 8 g fat)', false)).toBe('1 cup milk');
  });
});

describe('more pieces than the card can count (review of PR 1255)', () => {
  it('drops the unit, so a serving is not called one piece when 36 cookies were cut to 24', () => {
    const e = cleanRecipeDraft({ name: 'Cookies', servings: 36, unit: 'cookie', plural: 'cookies', usual: 2, lines: ['200 g flour'] }).event!;
    expect(e.servings).toBe(24);
    expect(e).not.toHaveProperty('unit');
    expect(e).not.toHaveProperty('plural');
    expect(e).not.toHaveProperty('usual');
  });
});
