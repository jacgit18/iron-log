import { describe, expect, it } from 'vitest';
import type { Recipe } from '../types.ts';
import { plannedAmount, planStart } from './plannedAmount.js';

const food = (over: Partial<Recipe> = {}): Recipe => ({ id: 'a', n: 'Rice cube', cat: 'ready', servings: 1, kcal: 200, p: 5, ...over } as Recipe);

describe('planStart', () => {
  it('starts at the usual amount', () => { expect(planStart(food({ usual: 2 }))).toBe(2); });
  it('keeps half and whole steps', () => {
    expect(planStart(food({ usual: 0.5 }))).toBe(0.5);
    expect(planStart(food({ usual: 1 }))).toBe(1);
    expect(planStart(food({ usual: 10 }))).toBe(10);
  });
  it('caps a usual above 10 at 10', () => { expect(planStart(food({ usual: 11 }))).toBe(10); });
  it('is 1 with no usual or no food', () => {
    expect(planStart(food())).toBe(1);
    expect(planStart(undefined)).toBe(1);
  });
  it('rounds a usual under 0.5 up to 0.5 (the smallest planned portion)', () => { expect(planStart(food({ usual: 0.25 }))).toBe(0.5); });
  it('rounds an odd usual to a half step', () => { expect(planStart(food({ usual: 2.3 }))).toBe(2.5); });
});

describe('plannedAmount', () => {
  const cube = food({ unit: 'cube' });
  it('reads in the unit, singular at 1 and plural otherwise', () => {
    expect(plannedAmount(2, cube)).toBe(' · 2 cubes');
    expect(plannedAmount(1, cube)).toBe(' · 1 cube');
    expect(plannedAmount(0.5, cube)).toBe(' · 0.5 cubes');
    expect(plannedAmount(2.5, cube)).toBe(' · 2.5 cubes');
  });
  it('uses a typed plural', () => { expect(plannedAmount(2, food({ unit: 'loaf', plural: 'loaves' }))).toBe(' · 2 loaves'); });
  it('is unchanged without a unit: × n, nothing at 1', () => {
    expect(plannedAmount(2, food())).toBe(' × 2');
    expect(plannedAmount(0.5, food())).toBe(' × 0.5');
    expect(plannedAmount(1, food())).toBe('');
    expect(plannedAmount(2, undefined)).toBe(' × 2');
  });
});
