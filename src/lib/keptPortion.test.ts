import { describe, expect, it } from 'vitest';
import { keptPortion } from './keptPortion.js';

describe('keptPortion: the unit a recipe form passes through (brief assistant-recipe-gaps)', () => {
  const wings = { servings: 12, unit: 'wing', plural: 'wings', usual: 5 };
  it('keeps the unit and usual amount while Servings is what it was', () => expect(keptPortion(wings, 12)).toEqual({ unit: 'wing', plural: 'wings', usual: 5 }));
  it('drops both once Servings changes, since one serving is no longer one wing', () => expect(keptPortion(wings, 4)).toEqual({}));
  it('keeps the usual amount of a recipe with no unit, and gives nothing for a new recipe', () => {
    expect(keptPortion({ servings: 4, usual: 2 }, 6)).toEqual({ usual: 2 });
    expect(keptPortion(undefined, 4)).toEqual({});
  });
});
