/* ---------- QA test accounts (brief: qa-persona-picker) ----------
   One list read by three things: the seed script (scripts/qa-seed.mjs), the admin switch route and its screen, and the accounts document.
   Change a persona here and all three follow. Emails end in .invalid, which can never be a real address (RFC 2606). */

export type PersonaPlan = 'free' | 'paid' | 'lifetime' | 'founder' | 'beta';
export type PersonaGroup = 'Plans' | 'Limits' | 'Data volume' | 'Features' | 'Diet';

export interface Persona {
  /** Stable slug: the key in the route, the auth id suffix and the email prefix. */
  id: string;
  name: string;
  group: PersonaGroup;
  plan: PersonaPlan;
  /** users.plan_status; null for plans that have none. */
  planStatus: 'active' | 'past_due' | null;
  /** Days from today that the plan renews; null for none. */
  renewsInDays: number | null;
  /** What the account looks like, one sentence. */
  scenario: string;
  /** What it is for. */
  tryThis: string;
  /** How much to put in it. */
  data: PersonaData;
  /** An admin account in QA and in the QA Runner's scratch stack, so a scenario can reach an admin-only screen (brief ai-assistant). The account is made an admin by ADMIN_EMAILS, never by a column: `adminPersonaEmails` is what the scratch stack adds to it, and QA's own ADMIN_EMAILS must list it too (ops/secrets-urls-and-domain-change.md). Never set on a persona the picker offers beyond the Features group. */
  admin?: true;
}

export interface PersonaData {
  programs: boolean;
  /** Log entries spread over this many days back from today (0 = none). */
  logDays: number;
  /** Target number of log entries. */
  logEntries: number;
  /** Weekly body-weight entries over this many weeks back (0 = none). */
  bodyWeeks: number;
  /** Grocery items to create (0 = none). */
  groceryItems: number;
  /** Three items ticked Have in a month four months back and never bought, so Shopping has a "Still have these?" list (brief grocery-still-have). Needs 20 grocery items. */
  groceryStillHave?: boolean;
  /** A sharing group, Home with Sam and Alex, which is the default split at Costco (brief grocery-bulk-share). Needs grocery items. */
  groceryGroup?: boolean;
  /** Erase-my-data happened: data epoch 2, nothing left. */
  erased?: boolean;
  /** Diet (brief: qa-picker-access): targets, a logged history and how far through today's targets the account is. Left out: no diet data. */
  diet?: DietSpec;
  /** Saved meals in `cfg.diet.meals` (0 to 4). */
  meals?: number;
  /** Days from today with a meal plan (0 to 13). */
  planDays?: number;
  /** Recipes to create (0 to 300). */
  recipes?: number;
  /** An exercise id logged in two strength sessions in a row (3 and 1 days back), 4 sets of 6 at 100 lb, so its Board card shows "suggested, from 100 lb" (the Weight step scenarios). It has no other strength entries. */
  progressionReady?: string;
  /** An exercise id logged in strength on three weeks in a row (22, 15 and 8 days back) at 100 lb, 4 sets of 4 (never the full 4 x 6), so the app flags it as stalled (brief ai-assistant). It has no other strength entries. */
  stalledLift?: string;
  /** Brief qa-unblock: one more recipe with calories, protein and carbs and no fat figure ('Black bean rice'), for the Fat bar's missing-fat line (S-191). */
  noFatRecipe?: boolean;
  /** Brief qa-unblock: a video link on the first recipe, the first exercise of Program A and one stretch ('Hamstring stretch'), for the Watch link scenario (S-265). */
  watchLinks?: boolean;
  /** Brief stretch-phase-field: five more stretch rows (a Warm-up one with no phase, a Dynamic and a Static one, an Occasional one in each phase). Needs `watchLinks`, which seeds the stretch list. */
  stretchPhases?: boolean;
  /** Vitamins and minerals (QA data for the vitamin and mineral features): seven supplements with nutrient rows over Morning, Noon and Night (one with no rows, one at half a serving), ticks on today and four earlier days, vitamin and mineral amounts on the foods eaten, and one ready-made food with amounts. Needs `diet`. No birth year or sex: a scenario sets them in Settings. */
  vitamins?: boolean;
  /** Active ingredients and split times (the 'supplement-stack' account): fish oil at Morning and Night with omega-3, EPA and DHA rows, a cap and a target on your own limits, creatine, caffeine and a multivitamin with no ingredient rows. */
  supplementStack?: boolean;
}

export interface DietSpec {
  /** Whether the daily targets are set (`cfg.diet`). */
  targets: boolean;
  /** Fully logged days before today. */
  pastDays: number;
  /** Today's calories as a share of the target (0.6 = 60%). 0 = nothing logged today. */
  todayPct: number;
  /** Today's protein as a share of the protein target. */
  todayProteinPct: number;
}

const NONE: PersonaData = { programs: false, logDays: 0, logEntries: 0, bodyWeeks: 0, groceryItems: 0 };

export const PERSONAS: readonly Persona[] = [
  { id: 'new-user', name: 'New user', group: 'Plans', plan: 'free', planStatus: null, renewsInDays: null, scenario: 'Just signed up. No program, empty libraries.', tryThis: 'First-run screens and every empty state.', data: NONE },
  { id: 'paid-monthly', name: 'Paid, monthly', group: 'Plans', plan: 'paid', planStatus: 'active', renewsInDays: 12, scenario: 'Active subscription, renews in 12 days.', tryThis: 'Paid-only features and the billing screen.', data: { programs: true, logDays: 60, logEntries: 150, bodyWeeks: 9, groceryItems: 0 } },
  { id: 'lifetime', name: 'Lifetime', group: 'Plans', plan: 'lifetime', planStatus: null, renewsInDays: null, scenario: 'One-time purchase, no renewal date.', tryThis: 'Billing screen with no renewal.', data: { programs: true, logDays: 30, logEntries: 60, bodyWeeks: 4, groceryItems: 0 } },
  { id: 'founder', name: 'Founder', group: 'Plans', plan: 'founder', planStatus: null, renewsInDays: null, scenario: 'Early supporter with every paid feature.', tryThis: 'Founder label and feature access.', data: { programs: true, logDays: 30, logEntries: 60, bodyWeeks: 4, groceryItems: 0 } },
  { id: 'legacy-beta', name: 'Legacy beta', group: 'Plans', plan: 'beta', planStatus: null, renewsInDays: null, scenario: 'Old beta plan from before billing went live.', tryThis: 'The plan label and what beta can still reach.', data: { programs: true, logDays: 30, logEntries: 60, bodyWeeks: 4, groceryItems: 0 } },
  { id: 'paid-past-due', name: 'Paid, past due', group: 'Limits', plan: 'paid', planStatus: 'past_due', renewsInDays: -2, scenario: 'Payment failed two days ago; the plan is still paid.', tryThis: 'The warning and the downgrade path.', data: { programs: true, logDays: 60, logEntries: 150, bodyWeeks: 9, groceryItems: 0 } },
  { id: 'grocery-at-cap', name: 'Grocery at the cap', group: 'Limits', plan: 'free', planStatus: null, renewsInDays: null, scenario: 'The grocery catalogue holds 500 items, the most allowed.', tryThis: 'The over-the-cap message and what a 501st item does.', data: { programs: true, logDays: 14, logEntries: 30, bodyWeeks: 2, groceryItems: 500 } },
  { id: 'erased-account', name: 'Erased account', group: 'Limits', plan: 'free', planStatus: null, renewsInDays: null, scenario: 'Used Erase my data; the data epoch was bumped and nothing is left.', tryThis: 'A second device resetting after an erase.', data: { ...NONE, erased: true } },
  { id: 'heavy-logger', name: 'Heavy logger', group: 'Data volume', plan: 'free', planStatus: null, renewsInDays: null, scenario: 'About six months of daily logs, weekly body weight, two programs.', tryThis: 'Progress charts and history speed.', data: { programs: true, logDays: 183, logEntries: 1000, bodyWeeks: 26, groceryItems: 0, progressionReady: 'cablecrunch' } },
  { id: 'three-year-veteran', name: 'Three-year veteran', group: 'Data volume', plan: 'paid', planStatus: 'active', renewsInDays: 200, scenario: 'About 5,000 entries over three years.', tryThis: 'Slow screens, large exports and sync size.', data: { programs: true, logDays: 1095, logEntries: 5000, bodyWeeks: 156, groceryItems: 0 } },
  { id: 'assistant-tester', name: 'Assistant tester', group: 'Features', plan: 'free', planStatus: null, renewsInDays: null, admin: true, scenario: 'An admin account with about six months of daily logs, two programs, one lift the app calls stalled (Leg extension, 100 lb for three weeks) and one it suggests going up on. The only test account that is an admin.', tryThis: 'The Assistant page (admin-only): the round assistant button on every screen but Settings, its answers about stalled lifts, sets by muscle and bests.', data: { programs: true, logDays: 183, logEntries: 1000, bodyWeeks: 26, groceryItems: 0, progressionReady: 'cablecrunch', stalledLift: 'legext' } },
  { id: 'superset-builder', name: 'Superset builder', group: 'Features', plan: 'free', planStatus: null, renewsInDays: null, scenario: 'Both programs are full of supersets across the week.', tryThis: 'Moving one exercise of a superset to another day.', data: { programs: true, logDays: 28, logEntries: 80, bodyWeeks: 4, groceryItems: 0 } },
  { id: 'grocery-shopper', name: 'Grocery shopper', group: 'Features', plan: 'paid', planStatus: 'active', renewsInDays: 20, scenario: 'A working grocery list: 60 items across 4 stores, some priced, and a sharing group (Home: Sam and Alex) that Costco splits with.', tryThis: 'Shopping, Bought and Inventory, prices and unpriced items, and splitting with people (Select items on Shopping or Bought).', data: { programs: true, logDays: 30, logEntries: 60, bodyWeeks: 4, groceryItems: 60, groceryGroup: true, groceryStillHave: true } },
  { id: 'diet-on-target', name: 'Diet, on target', group: 'Diet', plan: 'free', planStatus: null, renewsInDays: null, scenario: 'Targets set, 14 days logged, today about 60% of the calories.', tryThis: 'The Diet day view mid-day and the history on a steady week.', data: { programs: true, logDays: 14, logEntries: 20, bodyWeeks: 2, groceryItems: 0, diet: { targets: true, pastDays: 13, todayPct: 0.6, todayProteinPct: 0.6 } } },
  { id: 'diet-over-target', name: 'Diet, over target', group: 'Diet', plan: 'free', planStatus: null, renewsInDays: null, scenario: 'Today is about 120% of the calories and the protein is short.', tryThis: 'Over-target colours and wording, and the protein shortfall.', data: { programs: true, logDays: 14, logEntries: 20, bodyWeeks: 2, groceryItems: 0, diet: { targets: true, pastDays: 13, todayPct: 1.2, todayProteinPct: 0.55 } } },
  { id: 'diet-fresh', name: 'Diet, fresh', group: 'Diet', plan: 'free', planStatus: null, renewsInDays: null, scenario: 'Trains in the app but has never set diet targets or logged a food.', tryThis: 'The Nutrition board with no targets and no food logged, and setting targets for the first time.', data: { programs: true, logDays: 14, logEntries: 20, bodyWeeks: 2, groceryItems: 0 } },
  { id: 'meal-planner', name: 'Meal planner', group: 'Diet', plan: 'free', planStatus: null, renewsInDays: null, scenario: '4 saved meals, 5 recipes (Black bean rice has no fat figure and is not planned) and a 7-day plan with portions (Baked salmon is planned on one day only). Usual breakfast is made of the first two recipes (it moves into Recipes linked to them); the other saved meals are hand-typed foods.', tryThis: 'The planner, portions, copying a day and logging from the plan.', data: { programs: true, logDays: 14, logEntries: 20, bodyWeeks: 2, groceryItems: 0, diet: { targets: true, pastDays: 6, todayPct: 0.35, todayProteinPct: 0.35 }, meals: 4, planDays: 7, recipes: 4, noFatRecipe: true } },
  { id: 'recipes-full', name: 'Recipes full', group: 'Diet', plan: 'free', planStatus: null, renewsInDays: null, scenario: 'Recipes at the 300 limit and 4 saved meals that cannot move into it, with targets set and a 7-day plan.', tryThis: 'Saved meals while Recipes is full: the old list stays and a note says to make room.', data: { programs: true, logDays: 14, logEntries: 20, bodyWeeks: 2, groceryItems: 0, diet: { targets: true, pastDays: 6, todayPct: 0.35, todayProteinPct: 0.35 }, meals: 4, planDays: 7, recipes: 300 } },
  { id: 'vitamin-tracker', name: 'Vitamin tracker', group: 'Diet', plan: 'free', planStatus: null, renewsInDays: null, scenario: 'Seven supplements with nutrient rows (Vitamin D over its limit, zinc close to it, a magnesium capsule at half a serving at Night, one with no rows), ticks today and on earlier days, foods with vitamin and mineral amounts (one without), and a ready-made food with amounts. No birth year or sex set.', tryThis: 'The Totals sheet, the warning line, the day line under Supplements, the No upper limit rows, the 7-day average, your own amounts after you set a birth year, and typing amounts on a food.', data: { programs: true, logDays: 14, logEntries: 20, bodyWeeks: 2, groceryItems: 0, diet: { targets: true, pastDays: 6, todayPct: 0.6, todayProteinPct: 0.6 }, vitamins: true } },
  { id: 'supplement-stack', name: 'Supplement stack', group: 'Diet', plan: 'free', planStatus: null, renewsInDays: null, scenario: 'Fish oil at Morning and Night with omega-3, EPA and DHA rows, creatine, a caffeine capsule and a multivitamin with no ingredient rows. Your own limits: omega-3 capped at 1,500 mg, EPA aimed at 500 mg. Both fish oil entries are ticked today, so omega-3 is over its cap.', tryThis: 'The supplement add sheet, time chips and the merged Manage list, active ingredients in Totals, and the limit line under the day\'s Supplements meter.', data: { programs: true, logDays: 14, logEntries: 20, bodyWeeks: 2, groceryItems: 0, diet: { targets: true, pastDays: 6, todayPct: 0.6, todayProteinPct: 0.6 }, supplementStack: true } },
  { id: 'recipe-collector', name: 'Recipe collector', group: 'Diet', plan: 'free', planStatus: null, renewsInDays: null, scenario: 'About 30 recipes with nutrition badges and a 30-item grocery list. Chicken and rice bowl and Baked salmon each go with Tuna salad (Goes with), and Lentil soup counts as Protein and Carb by hand. The first recipe, the first exercise of Program A and a Hamstring stretch each have a video link. Its stretch list also has Arm Circles (Warm-up, Mon Wed Fri, no stored phase), Leg Swings (Dynamic, Tue Thu), Pigeon Pose (Static), and an Occasional stretch in each phase, Lunge Reach and Frog Stretch.', tryThis: 'Recipe search and filters, ingredient matches against At home, and the Maybe matches.', data: { programs: true, logDays: 14, logEntries: 20, bodyWeeks: 2, groceryItems: 30, recipes: 30, watchLinks: true, stretchPhases: true } },
];

/** The addresses of the admin personas (ADMIN_EMAILS of the QA Runner's scratch stack: server/qa/localAdmin.ts). */
export const adminPersonaEmails = (): string[] => PERSONAS.filter(p => p.admin).map(p => personaEmail(p.id));
export const personaById = (id: string): Persona | undefined => PERSONAS.find(p => p.id === id);
export const personaByEmail = (email: string | null | undefined): Persona | undefined => (email ? PERSONAS.find(p => personaEmail(p.id) === email.toLowerCase()) : undefined);
/** The auth.user id the seed script gives a persona. Fixed, so a re-run finds the same account. */
export const personaAuthId = (id: string) => `qa-persona-${id}`;
export const personaEmail = (id: string) => `${id}@qa.invalid`;
