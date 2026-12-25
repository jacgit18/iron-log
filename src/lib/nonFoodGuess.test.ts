import { describe, expect, it } from 'vitest';
import { looksNonFood } from './nonFoodGuess.js';

describe('looksNonFood', () => {
  it('finds household words as whole words, whatever the case or punctuation', () => {
    for (const n of ['Dish soap', 'DAWN DISH SOAP', 'Paper towels', 'Trash bags, 30 ct', 'Aluminum foil', 'Dental floss', 'AA batteries', 'Toothpaste', 'Laundry detergent', 'Light bulbs']) expect(looksNonFood(n), n).toBe(true);
  });
  it('leaves foods alone, including names that only contain a household word inside another word', () => {
    for (const n of ['Chicken thighs', 'Sponge cake', 'Garlic bulb', 'Tortilla wrap', 'Foiled again pasta', 'Razor clams', 'Foil wrapped chocolate', 'Cotton candy floss', 'Soapberry tea', 'Whole milk', 'Rice']) expect(looksNonFood(n), n).toBe(false);
  });
  it('is false for an empty name', () => {
    expect(looksNonFood('')).toBe(false);
    expect(looksNonFood('   ')).toBe(false);
  });
});
