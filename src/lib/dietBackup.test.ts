import { describe, expect, it } from 'vitest';
import { backupScore, shouldWrite } from './autoBackup.js';
import { buildDataFile, parseDataFile } from './export.js';
import { BUILTIN } from './data.js';
import { dataStats } from './entryMerge.js';
import type { DietEntry, DietPart, Snapshot } from '../types.ts';
import { copyEaten } from './moveCopyEaten.js';
import { MAX_DIET_PER_DAY, MAX_PARTS } from '../shared/diet.js';
import { gzipSync } from 'node:zlib';

// Diet safety checks (brief diet-safety-checks): the food log goes into the backup file, comes back out of it whole, counts toward the
// same-day shrink guard, and a restore itself is covered by e2e-sync/diet.spec.js.
const entries = (n: number): DietEntry[] => Array.from({ length: n }, (_, i) => ({ id: `e${i}`, d: '2026-10-30', n: `Food ${i}`, kcal: 300, p: 20, c: 30, f: 8, t: 12 }));
const snap = (diet: DietEntry[]) => ({ cfg: { diet: { kcal: 2900, protein: 160 } }, logs: {}, programs: BUILTIN, library: [], body: [], experiments: [], recipes: [], diet } as unknown as Snapshot);

describe('food log in the backup file', () => {
  it('round trips through the data file with every field, and leaves the key out when there is no log', () => {
    const file = buildDataFile(snap(entries(3)), {});
    const back = parseDataFile(JSON.stringify(file));
    expect(back.diet).toEqual(entries(3));
    expect(back.config.diet).toMatchObject({ kcal: 2900, protein: 160 }); // typed targets ride in the config
    expect('diet' in buildDataFile(snap([]), {})).toBe(false);
  });

  it('keeps the stored portion x of an entry through the data file (brief portion-scaled-micros)', () => {
    const eaten: DietEntry[] = [{ id: 'p1', d: '2026-10-30', n: 'Oats', kcal: 600, p: 30, x: 2.5, micro: { calcium: 300 } }];
    expect(parseDataFile(JSON.stringify(buildDataFile(snap(eaten), {}))).diet).toEqual(eaten);
  });

  it('keeps the meal s of an entry through the data file (button review N8)', () => {
    const eaten: DietEntry[] = [{ id: 'p1', d: '2026-10-30', n: 'Oats', kcal: 600, p: 30, s: 'lunch' }];
    expect(parseDataFile(JSON.stringify(buildDataFile(snap(eaten), {}))).diet).toEqual(eaten);
  });

  it('counts toward the backup score, so a wipe of the food log cannot replace a fuller copy of the same day', () => {
    const full = backupScore(buildDataFile(snap(entries(40)), {}));
    const wiped = backupScore(buildDataFile(snap([]), {}));
    expect(dataStats(parseDataFile(JSON.stringify(buildDataFile(snap(entries(40)), {})))).dietEntries).toBe(40);
    expect(full).toBeGreaterThanOrEqual(40);
    expect(shouldWrite(full, wiped)).toBe(false);
    expect(shouldWrite(full, backupScore(buildDataFile(snap(entries(30)), {})))).toBe(true); // a normal edit still saves
  });
});

describe('At home pin in the backup file (brief ready-made-have-gate)', () => {
  const food = { id: 'yog', n: 'Greek yogurt', cat: 'ready', ing: [], steps: [], kcal: 100, p: 10 };
  const withRecipes = (recipes: unknown[]) => ({ ...snap([]), recipes } as unknown as Snapshot);
  it('keeps a pin and Not tracked on a ready-made food through export and import, and drops a bad one', () => {
    const back = parseDataFile(JSON.stringify(buildDataFile(withRecipes([{ ...food, home: 'i4' }, { ...food, id: 'b', home: '-' }]), {})));
    expect(back.recipes?.map(r => r.home)).toEqual(['i4', '-']);
    const bad = parseDataFile(JSON.stringify(buildDataFile(withRecipes([{ ...food, home: 7 }, { ...food, id: 'b', home: '' }, { ...food, id: 'c', home: 'x'.repeat(61) }]), {})));
    expect(bad.recipes).toHaveLength(3);
    for (const r of bad.recipes ?? []) expect(r).not.toHaveProperty('home');
  });
});

describe('usual amount in the backup file (brief nutrition-usual-portion-field)', () => {
  const meal = { id: 'chili', n: 'Chili', cat: 'protein', ing: [], steps: [], kcal: 400, p: 30, usual: 1.5 };
  const withRecipes = (recipes: unknown[]) => ({ ...snap([]), recipes } as unknown as Snapshot);
  it('keeps a usual amount on a non-ready recipe through export and import, and drops a bad one', () => {
    const back = parseDataFile(JSON.stringify(buildDataFile(withRecipes([meal]), {})));
    expect(back.recipes?.[0]).toMatchObject({ id: 'chili', usual: 1.5 });
    const bad = parseDataFile(JSON.stringify(buildDataFile(withRecipes([{ ...meal, usual: 2.3 }, { ...meal, id: 'b', usual: 100 }, { ...meal, id: 'c', usual: 'x' }]), {})));
    expect(bad.recipes).toHaveLength(3);
    for (const r of bad.recipes ?? []) expect(r).not.toHaveProperty('usual');
    const never = parseDataFile(JSON.stringify(buildDataFile(withRecipes([{ ...meal, usual: 1 }, { ...meal, id: 'b', usual: 0.25 }]), {}))); // the stored field never holds 1, and 0.5 is the least
    expect(never.recipes).toHaveLength(2);
    for (const r of never.recipes ?? []) expect(r).not.toHaveProperty('usual');
  });
});

// Combined entries (brief meal-composer, PR 1): parts ride the data file, Move and Copy, and stay inside the size limits.
const part = (i: number): DietPart => ({ n: `A fairly long saved food name number ${i} with extra words`, from: `recipe-id-${String(i).padStart(12, '0')}`, q: 12.5, u: 'tablespoon', kcal: 9999, p: 999, c: 999, f: 999 });
const combined = (id: string, d: string, parts = MAX_PARTS): DietEntry => ({ id, d, n: 'A with B', kcal: 700, p: 40, c: 60, f: 20, s: 'lunch', parts: Array.from({ length: parts }, (_, i) => part(i)) });

describe('parts of a combined entry in the data file and copies', () => {
  it('round trips through the data file and the byte-for-byte of an entry without parts is unchanged', () => {
    const eaten: DietEntry[] = [combined('c1', '2026-10-30', 3), { id: 'p1', d: '2026-10-30', n: 'Oats', kcal: 600, p: 30 }];
    const text = JSON.stringify(buildDataFile(snap(eaten), {}));
    expect(parseDataFile(text).diet).toEqual(eaten);
    expect(JSON.stringify(parseDataFile(text).diet![1])).toBe(JSON.stringify(eaten[1]));
  });
  it('a copy and a move carry the parts', () => {
    const src = combined('c1', '2026-10-29', 4);
    const copy = copyEaten([src], 'c1', '2026-10-30', '2026-10-30', 'n1', false);
    expect(copy.error).toBeNull();
    expect(copy.list.find(e => e.id === 'n1')!.parts).toEqual(src.parts);
    const moved = copyEaten([src], 'c1', '2026-10-30', '2026-10-30', 'n2', true);
    expect(moved.list).toHaveLength(1);
    expect(moved.list[0]!.parts).toEqual(src.parts);
  });
  it('worst case: a day of 20 entries with 10 parts of the longest numbers stays under the 100 kb request limit, and 400 days of heavy use under the 1 MiB backup limit', () => {
    const KB100 = 100 * 1024, BACKUP_MAX_BYTES = 1024 * 1024; // express.json on /api/commands (server/app.ts) and MAX_BYTES (server/backups.ts)
    const one = JSON.stringify({ list: 'diet_entry', item: combined('c1', '2026-10-30'), position: 100 });
    expect(one.length).toBeLessThan(KB100); // each entry is its own save-list-item command
    const day = Array.from({ length: MAX_DIET_PER_DAY }, (_, i) => combined(`c${i}`, '2026-10-30'));
    expect(JSON.stringify({ items: day }).length).toBeLessThan(KB100); // even a whole day in one body would fit
    // A year of 400 days. Repetitive text compresses far better than real data, so the entries use seeded varied text and numbers.
    let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296, word = () => Math.floor(rnd() * 36 ** 8).toString(36);
    const varied = (id: string, d: string): DietEntry => ({ ...combined(id, d), parts: Array.from({ length: MAX_PARTS }, (_, k) => ({ ...part(k), n: `Food ${word()} ${word()}`, from: `${word()}${word()}${word()}`, q: Math.round(rnd() * 995) / 10 + 0.5, kcal: 1 + Math.floor(rnd() * 800), p: Math.round(rnd() * 500) / 10 })) });
    const days = Array.from({ length: 400 }, (_, d) => `2026-${String((d % 12) + 1).padStart(2, '0')}-${String((d % 28) + 1).padStart(2, '0')}`);
    const gz = (perDay: number) => gzipSync(JSON.stringify(buildDataFile(snap(days.flatMap((d, k) => Array.from({ length: perDay }, (_, i) => varied(`c${k}-${i}`, d)))), {}))).byteLength;
    const oneADay = gz(1), fiveADay = gz(5);
    console.info(`worst-case entry ${one.length} B, day of 20 ${JSON.stringify({ items: day }).length} B; backup gzip, 400 days of a 10-part entry: 1 a day ${oneADay} B, 5 a day ${fiveADay} B (limit ${BACKUP_MAX_BYTES})`);
    expect(oneADay).toBeLessThan(BACKUP_MAX_BYTES / 4);
    expect(fiveADay).toBeLessThan(BACKUP_MAX_BYTES); // the backup cap is first reached at about 6 such entries every day for 400 days (read in the PR body)
  });
});
