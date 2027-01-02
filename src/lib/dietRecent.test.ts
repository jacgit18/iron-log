import { describe, expect, it } from 'vitest';
import type { DietEntry, Recipe } from '../types.ts';
import { QUICK_MAX, existingReady, findStart, quickItems } from './dietRecent.js';

const rec = (id: string, n: string, extra: Partial<Recipe> = {}): Recipe => ({ id, n, cat: 'ready', ing: [], steps: [], kcal: 100, p: 5, ...extra });
const ate = (id: string, d: string, from: string): DietEntry => ({ id, d, n: from, kcal: 100, p: 5, from });

describe('quickItems', () => {
  it('puts starred first, then the most recently logged', () => {
    const recipes = [rec('a', 'Apple'), rec('b', 'Bread'), rec('c', 'Chili', { fav: true }), rec('d', 'Dates', { fav: true })];
    const entries = [ate('1', '2026-11-01', 'a'), ate('2', '2026-11-05', 'b'), ate('3', '2026-11-02', 'c'), ate('4', '2026-11-06', 'd')];
    expect(quickItems(entries, recipes).map(i => i.id)).toEqual(['d', 'c', 'b', 'a']);
  });
  it('uses the newest day an item was logged', () => {
    const recipes = [rec('a', 'Apple'), rec('b', 'Bread')];
    const entries = [ate('1', '2026-11-05', 'a'), ate('2', '2026-11-01', 'a'), ate('3', '2026-11-03', 'b')];
    expect(quickItems(entries, recipes).map(i => i.id)).toEqual(['a', 'b']);
  });
  it('offers a never-logged item only when starred, and skips food without numbers or catalog copies', () => {
    const recipes = [rec('a', 'Apple'), rec('b', 'Bread', { fav: true }), rec('c', 'Cake', { fav: true, kcal: undefined }), rec('d', 'Dip', { from: 'c:12' })];
    const entries = [ate('1', '2026-11-05', 'c'), ate('2', '2026-11-05', 'd')];
    expect(quickItems(entries, recipes).map(i => i.id)).toEqual(['b']);
  });
  it('stops at 8, hides when empty, and marks the starred', () => {
    const recipes = Array.from({ length: 12 }, (_, i) => rec(`r${i}`, `Food ${String(i).padStart(2, '0')}`, { fav: true }));
    expect(quickItems([], recipes)).toHaveLength(QUICK_MAX);
    expect(quickItems([], [rec('a', 'Apple')])).toEqual([]);
    expect(quickItems([], recipes)[0]!.fav).toBe(true);
  });
});

describe('existingReady', () => {
  it('finds a ready-made food by name, case-blind, and ignores recipes', () => {
    const list = [rec('a', 'Oats (Brand)'), rec('b', 'Chili', { cat: 'protein' })];
    expect(existingReady(list, ' oats (brand) ')?.id).toBe('a');
    expect(existingReady(list, 'Chili')).toBeUndefined();
  });
});

describe('findStart', () => {
  const recipes = [rec('a', 'Apple'), rec('b', 'Bread', { fav: true })];
  const entries: DietEntry[] = [{ ...ate('1', '2026-11-07', 'a'), t: 12 }];
  it('today has suggestions for the hour and the recent and favorite foods', () => {
    const s = findStart(entries, recipes, '2026-11-08', '2026-11-08', 12);
    expect(s.full).toBe(false);
    expect(s.suggested.map(f => f.n)).toEqual(['a']);
    expect(s.items.map(i => i.id)).toEqual(['b', 'a']);
  });
  it('an earlier day has recent and favorite foods and no suggestions', () => {
    const s = findStart(entries, recipes, '2026-11-07', '2026-11-08', 12);
    expect(s.suggested).toEqual([]);
    expect(s.items.map(i => i.id)).toEqual(['b', 'a']);
  });
  it('is empty with no history, and full on a day with 20 foods', () => {
    expect(findStart([], [], '2026-11-08', '2026-11-08', 12)).toEqual({ full: false, suggested: [], items: [] });
    const day = Array.from({ length: 20 }, (_, i) => ate(`d${i}`, '2026-11-08', 'a'));
    expect(findStart(day, recipes, '2026-11-08', '2026-11-08', 12)).toEqual({ full: true, suggested: [], items: [] });
  });
});
