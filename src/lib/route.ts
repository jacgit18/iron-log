// Screen addresses (brief navigation-urls): the part of the address after `#` names a screen, never a person or a record. Pure, so
// the table and the parser are unit-tested; src/components/useRoute.ts does the browser side (history, popstate).

export const PROGRESS_PAGES = ['goals', 'hist', 'freq', 'lifts', 'trends'] as const;

/** The Foods sections (brief foods-made-and-store-bought), in the order the pills show them. Each one is an address under `daily/recipes`; lib/foodSections.ts holds their rules. */
export const FOOD_SECTION_KEYS = ['meals', 'recipes', 'library', 'ingredients', 'ready', 'drinks'] as const;
export type FoodSectionKey = typeof FOOD_SECTION_KEYS[number];

/** Every address the app knows, as a path with no `#/`. A tab is the first part. */
export const PATHS: readonly string[] = [
  'assistant',
  'board', 'board/stretches', 'board/workout',
  'daily', 'daily/grocery', 'daily/grocery/bought', 'daily/grocery/bought/history', 'daily/grocery/inventory', 'daily/grocery/receipts', 'daily/grocery/shopping', 'daily/medical', 'daily/recipes',
  'daily/recipes/form', 'daily/recipes/library', 'daily/recipes/library/item', 'daily/nutrition', 'daily/recipes/mine', 'daily/recipes/mine/sauce', 'daily/recipes/types',
  ...FOOD_SECTION_KEYS.filter(k => k !== 'library').map(k => `daily/recipes/${k}`),
  'plans',
  'program', 'program/a', 'program/b', 'program/compare', 'program/exercises', 'program/saved', 'program/tips',
  'progress', ...PROGRESS_PAGES.map(p => `progress/${p}`),
  'settings', 'settings/accounts',
];
const KNOWN = new Set(PATHS);

export interface Route { tab: string; path: string }

/** An address that was renamed: the old one still opens the same screen. */
const RENAMED: Readonly<Record<string, string>> = { 'daily/grocery/get': 'daily/grocery/shopping', 'daily/grocery/home': 'daily/grocery/inventory', 'daily/grocery/spend': 'daily/grocery/bought/history', 'daily/supplements': 'daily/nutrition', 'program/stretches': 'board/stretches' };
/** The Daily sections whose address is not their key: the Nutrition section's key is still `supplements` (saved views and button ids use it). */
const DAILY_ADDRESS: Readonly<Record<string, string>> = { supplements: 'nutrition' };
const dailyAddress = (key: string): string => DAILY_ADDRESS[key] ?? key;

/** The screen a `location.hash` names. An unknown ending falls back to the nearest known screen above it (`#/progress/zzz` is Progress); nothing known is null. */
export function parseRoute(hash: string): Route | null {
  const raw = hash.replace(/^#\/?/, '').split('?')[0].replace(/\/+$/, '').toLowerCase();
  if (!raw) return null;
  const parts = (RENAMED[raw] ?? raw).split('/');
  while (parts.length) {
    const path = parts.join('/');
    if (KNOWN.has(path)) return { tab: parts[0], path };
    parts.pop();
  }
  return null;
}

/** The current address of a renamed or retired one (`#/program/stretches` is `board/stretches`), or null when the hash is not one of those. */
export function renamedTo(hash: string): string | null {
  const raw = hash.replace(/^#\/?/, '').split('?')[0].replace(/\/+$/, '').toLowerCase();
  return RENAMED[raw] ?? null;
}

/** The hash for a path. */
export const routeHash = (path: string): string => `#/${path}`;

/** The Daily section an address names (`daily/recipes/mine` is `recipes`) when it is one of the `keys` offered, else null. */
export function dailySection(path: string, keys: readonly string[]): string | null {
  const s = pageOf(path, 'daily')?.split('/')[0];
  const key = s && (Object.entries(DAILY_ADDRESS).find(([, a]) => a === s)?.[0] ?? s);
  return key && keys.includes(key) ? key : null;
}

/** Where to rewrite the address so it names the Daily section shown (`cur`), or null when it already does or is not a Daily address. */
export function dailyFix(path: string, cur: string): string | null {
  return path.startsWith('daily') && path.split('/')[1] !== dailyAddress(cur) ? `daily/${dailyAddress(cur)}` : null;
}

/** The part of `path` under `base` (`progress/trends` under `progress` is `trends`), or null when it is not under it or not a known screen. */
export function pageOf(path: string, base: string): string | null {
  return path.startsWith(`${base}/`) && KNOWN.has(path) ? path.slice(base.length + 1) : null;
}

export const BOARD_VIEWS = ['workout', 'stretches'] as const;

/** The Board section an address names (`board/stretches`), or null for plain `board` or another screen. */
export const boardView = (path: string): (typeof BOARD_VIEWS)[number] | null => BOARD_VIEWS.find(v => path === `board/${v}`) ?? null;

/** Where to rewrite the address so it names the Board section shown (`cur`), or null when it already does or is not a Board address. */
export const boardFix = (path: string, cur: string): string | null => (path === 'board' ? `board/${cur}` : null);

/** The program an address names (`program/b` is `B`), or null for any other screen. */
export const programKey = (path: string): 'A' | 'B' | null => (path === 'program/a' ? 'A' : path === 'program/b' ? 'B' : null);

/** The address of a program in the rotation (`A` is `program/a`); null for a library program (its id is not put in an address). */
export const programPath = (key: string): string | null => (key === 'A' || key === 'B' ? `program/${key.toLowerCase()}` : null);

/** The address of a Foods section (`ready` is `daily/recipes/ready`). */
export const foodSectionPath = (s: FoodSectionKey): string => `daily/recipes/${s}`;

/** The Foods section an address names: a section's own address or a page opened from it (`daily/recipes/library/item` is Library). Null for bare `daily/recipes` and for the Recipe pages and form (`mine`, `form`, `types`). */
export const foodSectionOf = (path: string): FoodSectionKey | null => FOOD_SECTION_KEYS.find(k => path === foodSectionPath(k) || path.startsWith(`${foodSectionPath(k)}/`)) ?? null;

/** The Recipes screen's page under `daily/recipes` (`mine`, `form`, `library/item`...), or null for the screen itself: bare, or a section's own address (`ready`, `library`), which stays in the bar until the sections screen reads it. */
export function recipesPage(path: string): string | null {
  const page = pageOf(path, 'daily/recipes');
  return page && !(FOOD_SECTION_KEYS as readonly string[]).includes(page) ? page : null;
}

/** The address a Recipes page opens at: a library recipe's page is `daily/recipes/library/item`, the others are named by their kind. */
export const recipesPagePath = (kind: string): string => `daily/recipes/${kind === 'library' ? 'library/item' : kind}`;
