/* Shapes of the data the app stores and exchanges. Everything in `normEntry` / `normBody` / `normProgram` / `normLibrary`
   (shared/validate) returns one of these; anything outside them is cleaned away. Dates are 'YYYY-MM-DD' strings; `updatedAt` is an ISO date-time. */

import type { IssueStatus } from './shared/issues.ts';
import type { Micro } from './shared/foodMicro.ts';
import type { HrZones } from './shared/hrZones.ts';
import type { Profile } from './shared/profile.ts';
import type { Kitchen } from './shared/kitchen.ts';
import type { NutrientKey, NutrientUnit } from './shared/nutrientKeys.ts';
export type PhaseKey = 'strength' | 'iso' | 'hyp' | 'exp' | 'mob' | 'cardio';
export type SlotType = 'single' | 'superset' | 'either';

/** One set inside a logged session. A field is null when it was left blank or was out of range. */
export interface LogSet {
  w?: number | null;
  r?: number | null;
  sec?: number | null;
  /** Cardio only (ADR 182): distance in km, effort 1 to 10, average and highest heart rate in bpm. */
  dist?: number | null;
  eff?: number | null;
  hr?: number | null;
  hrMax?: number | null;
}

/** One logged session of an exercise (`id` is optional: older entries have none). */
export interface LogEntry {
  d: string;
  ph?: PhaseKey | null;
  w?: number | null;
  s?: number | null;
  r?: number | null;
  sec?: number | null;
  sets?: LogSet[];
  n?: string;
  slot?: string;
  wk?: string;
  /** The exercise's current progression step name when the entry was written (ADR 158); none on older entries and on exercises without steps. */
  stepName?: string;
  id?: string;
  auto?: true;
  updatedAt?: string;
}

/** One body-weight entry, one per week (`wk` is the week's Monday). */
export interface BodyEntry {
  wk: string;
  d: string;
  w: number;
  updatedAt?: string;
}

export interface ProgramItem {
  ex: string;
  ph: PhaseKey | null;
  w: number | null;
  bw?: true;
  rx?: string;
  note?: string;
}

export interface ProgramSlot {
  id: string;
  sec?: string;
  tier?: string;
  type?: SlotType;
  note?: string;
  /** The week (its Sunday, YYYY-MM-DD) this card starts in. Weeks before it leave the card out, so adding a card never
   *  reopens a finished day or an earlier week. Absent: every week (built-in cards, and cards from before this field). */
  from?: string;
  /** Switched off in the Program tab: the card stays in the program and its history but is not on the Board or in its counts. Absent: on. */
  off?: true;
  items: ProgramItem[];
}

export interface ProgramDay {
  title: string;
  sub?: string;
  makeup?: true;
  slots: ProgramSlot[];
}

export interface Program {
  days: ProgramDay[];
  key?: 'A' | 'B' | 'N'; // 'N': a saved version, which belongs to neither rotation program
  warm?: string;
  sledAdded?: true;
  sledTop?: true;
}

/** A saved version of a program. */
export interface LibraryItem {
  id: string;
  name: string;
  from?: 'A' | 'B';
  at: string;
  auto?: true;
  created?: true;
  /** Put away from the Program library's main list and the Move sheet; Restore brings it back. */
  archived?: true;
  prog: Program;
}

export type EquipmentKey = 'band' | 'barbell' | 'bench' | 'bodyweight' | 'cable' | 'dumbbell' | 'ezbar' | 'kettlebell' | 'machine'
  | 'medball' | 'plate' | 'rope' | 'sandbag' | 'shortbar' | 'sled' | 'tire' | 'trapbar' | 'trx' | 'vest' | 'other';

/** Built-in equipment, or one the user added: `x:` and a short slug, named in `cfg.equipment`. */
export type EquipmentId = EquipmentKey | `x:${string}`;

/** An exercise in the catalog: built-ins, layered with what the user set in `cfg.ex`. */
export interface ExerciseInfo {
  n: string;
  url?: string;
  eq?: EquipmentId;
  /** How many lb the suggested weight goes up by; absent means the default (2.5 under 50 lb, else 5). */
  step?: number;
  /** The heaviest weight (lb) the machine goes to; absent means no limit. Weight suggestions stop here (brief machine-max-weight). */
  max?: number;
  /** One note for the exercise, shown on every card, idea and sheet with it (up to 200 characters; brief exercise-notes-persist). */
  note?: string;
  /** Progression steps of the exercise (2 to 12, easiest first; brief exercise-progression-steps). Not `step`, which is the weight step in lb. */
  prog?: StretchStep[];
  /** The current progression step (1-based), stored only past step 1. */
  progAt?: number;
  /** Cardio only: whether the exercise sits in the Pre-workout or Post-workout section of the Board; absent means Post (ADR 182). */
  cardioAt?: 'pre' | 'post';
}

export interface WarmupItem {
  id: string;
  n: string;
  rx: string;
  /** The days of the week it shows on (0 = Sunday to 6 = Saturday, sorted); absent means every day. Never empty and never all seven. */
  days?: number[];
}

/** The slice of the settings document that the program/exercise helpers read. */
export interface ProgramCfg {
  ex?: Record<string, Partial<ExerciseInfo>>;
  warmup?: WarmupItem[];
  /** Old warm-up ids already moved into the stretch list (ADR 165); keeps a deleted item from returning when an older build resends the old list. */
  warmupMoved?: string[];
}

/** An exercise on a card. Cards from a program carry a weight; Experiment cards carry only the exercise and phase. */
export type CardItem = Pick<ProgramItem, 'ex' | 'ph'> & Partial<Omit<ProgramItem, 'ex' | 'ph'>>;

/** A card on the board: a program slot flattened out (or an Experiment card) with its day number (1-based) and a type that is never missing. */
export type FlatSlot = Omit<ProgramSlot, 'type' | 'items'> & { day: number; type: SlotType; items: CardItem[]; experiment?: true; added?: true };

/* Programs as they exist before ids are filled in: the built-in data and old saved copies have slots without an `id`.
   `withAllDays` (lib/data) gives every slot one, so what it returns is a full `Program`. */
export type SlotDraft = Omit<ProgramSlot, 'id'> & { id?: string };
export type DayDraft = Omit<ProgramDay, 'slots'> & { slots: SlotDraft[] };
export type ProgramDraft = Omit<Program, 'days'> & { days: DayDraft[] };

/* ---------- Settings, weeks and logs ---------- */
export type ProgKey = 'A' | 'B';

/** The settings document (cfg). Only the keys the training logic reads are listed. */
export interface Cfg extends ProgramCfg {
  ex: Record<string, Partial<ExerciseInfo>>; // what you set on an exercise, layered over the built-in entry
  muscleMap: Record<string, MuscleTags>;
  mode: 1 | 2 | 3 | 4;
  m3Start: number;
  m3First: ProgKey;
  m2Even: ProgKey;
  pct: Partial<Record<PhaseKey, number>>;
  rxOverride: Partial<Record<PhaseKey, string>>;
  rm: Record<string, number>;
  phDef: Record<string, PhaseKey | null>;
  exPh: Record<string, PhaseKey | null>;
  progNames?: Record<string, string>; // program key ('A', 'B') -> your name for it
  bwGoal?: BodyGoal;
  /** The monthly grocery budget in cents (brief grocery-budget); absent means none is set. */
  groceryBudget?: number;
  /** Daily targets you typed (ADR 086); a key left out means the recommended number is used. */
  diet?: DietCfg;
  /** Optional birth year and sex, used only to pick the recommended amounts in the Totals sheet (brief recommendations-by-age-sex). */
  profile?: Profile;
  /** Your typed max heart rate for cardio zones (brief cardio-zones); zones are computed from it, never stored. */
  hrZones?: HrZones;
  liftGoals?: Record<string, Record<string, LiftGoal>>;
  /** Equipment the user added: id (`x:` and a slug) to its name. */
  equipment?: Record<string, string>;
  /** Sessions a week you want to do an exercise, by exercise id (1 to 7). */
  freqGoals?: Record<string, number>;
  /** To-do goals on Progress → Goals: things a weight cannot track, newest first (brief todo-goals). */
  goalList?: TodoGoal[];
  /** Tips on Program → Tips: your own training reminders, newest first (brief tips-library). */
  tipList?: Tip[];
  rest?: number; // rest timer, seconds
  /** Off (false) turns off the heads-up when a move puts the same muscles on back-to-back days (finishing a day raises no suggestion). On when unset. */
  injuryPrevention?: boolean;
  /** True hides the kg figure shown beside pound weights. Shown when unset. */
  hideKg?: true;
  /** Recipe filter chips you hid, and the order you put the rest in (built-in categories only; custom tags live on the recipes). */
  recipeChips?: RecipeChips;
  /** Your own daily target or cap per active ingredient, by lowercase ingredient name (brief supplement-active-ingredients). */
  ingredientLimits?: Record<string, IngredientLimit>;
}

/** One to-do goal: a title, an optional note, target date (`by`), exercise id (`ex`) and the date it was ticked (`done`); dates are YYYY-MM-DD. */
export interface TodoGoal {
  id: string;
  t: string;
  note?: string;
  by?: string;
  ex?: string;
  done?: string;
}

/** One tip: a title (`t`) and its text (`body`), an optional tag (a phase key or `gen` for General), exercise id (`ex`) and `pin` to keep it at the top. */
export interface Tip {
  id: string;
  t: string;
  body: string;
  tag?: string;
  ex?: string;
  pin?: boolean;
}

/** An Experiment (or added) card on one week. */
export interface ExtraCard {
  id: string;
  day: number;
  ex: string;
  ph: PhaseKey | null;
  note?: string;
  add?: true;
}

/** One exercise taken out of a superset card for this week and put on another day (Board > a superset card's ⋯ > Move <exercise>). The
 *  card `from` shows without exercise `k`, as the new card `rest` (new ids, so the week's ticks, skips and phases are keyed afresh and the
 *  program's own keys stay as they were); the exercise is the plain card `id` on `day`, with the sets and weight it had. */
export interface SplitCard {
  id: string;
  from: string;
  rest: string;
  k: number;
  day: number;
  item: ProgramItem;
}

/** One stay of a moved card: from `on` it sat on program day `day` (0 = its own day). */
export interface MoveLeg { on: string; day: number }

/** One week's state. Keys are card ids ("A-d1s1"), item keys ("A-d1s1#0" / "A-d1s1:0") and day numbers. */
export interface Week {
  prog: ProgKey | null;
  done: Record<string, true>;
  skipped: Record<string, true>;
  moved: Record<string, number>;
  /** Where each moved card sat and since when: legs `{ on: YYYY-MM-DD, day }` in date order, `day` the program day it moved to (0 = back on its own day). Lets `dayDate` count an entry only for the stay it was written in. Kept only while its last leg matches `moved`. */
  moveTrail?: Record<string, MoveLeg[]>;
  ph: Record<string, PhaseKey>;
  warm: Record<string, Record<string, boolean>>;
  rest?: number[];
  order?: number[];
  /** Each rest day's own date (YYYY-MM-DD), keyed by its column. Older files stored one string, read as the first rest day's date. */
  restOn?: Record<string, string>;
  /** For a rest ticked on an empty day (it took that day's place): rest column to the program day it displaced, so unticking puts that day back. */
  restTook?: Record<string, number>;
  /** The rest days, day order and rest date of the program this week is NOT showing, so ticking rest on one program leaves the other alone. */
  stash?: Partial<Record<ProgKey, WeekLayout>>;
  extra?: ExtraCard[];
  /** Superset exercises moved to another day for this week only; see SplitCard. */
  split?: SplitCard[];
  /** What the week ran (ADR 022): the program it used and that program's cards, written down each time the week is saved. A week
   *  before this one is shown and counted from this, so editing or loading a program, or changing the mode, never rewrites it. */
  ran?: WeekRan;
}

export interface WeekLayout { rest?: number[]; order?: number[]; restOn?: Record<string, string>; restTook?: Record<string, number> }

export interface WeekRan { prog: ProgKey; program: Program }

/** Logged sessions by exercise id, oldest first. */
export type Logs = Record<string, LogEntry[]>;

/** First vs latest working weight of one exercise and phase over a window (see lib/trends weightChanges). */
export interface WeightChange { id: string; ph: string | null; w0: number; w1: number; d0: string; d1: string; n: number; pct: number }
/** A session that beat an exercise's best top set: heavier, or more reps at the same weight. `prev` is the best it beat. */
export interface PersonalBest { id: string; d: string; w: number; r: number; prev: { w: number; r: number; d: string } }

/** Body-weight goal: the target, where you were when you set it, and an optional ISO date. */
export interface BodyGoal { w: number; start?: { w: number; d?: string }; by?: string }
/** A lift goal for one exercise and key ('any' or a phase). */
// `bw`, `bwd`: body weight (lb) and date when a goal that scales with body weight was set; `w` is then the base goal.
export interface LiftGoal { w: number; start?: number; by?: string; bw?: number; bwd?: string }

/* ---------- Supplements, water and stretches ---------- */
export type SupplementSlot = 'morning' | 'noon' | 'night' | '';
/** `catalogId` and `brand`: added from the catalog (ADR 029): a Library supplement, name and brand kept from the catalog. Without them it is Custom. */
export interface SupplementItem { id: string; n: string; slot: SupplementSlot; dose?: string; note?: string; brand?: string; catalogId?: string; serving?: SupplementServing; nutrients?: SupplementNutrient[]; /** Active ingredients per serving (brief supplement-active-ingredients): omega-3, creatine, caffeine or a typed name, beside the 28 nutrient rows. Same portion rule as `nutrients`. */ ingredients?: SupplementIngredient[]; /** Servings taken each time, left out when it is 1 (brief supplement-portions): the nutrient rows are per serving, so the amount counted is row x portion. */ portion?: number }
/** What is in one serving, typed by the person (supplement nutrient totals). `amount` is per serving; ticking the item on a day counts one serving. */
export interface SupplementNutrient { key: NutrientKey; amount: number; unit: NutrientUnit }
/** An active ingredient in one serving (brief supplement-active-ingredients): a free name (curated or typed), amount per serving, unit. */
export interface SupplementIngredient { name: string; amount: number; unit: NutrientUnit }
/** Your own daily number for one ingredient: a target (aim for at least) or a cap (stay under). Never a built-in limit. */
export interface IngredientLimit { kind: 'target' | 'cap'; amount: number; unit: NutrientUnit; /** The name as the person typed it, for a row no supplement lists today. */ name?: string }
/** `units`: how many capsules, tablets or scoops make one serving; `form`: Capsule, Powder, ... */
export interface SupplementServing { units: number; form?: string }
export type { NutrientKey, NutrientUnit };
/** What was ticked off on each day: {"YYYY-MM-DD": {<id>: true}}. */
export type Taken = Record<string, Record<string, true>>;
export interface Boost { hot?: true; mins?: number }
/** The supplements document, which also holds the water log. Water amounts are ounces. */
export interface Supplements {
  waterGoal: number;
  waterMode: 'weight' | 'fixed';
  water: Record<string, number[]>;
  boost: Record<string, Boost>;
  items: SupplementItem[];
  taken: Taken;
}

/* ---------- Grocery list (synced to the account, ADR 039) ---------- */
/** How a weighed item is sold. */
export type GroceryUnit = 'lb' | 'kg' | 'oz';
/** Someone you share groceries with. `covered`: their share is already paid some other way (money in the account that pays the card), so the settle-up does not ask them for it.
 *  `gone`: removed from the group but still named by past months (a split or a payer), so those months read as they did; hidden everywhere else and left out of anything new. */
export interface GroceryPerson { id: string; n: string; covered?: true; gone?: true }
/** A sharing group: the people you split with ("Home", "Costco run"), and the stores that default to it. You are always in it and are not listed. */
export interface GroceryGroup { id: string; n: string; people: GroceryPerson[]; stores: string[]; allStores?: true; gone?: true } // `allStores`: the default split for every store that has no group of its own (at most one live group has it); `gone`: removed, but past months still name its people (all marked gone too); hidden everywhere else
/** Who shares one purchase with you: `with` are the people's ids (none = just you). `notMine`: it is for them, not you, so your share is nothing. */
export interface GroceryShare { with: string[]; notMine?: true }
/** A thing you buy. `store` is where ('' = anywhere), `qty` the usual count, `cents` the last unit price in cents. `every`: on each month's list
 *  ("Every month"); otherwise it is a "When out" item, on this month's list only while `out` is set (unchecked on the At home list).
 *  `note` is an optional short comment ("the green ones"), left out when empty. `unit` is set for things sold by weight (meat, produce):
 *  `qty` is then the weight and `cents` the price per unit; left out for the usual "each". */
/** `aliases`: receipt texts the person renamed to this item (brief receipt-rename-memory), kept as printed (spaces collapsed); a scan line whose text matches one (`aliasKey`) is mapped to the item before any model guess. At most MAX_ALIASES of up to MAX_ALIAS characters, one per key. */
/** `oneTime`: the month it was made one-time in (`YYYY-MM`, brief quickadd-one-time-items): a quick-added item, or any item the person ticked One-time item on. Bought in that month or a later one, it is hidden from Inventory and from every later month's list, but stays in the catalogue so the month it was bought in, Spending and price history read as before. Purchases from before that month do not count. Older data has `once` (an occasional item) instead of `every`; that is a different thing. */
export interface GroceryItem { id: string; n: string; store: string; qty: number; cents: number | null; every: boolean; out: boolean; note?: string; unit?: GroceryUnit; share?: GroceryShare; aliases?: string[]; oneTime?: string; /** The day (`YYYY-MM-DD`, local) the person last answered "Still have it" (brief grocery-still-have): the item leaves the "Still have these?" list for 60 days from it. */ keptAt?: string; /** Set by the person (brief grocery-not-food): this item is not a food (dish soap, batteries). It stays on the list, in prices and on receipts, but never makes a Food. Absent means food. */ nonFood?: true; /** Set when a receipt made this item with its own wording as the name and the person has not confirmed the name yet (brief receipt-tidy-names). Cleared by Looks fine, Save names or any rename; a later AI-suggested name would be `'ai'`. Absent means the person named it. */ tidy?: 'receipt' }
/** The catalogue: store names in the order shown, and the items. A month's list is drawn from it. */
/** `retired`: stores that were removed while a past month still uses them (a purchase pinned to the store, its tax, who paid): hidden from every list and picker, but their name stays valid so those months read as they did; adding a store with the same name brings it back (ADR 063). */
export interface Grocery { stores: string[]; items: GroceryItem[]; groups?: GroceryGroup[]; retired?: string[] }
/** A store as the server keeps it: one row per store, the name is its id. */
export interface GroceryStore { id: string; n: string; retired?: true }
/** One item in one month: ticked off (`got`, bought), or `have`: you have it, so it is not on that month's list (ADR 054); and the count and unit price (cents) paid when they differ from the catalogue or were recorded at the tick.
 *  `prices`: the price of each one bought this month, in cents, when they cost different amounts (beef, 3 packs: 8.99, 10.49, 9.25). The count is then how many there are and the line total is their sum; `qty` and `cents` are not used. */
/** `store`: where the item was bought this month when that is not its usual store (Move to on To get); '' is Anywhere, absent is the item's own store. */
/** `unpriced`: bought with no price at all (the item had none and none was typed), so a price given to the item later does not reach back and price this month's purchase. */
/** `rc`: this bought tick was written by a scanned receipt's Apply (brief receipt-earlier-items); cleared when the item is unticked. A later receipt does not list the item as "bought but not on this receipt". */
/** One closed purchase of an item in a month (brief grocery-purchase-log): what was open on the line when the person said they ran out. It holds its own count, price, store and split, so a later price, store or group change never reaches it.
 *  `at`: when it was bought, local `YYYY-MM-DDTHH:mm` (a receipt gives its date alone, `YYYY-MM-DD`); absent on purchases saved before the log. */
export interface GroceryBuy { at?: string; qty?: number; cents?: number; /** `cents` is an estimate, not a price read or typed (ADR 216). */ est?: true; prices?: number[]; unpriced?: true; share?: GroceryShare; packShares?: (GroceryShare | null)[]; store?: string; rc?: true }
/** `at`: when the open purchase (the line's own fields) was ticked bought. `buys`: the purchases already closed by Ran out on At home, oldest first; the month counts them with the open one. */
export interface GroceryLine { at?: string; buys?: GroceryBuy[]; got?: true; rc?: true; have?: true; qty?: number; cents?: number; /** `cents` is an estimate: shown as est., left out of past prices, cleared by any typed or scanned price. */ est?: true; prices?: number[]; unpriced?: true; share?: GroceryShare; packShares?: (GroceryShare | null)[]; store?: string }
/** The catalogue plus every saved month: what the data file and the backups hold of the grocery list. */
export interface GroceryData extends Grocery { months: Record<string, GroceryMonth> }
/** One month's list (`grocery/YYYY-MM`): its lines by item id, and `pulled`: items put on that month's list by older versions (read, no longer written). */
/** `credit`: the rewards or points credit in cents printed on the receipt for each store this month, taken off what you spent there (brief receipt-rewards-credit); no entry means none. */
/** `tax`: the sales tax in cents typed from the receipt for each store this month, on top of what the ticked lines cost; no entry means none. */
/** `paid`: which owed amounts have been settled outside the app, by `paidKey(store, payer, person)`: the cents that were settled (the row counts as paid only while it is not above that, so a later purchase that raises it shows as owed again), or `false` for a person marked Share already paid whose amount you say is not paid. An entry is kept only when it differs from the default, so no entry means the default. */
/** `rcpts` (brief receipt-tax-adds-up): the receipts Apply added to `tax` and `credit`, by `receiptKey`: the store and the tax and rewards cents that receipt put into that store's total. It lets Undo take back exactly that part, a receipt applied twice be noticed, and two devices' receipts add up when they sync. The totals stay the store's month figures; no entry means no receipt was applied this way. */
export interface RcptEntry { store: string; tax?: number; credit?: number }
export interface GroceryMonth { lines: Record<string, GroceryLine>; pulled: string[]; payer?: Record<string, string>; tax?: Record<string, number>; credit?: Record<string, number>; rcpts?: Record<string, RcptEntry>; paid?: Record<string, number | false>; carried?: string }

export type StretchTier = 'primary' | 'secondary' | '';
/** `catalogId`: added from the catalog (ADR 026, 027): a Library stretch, its name kept from the catalog. Without it the stretch is Custom. */
/** One progression step: a short name and an optional video link (ADR 154, amended). */
export interface StretchStep { n: string; url?: string }
/** `steps`: a progression, easiest first (2 to 12 steps); `step`: the current one, 1-based, stored only past step 1 (ADR 154). */
/** `days`: with tier 'primary', the days it shows on (0 = Sunday, at least one and fewer than seven, sorted); none means every day. Old code ignores it and shows the stretch every day (brief stretch-board-add-no-library). */
/** When a stretch is done: before the workout (dynamic, drawn as Pre-workout) or after it (static, Post-workout). Optional: a stretch with none is read by `phaseOf` (lib/stretches.ts), never rewritten. */
export type StretchPhase = 'dynamic' | 'static';
export interface Stretch { id: string; n: string; group: string; tier: StretchTier; phase?: StretchPhase; days?: number[]; url?: string; note?: string; catalogId?: string; steps?: StretchStep[]; step?: number }
/** `group`: the group a catalog stretch belongs to (its main muscle), kept so promoting the experiment files it there. */
/** `fromLibrary`: it was a Library only stretch that moved here when that choice was retired; shown with a small tag. `catalogId`, `steps` and `step` come along from that stretch so nothing is lost, and go back onto it when it is added to your stretches. */
export interface StretchExperiment { id: string; n: string; url?: string; note?: string; group?: string; fromLibrary?: true; catalogId?: string; steps?: StretchStep[]; step?: number }
export interface StretchExtra extends StretchExperiment { day: number }
/** One week of stretch check-offs; keys of `done` are "<day 0-6>:<id>". */
export interface StretchWeek { done: Record<string, true>; skipped: Record<string, true>; extra: StretchExtra[] }

/* ---------- Muscles ---------- */
export type MuscleKey = 'neck' | 'traps' | 'frontdelt' | 'sidedelt' | 'reardelt' | 'rotatorcuff' | 'chest' | 'serratus' | 'biceps' | 'triceps' | 'forearms'
  | 'upperabs' | 'lowerabs' | 'obliques' | 'deepcore' | 'lats' | 'upperback' | 'lowerback' | 'glutes' | 'abductors' | 'adductors' | 'hipflexors'
  | 'quads' | 'hamstrings' | 'calves' | 'shins';
/** What an exercise trains: primary (p) and secondary (s) muscles, or `mob` for mobility work that is not counted. */
export interface MuscleTags { p?: MuscleKey[]; s?: MuscleKey[]; mob?: true }

/* ---------- Catalog (ADR 025, 026, 028) ---------- */
export type CatalogKind = 'exercise' | 'stretch' | 'supplement' | 'recipe';
/** A catalog row's `data`: the fields the app shows, already mapped to the app's names by `catalog:import`. */
export interface CatalogData {
  /** null: the dataset gives none (shown blank, not Other). */
  eq?: EquipmentKey | null;
  muscles?: MuscleTags;
  level?: string;
  force?: string | null;
  mechanic?: string | null;
  /** The dataset's own category (free-exercise-db: strength, stretching, cardio, ...). */
  category?: string;
  instructions?: string[];
  /** Supplements (DSLD): the product's form, e.g. Capsule, Powder. */
  form?: string;
  /** Supplements (DSLD): the year the label was entered and the product's UPC, so two labels of one product can be told apart (brief supplement-add-redesign). No amounts: those are read on demand. */
  entryYear?: number;
  upc?: string;
  /** Recipes (Wikibooks Cookbook): the recipe's category, ingredient lines (amount text included), steps and the time and servings it gives. */
  recipe?: { cat: RecipeCategory; ing: string[]; steps: string[]; servings?: number; minutes?: number; /** Estimated per-serving numbers the API adds while the stored estimate still matches (brief library-recipe-nutrition): `est.of` of `est.n` lines counted, `est.sEst` when `servings` is an estimate. */ kcal?: number; p?: number; c?: number; f?: number; micro?: Micro; est?: RecipeEst };
}

/** A catalog row as GET /api/catalog lists it (no instructions), or as the search returns it (supplements carry a brand). */
export interface CatalogItem { id: string; name: string; brand?: string; data: CatalogData }

/* ---------- Recipes (synced to the account as the list 'recipe', ADR 084) ---------- */
export type RecipeCategory = 'protein' | 'carbs' | 'sides' | 'sauces' | 'seasonings' | 'drinks' | 'breakfast' | 'dessert' | 'ready' | 'other';
/** One ingredient line: `n` is the name that is matched against the At home list, `amt` the free-text amount ("2 cups"); `home` is the id
 *  of the At home item the person linked it to by hand. `sub` is an Alternative to use if they do not have `n` (it never replaces `n`: the ingredient is at home when either is); `skip` marks an
 *  ingredient they leave out (listed, but not counted and never added to To get). `rid` is the id of one of the person's own Sauces or Seasonings recipes the
 *  line links to (`n` stays as the fallback text). `q` is how many of the linked food's own unit this line uses (0.1 to 100, only with `rid`; brief meals-from-foods):
 *  a meal's numbers are the sum of its linked lines times `q`. */
export interface RecipeIngredient { n: string; amt?: string; home?: string; rid?: string; q?: number; sub?: string; skip?: true }
/** A recipe you wrote or copied from the catalog (`from` is its catalog id then). Custom when it has no `from`. `edited`: a copy you changed
 *  after copying it (only on a recipe with a `from`). */
/** The recipe chips the person hid and reordered (brief recipe-filter-editing). */
export interface RecipeChips { hide?: RecipeCategory[]; order?: RecipeCategory[] }
/** What a ready-made food is (brief food-type-and-migration): a base ingredient, something you only heat or open, or a drink. Only meaningful when `cat` is `ready`. */
export type FoodType = 'ingredient' | 'ready' | 'drink';
/** What a recipe is used as (brief recipes-used-as-ingredients-tab): one or more. Left out, the labels are worked out from its category and `type` (`lib/recipeUses.ts`). */
export type RecipeUse = 'meal' | 'ingredient' | 'ready' | 'drink';
/** What a recipe covers on a plate (brief week-board): derived from its category and numbers until the person sets it. */
export type PlateMark = 'protein' | 'carb' | 'veg';
/** `own`: the person types this meal's numbers and the roll-up from its linked parts is only a hint (brief meals-from-foods). */
export interface Recipe { id: string; n: string; cat: RecipeCategory; type?: FoodType; uses?: RecipeUse[]; /** The food's usual meal (brief nutrition-meal-labels-year-repeat): a board item with no meal of its own follows it; one the person placed by hand keeps its own. One meal per food. */ meal?: PlanSlot; pairs?: string[]; counts?: PlateMark[]; fav?: true; own?: true; tags?: string[]; /** A ready-made food's At home item (brief ready-made-have-gate): an item id on Groceries Inventory, or '-' for Not tracked. Absent means matched by name. */ home?: string; /** Made from the grocery list and not confirmed yet (brief groceries-make-foods): only a literal true is kept; absent means confirmed. Cleared by Looks right. */ fromGroc?: true; ing: RecipeIngredient[]; steps: string[]; servings?: number; serving?: string; servingG?: number; minutes?: number; note?: string; from?: string; /** The id of the saved meal (`cfg.diet.meals`) this meal was made from by the move into Recipes (brief saved-meals-removal); lets a repeat or a second device find it instead of making a copy. */ fromMeal?: string; edited?: true; kcal?: number; p?: number; c?: number; f?: number; url?: string; usual?: number; unit?: string; plural?: string; /** Vitamins and minerals per serving (brief recipes-vitamins-minerals), beside kcal, p, c and f. */ micro?: Micro; /** Set when the vitamins and minerals (and numbers) were estimated from ingredient lines (brief recipe-auto-nutrition): `of` lines counted out of `n` that could count. Cleared by a hand edit of kcal, p, c, f or micro. An object so a later flag can join it. */ est?: RecipeEst }
/** How many ingredient lines an estimate counted (`of`) out of those that could count (`n`). */
export interface RecipeEst { of: number; n: number; /** Library recipes only (brief library-recipe-nutrition): the servings were estimated too, not read from the source. Cleared when the servings are changed by hand. */ sEst?: true }

/* ---------- Diet (ADR 086) ---------- */
/** Daily targets you typed: calories, and protein, carbs and fat in grams. */
/** How fast you want to gain or lose: a preset, or 'custom' with `rate` lb a week. Left out: the goal date sets it, else Steady. */
export type DietPace = 'slow' | 'steady' | 'fast' | 'custom';
/** One food in a saved meal: a diet entry without its id and day (`from` is the recipe id when it was logged from one). */
export interface SavedItem { n: string; kcal: number; p: number; c?: number; f?: number; from?: string }
/** A meal you saved from what you logged: a name and its foods (brief diet-saved-meals). Kept in `cfg.diet.meals`. */
export interface SavedMeal { id: string; n: string; items: SavedItem[] }
/** The meal of the day a planned item belongs to (brief week-board); an item with none is "not set". */
export type PlanSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';
/** One planned item (brief diet-meal-planner): a recipe (`k` 'r') or a saved meal (`k` 'm') by id; `x` is the recipe's portion (0.5 to 10), left out when it is 1. */
/** `e` are the ids of the food-log entries that checking the item as eaten added; it counts as eaten while any of them is still in the log. */
export interface PlanItem { k: 'r' | 'm'; id: string; x?: number; s?: PlanSlot; e?: string[]; /** Shown from the daily snack list, not stored (brief daily-snacks): never written to the plan; ticking or changing it stores a real item first. */ v?: true; /** Set with `v` on an item shown from a repeat: that repeat's `rid`, so a tap can skip it for one day. Never stored. */ rp?: string; /** Marked planned (brief nutrition-board-available-list): only items with `p` count toward the day's 8. Absent means available. */ p?: true }
/** One daily snack (brief daily-snacks): a recipe or food by id with its portion (0.5 to 10, left out when 1). Kept in `cfg.diet.snacks`, shown in Snack on every day of the plan window. */
export interface DailySnack { id: string; x?: number }
/** `mealsMoved` (brief saved-meals-into-recipes) is the saved-meal id to the Recipes meal it became, so each moves once. */
/** One repeat (brief nutrition-meal-labels-year-repeat): a recipe or saved meal shown on chosen weekdays of every week from `from` on, stored once (shown like a daily snack, never copied into each day). `rid` names the repeat so a skip can point at it; `days` are weekdays, 0 Sunday to 6 Saturday; `x` is the recipe's portion (left out when 1). */
export interface RepeatItem { rid: string; k: 'r' | 'm'; id: string; x?: number; s?: PlanSlot; days: number[]; from: string; /** Keep handy (brief nutrition-keep-handy): shown in its meal's tray instead of on the day's card; `true` or absent. */ h?: true; /** Planned (brief nutrition-planned-available-tray): the repeat shows on the plate as planned on every day it appears; `true` or absent, never with `h`. */ p?: true }
export interface DietCfg { kcal?: number; protein?: number; carbs?: number; fat?: number; pace?: DietPace; rate?: number; meals?: SavedMeal[]; mealsMoved?: Record<string, string>; plan?: Record<string, PlanItem[]>; /** The daily snack list, at most 6 (brief daily-snacks). */ snacks?: DailySnack[]; /** Day to the ids of listed snacks skipped on that day only. */ snackSkips?: Record<string, string[]>; /** Repeats, at most 12 (brief nutrition-meal-labels-year-repeat). */ repeats?: RepeatItem[]; /** Day to the `rid`s of repeats skipped on that day only. */ repeatSkips?: Record<string, string[]>; /** Meals whose plate hints are switched off (brief nutrition-plate-hints-per-meal): no plate check line and no one-tap fix there, on any day. Every hint shows when unset. */ hintsOff?: PlanSlot[]; /** Day to the meals whose plate hint is hidden on that day only. */ hintSkips?: Record<string, PlanSlot[]>; /** The saved appliances and notes line the assistant uses (brief assistant-my-kitchen). */ kitchen?: Kitchen }
/** One thing you ate on one day (`d`, local date; `c` and `f` are carbs and fat in grams, left out when not entered): the numbers are a snapshot, so editing a recipe later never changes them. `from` is the recipe id when it was logged from one; `t` is the local hour (0 to 23) it was added, for today only, used to suggest foods near that hour. */
export interface DietEntry { id: string; d: string; n: string; kcal: number; p: number; c?: number; f?: number; from?: string; t?: number; /** The meal this entry was logged into (button review N8): set when a meal's own Add logs it; absent means it lands by its food's usual meal or the hour it was logged (`placeEaten`). */ s?: PlanSlot; /** Vitamins and minerals as eaten, from a lookup or scan that listed them (brief food-vitamins-minerals). */ micro?: Micro; /** The portions the stored totals are for (0.5 to 99; brief portion-scaled-micros). Absent on an entry logged before it: one portion of its numbers. */ x?: number; /** True when the vitamins and minerals came from a recipe whose numbers were estimated (brief recipe-auto-nutrition); a snapshot like the numbers. */ est?: true; /** The foods a combined entry was made of (brief meal-composer), 1 to 10; the entry's own totals stay the stored source and are not recomputed from these. Absent on a single food. */ parts?: DietPart[] }

/** One food of a combined entry: a snapshot at logging time. `q` is the amount (0.1 to 100) in the food's unit `u`; `kcal`, `p`, `c` and `f` are already multiplied by `q`. `from` is the saved food's id when it had one. No vitamins and minerals per part: the entry's `micro` is the total. */
export interface DietPart { n: string; from?: string; q: number; u?: string; kcal: number; p: number; c?: number; f?: number }

/* ---------- Snapshots and the data file ---------- */
/** An exercise to try (an Experiment list entry). */
export interface Experiment { id: string; ex: string; ph: PhaseKey | null; note: string }

/** What the export and backup builders read: the app's state at one moment. */
export interface Snapshot {
  cfg: Cfg;
  logs: Logs;
  programs: Record<string, Program>;
  library: LibraryItem[];
  body: BodyEntry[];
  experiments?: Experiment[];
  stretches?: Stretch[];
  stretchExps?: StretchExperiment[];
  stretchWeeks?: Record<string, StretchWeek>;
  supp?: Supplements;
  grocery?: GroceryData;
  recipes?: Recipe[];
  diet?: DietEntry[];
}

/** A data file after `normalizeData` has checked and cleaned it. `config` holds only the keys the file had. */
export interface DataFile {
  exportedAt?: string;
  config: Partial<Cfg>;
  programs: Record<string, Program>;
  library: LibraryItem[];
  logs: Logs;
  weeks: Record<string, Week>;
  body: BodyEntry[];
  experiments: Experiment[];
  stretches: { items: Stretch[]; experiments: StretchExperiment[] } | null;
  stretchWeeks: Record<string, StretchWeek>;
  supplements: Supplements | null;
  grocery: GroceryData | null;
  recipes?: Recipe[]; // left out when the file has none
  diet?: DietEntry[]; // left out when the file has none
}

/* ---------- Production issues (admin screen; the server's /api/issues, ADR 013 amendment) ---------- */
export type { IssueStatus };
export type IssueCounts = Record<IssueStatus, number>;
/** One fingerprint of a scrubbed error report. Times are ISO strings. */
export interface Issue {
  fingerprint: string;
  kind: 'error' | 'server' | 'sync' | 'unhandledrejection';
  message: string;
  topFrame: string;
  page: string;
  firstSeen: string;
  lastSeen: string;
  occurrences: number;
  firstVersion: string;
  lastVersion: string;
  status: IssueStatus;
  note: string;
}
