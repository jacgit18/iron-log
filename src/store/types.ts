/* The app store's state and actions, in one place: the core store (useAppStore) and its three slices
   (editor, settings, wellness, grocery) read and write each other through get(), so they share one AppState.
   Sheet forms (the `d` a save action receives) are typed loosely as `Form`; the sheets in components/ own their shape. */
import type { StoreApi } from 'zustand';
import type { SyncStatus } from '../sync/apiDb.js';
import type {
  BodyEntry, CatalogItem, RepeatItem, Cfg, DailySnack, DataFile, DietEntry, DietPace, DietPart, PlanSlot, Grocery, GroceryData, GroceryItem, GroceryLine, GroceryMonth, GroceryShare, GroceryUnit, EquipmentId, Experiment, FlatSlot, FoodType, LibraryItem, LogEntry, Logs, Recipe, RecipeUse, RecipeChips, MuscleKey, MuscleTags, PhaseKey, ProgKey, Program,
  ProgramSlot, SlotType, Snapshot, Stretch, StretchExperiment, StretchPhase, StretchStep, StretchWeek, SupplementIngredient, SupplementNutrient, SupplementServing, SupplementSlot, Supplements, Week,
} from '../types.ts';
import type { SkippedDay } from '../lib/dayPicker.ts';
import type { AddedItem } from '../lib/weekDraftApply.ts';
import type { WeekDraftItem, WeekSkip } from '../shared/weekDraft.ts';
import type { Price } from '../lib/recipeDraftState.ts';
import type { RecipeDraftEvent } from '../shared/recipeDraft.ts';
import type { Micro } from '../shared/foodMicro.ts';
import type { ProgramDraft } from '../shared/programDraft.ts';
import type { ChangeBase } from '../lib/draftProgram.js';
import type { TimeChoice } from '../lib/supplementTimes.ts';
import type { ExcelImport } from '../lib/excelImport.ts';
import type { BackupInfo } from '../lib/autoBackup.ts';
import type { ServerBackupList } from '../lib/serverBackups.ts';
import type { FillFields } from '../lib/recipeFill.ts';

export type Flag = (text: string) => void;

/* ---------- Sheet forms: what each sheet hands its save action ---------- */
/** The exercise-typing field's result: an existing exercise id, or '__new' with the typed name in `nn`. A catalog exercise picked in
 *  the field comes as `ex` = its catalog id with the item in `cat`; the save adds it to the library first when it is not there yet (ADR 036). */
export interface ExerciseChoice { ex: string; nn: string; cat?: CatalogItem }
/** Video link and equipment typed for a new exercise (or a link for an existing one). */
export interface ExerciseExtras { nu?: string; ne?: EquipmentId | '' }
export type PhaseChoice = PhaseKey | '' | null;
/** The Experiment sheet and the board's add-to-day sheet (which has no id). */
export interface ExperimentForm extends ExerciseChoice, ExerciseExtras { id?: string; ph: PhaseChoice; note?: string }
/** The exercise details sheet. Fields left out stay as they were. `tags: null` means back to the default tags. */
export interface ExerciseDetailsForm { name?: string; url?: string; eq?: EquipmentId | ''; step?: number | null; max?: number | null; ph?: PhaseChoice; rm?: string | number | null; tags?: MuscleTags | null; /** Progression steps (2 to 12) and the current one; `null` clears them, left out keeps them. */ prog?: StretchStep[] | null; progAt?: number | null; /** Cardio only: the half of the Board day the exercise sits in; `post` clears it (the default). */ cardioAt?: 'pre' | 'post' }
export interface SlotFormItem extends ExerciseChoice, ExerciseExtras { ph: PhaseChoice; /** Cardio only: the exercise's Pre-workout or Post-workout choice (saved on the exercise). */ cardioAt?: 'pre' | 'post'; w: number | null; bw?: boolean; rx?: string; note?: string; /** The exercise's progression steps and current one as the form shows them; left out keeps what the exercise has. */ prog?: StretchStep[]; progAt?: number }
/** The card (slot) editor. `target` aims it at a program and day when it was opened from the board. */
export interface SlotForm {
  id: string | null; sec: string; tier: string; type: SlotType; note: string; day: number; idx: number | null;
  target?: { key: string; day: number } | null; items: SlotFormItem[];
  /** Adding only: put a copy of the new card on each of these days (each copy gets its own id). Overrides `day`. */
  days?: number[];
  /** Adding from an Experiment entry (To program): the entry leaves the list once the card is saved, and one Undo takes the card out again and puts the entry back. */
  fromExp?: string;
}
/** `cat`: a new stretch picked from the catalog in the sheet; it is saved with that catalog id and name (ADR 036). */
export interface StretchForm { id?: string; n: string; url?: string; note?: string; group?: string; tier?: string; phase?: string; days?: number[]; steps?: StretchStep[]; step?: number; cat?: CatalogItem | null; /** Saved from a Stretches to try card: that entry leaves the list, and Undo puts it back. */ fromExp?: string }
export interface StretchExpForm { id?: string; n: string; url?: string; note?: string; group?: string }
export interface SupplementForm { id?: string; n: string; slot?: string; dose?: string; note?: string; /** What is in one serving; left out, an edit keeps what the item has. */ nutrients?: SupplementNutrient[]; /** Active ingredients in one serving (brief supplement-active-ingredients); left out, an edit keeps what the item has. */ ingredients?: SupplementIngredient[]; /** Capsules or tablets in one serving; null clears it, left out keeps it. Shared by every section the product is in. */ serving?: SupplementServing | null; /** Servings taken each time (1 clears it), left out keeps what the item has. Per section. */ portion?: number }
/** The log sheet's save: the entry plus the optional changes it can make along the way. */
export interface LogForm {
  entry: LogEntry; ph: PhaseKey | null; makeDefault: boolean; makeExDefault: boolean;
  rm: number | null | undefined; done: boolean; eq?: EquipmentId | ''; url?: string;
  step?: number | null; // lb the exercise goes up by; null clears it, left out leaves it as saved
  max?: number | null; // lb the machine goes up to (brief machine-max-weight); null clears it, left out leaves it as saved
}
/** Anything a sheet or host gives us that has no shape of its own yet. */
type Loose = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/* ---------- Notes: what the board tells you after you change it ---------- */
export interface MoveNote {
  slot?: string;
  batch?: Record<string, number | null>;
  from?: number;
  fromShown: number;
  to: number;
  week: string;
  lines: string[];
  alt?: number | null;
}
export interface UncheckNote {
  week: string;
  text: string;
  entries: Logs; // what the uncheck removed, so Undo can put it back
  done: Record<string, boolean>; // key -> was it done before
}
/** After a card is skipped: its Undo un-skips it and puts back the ticks the skip cleared. */
export interface SkipNote {
  week: string;
  slotId: string;
  key?: string; // the week.skipped key that was set; the card's id unless one superset exercise was skipped
  text: string;
  done: string[]; // the done keys the skip cleared
}

/** After a weigh-in is saved from the Board, where its row is now gone: the Undo removes that entry and puts the typed number back. */
export interface BodyWeightNote {
  week: string;
  typed: string;
  at: string; // this save: a new one takes focus again
  d: string; // with w, the saved entry: if the week no longer reads like this, the Undo is stale. Not updatedAt, which a pull from the server drops
  w: number;
  prev?: BodyEntry; // an entry this save replaced (another device logged the week meanwhile)
  goalStart?: { w: number; d: string }; // set when this save started the goal
  goalWas: string; // the goal as this save left it, as JSON: one set since may have taken the saved entry as its start
}

/** An open sheet: its `type` plus whatever that sheet needs. */
export interface Modal { type: string; [key: string]: Loose }

export interface ImportDraft {
  data: DataFile | ExcelImport;
  name: string;
  kind: 'json' | 'excel';
  useSettings?: boolean;
  sel?: Record<string, boolean>;
}

export interface Ready {
  cfg: boolean; logs: boolean; week: boolean; programs: boolean; lib: boolean; body: boolean; exp: boolean; str: boolean; strHist: boolean; strWeek: boolean; supp: boolean;
  groc: boolean; grocMonths: boolean; // the grocery list's catalogue and its months (ADR 039)
}

export type ExportKind = 'csv' | 'xlsx-all' | 'xlsx-week' | 'data';
/** The host's downloads handle (or the plain blob-link one). */
export interface Downloads { save(file: { filename: string; data: Loose }): Promise<unknown> }

/* ---------- Slices ---------- */
/** Body weight: one weigh-in per week, and the goal kept in the config. */
export interface BodySlice {
  bwDraft: { wk: string; value: string; focus?: boolean }; // the Board row's typed number; in the store so Undo can put it back
  bwNote: BodyWeightNote | null;
  setBwDraft(value: string): void;
  clearBwFocus(): void;
  saveBodyWeight(v: string | number): boolean;
  undoBodyWeight(): void;
  dismissBodyWeight(): void;
  setBodyGoal(raw: string | number, by?: string): boolean;
  clearBodyGoal(): void;
  deleteBodyWeight(wk: string): void;
}

/** The to-do goals on Progress → Goals, kept in `cfg.goalList` (brief todo-goals). Each change that can be taken back offers Undo (noteRemoved scope `todogoal`). */
export interface GoalListSlice {
  /** Adds a goal at the top of the list; an error message, or null when added. */
  addTodoGoal(title: string): string | null;
  /** Ticks an open goal (today's date, with Undo) or reopens a done one. */
  toggleTodoGoal(id: string): void;
  /** Saves the edit sheet; an error message (empty title, goal gone), or null. */
  saveTodoGoal(d: { id: string; t: string; note: string; by: string; ex: string }): string | null;
  /** Removes a goal and offers Undo. */
  deleteTodoGoal(id: string): void;
  /** Puts the goal's exercise on Ideas to try once (with Undo); false when it has none, is already there or data is not ready. */
  addTodoGoalToIdeas(id: string): boolean;
}

/** The tips on Program → Tips, kept in `cfg.tipList` (brief tips-library). Delete and pin or unpin offer Undo (noteRemoved scope `tip`). */
export interface TipListSlice {
  /** Saves the New or Edit sheet (a blank `id` adds at the top); an error message (missing title or text, too long, cap, tip gone), or null. */
  saveTip(d: { id: string; t: string; body: string; tag: string; ex: string; pin: boolean }): string | null;
  /** Pins a tip to the top or unpins it, with Undo. */
  toggleTipPin(id: string): void;
  /** Removes a tip and offers Undo. */
  deleteTip(id: string): void;
}

/** The experiment list and the exercise library: exercises and equipment, and putting them on a day. */
export interface LibrarySlice {
  setExperiments(experiments: Experiment[]): void;
  saveExperiment(d: ExperimentForm): string | null;
  /** Adds an exercise to the Ideas to try list unless it is already there; returns whether it was added. */
  addIdeaToTry(ex: string): boolean;
  /** The exercise id a sheet's choice stands for, adding it to the library first when it is new. */
  resolveExerciseChoice(d: ExerciseChoice & ExerciseExtras, chosen: string): string;
  applyExerciseUrl(ex: string, raw: string | null | undefined): void;
  /** Saves a Note field's text as the exercise's own note (trimmed, up to 200 characters; '' removes it); no write when unchanged. */
  applyExerciseNote(ex: string, text: string | null | undefined): void;
  applyExerciseEq(ex: string, eq: EquipmentId | '' | null | undefined): void;
  /** Moves the exercise's current progression step by `dir` (-1 back, 1 forward) for every card with it; stops at the ends, no write at an end or for an exercise without steps. */
  moveExerciseStep(ex: string, dir: number): void;
  addEquipment(name: string): EquipmentId | null;
  removeEquipment(id: string): boolean;
  createExercise(d: { nn: string } & ExerciseExtras): string;
  addExerciseToDay(col: number, d: ExperimentForm): string | null;
  saveExerciseDetails(exId: string, d: ExerciseDetailsForm): string | null;
  createLibraryExercise(d: ExerciseDetailsForm): string | null;
  /** Adds a catalog exercise to the library as a snapshot under its catalog id (ADR 026). Returns an error message, or null. */
  addCatalogExercise(item: CatalogItem): string | null;
  deleteExercise(exId: string): string | null;
  deleteExperiment(id: string): void;
  addToDay(entryId: string, col: number): boolean;
  /** Adds an idea to a day of this week and offers Undo (the sheet's This week only); Undo takes out only the card just added. */
  addIdeaToDay(entryId: string, col: number): boolean;
  removeExtra(slotId: string): void;
  /** Changes an item's name, description or days (`days: undefined` = every day) in place: its id, so its ticks, stay. False when nothing changed or the name would be empty. */
  /** `d` is the Stretches day it was removed from, where its Undo shows. */
}

/** Rest days, day swaps, phases and the week's program, and moving a card to another day. */
export interface ProgramSlice {
  restOverflow(n: number): FlatSlot[];
  setRestDay(n: number, opts?: { skipOverflow?: boolean }): boolean | undefined;
  /** Change a rest day's date: false unless it is a day of this week, no later than today, and `n` is a rest day. */
  setRestDate(n: number, date: string): boolean;
  swapDays(d: number, dir: number): boolean;
  setPhase(slotId: string, idx: number, ph: PhaseKey): void;
  setWeekProg(k: ProgKey): void;
  setMode(mode: Cfg['mode']): void;
  moveSlot(slotId: string, day: number): void;
  undoMove(): void;
  dismissMove(): void;
}

/** Ticking, skipping and moving cards on the board, and the order suggestions that follow. Write path of the checks: the board reorder tests cover it. */
export interface BoardSlice {
  mutateChecks(fn: (w: Week) => void, opts?: { removeLogged?: boolean; label?: string }): boolean;

  undoUncheck(): void;
  dismissUncheck(): void;
  undoSkip(): void;
  dismissSkip(): void;
  checkCard(slotId: string, on: boolean): void;
  checkItem(slotId: string, idx: number, on: boolean): void;
  checkDay(day: number, on: boolean): void;
  skipCard(slotId: string): void;
  /** Skip (or bring back) one exercise of a superset for the week; the Undo notice puts it back. */
  skipItem(slotId: string, idx: number): void;
  skipCards(ids: string[]): void;
  /** Take exercise `idx` out of a superset card and put it on the displayed day `day` for this week only (Undo in the notice). */
  moveSupersetItem(slotId: string, idx: number, day: number): boolean;
  /** Put a moved exercise (and any move made from its cards) back in its superset; what was ticked or skipped on the new cards goes back with it. */
  unmoveSupersetItem(movedId: string): boolean;
  moveCards(ids: string[], day: number): void;
}

/** Writing and editing log entries, and the lift and frequency goals. */
export interface LogSlice {
  addEntry(slotId: string, idx: number, entry: LogEntry, opts?: { check?: boolean }): boolean;
  quickLog(slotId: string, idx: number): void;
  submitLog(slotId: string, idx: number, form: LogForm): boolean;
  setLiftGoal(exId: string, key: string, raw: string | number, by?: string, from?: string, scale?: boolean): boolean;
  clearLiftGoal(exId: string, key: string): void;
  setFreqGoal(exId: string, raw: string | number): boolean;
  clearFreqGoal(exId: string): void;
  updateLog(exId: string, target: LogEntry, entry: LogEntry): boolean;
  deleteLog(exId: string, target: LogEntry): boolean;
}

/** The downloads: CSV, Excel and the full data file. */
export interface ExportSlice {
  exporting: ExportKind | null; // which export is running
  runExport(kind: ExportKind, fn: (dl: Downloads) => Promise<unknown>): Promise<void>;
  exportCsv(): Promise<void>;
  downloadExcel(which: 'all' | 'week'): Promise<void>;
  buildExportFile(kind: Exclude<ExportKind, 'csv'>): Promise<{ filename: string; data: Loose }>;
  downloadData(): Promise<void>;
}

/** The card the Program editor last moved to another day: its old day and place, and the day it went to. */
export interface EdMoved {
  key: string; from: number; to: number; idx: number; slot: ProgramSlot;
  /** Only for a move to another program: where it went (program key and name) and the card as it was, with its old id, for Undo. */
  toKey?: string; toLabel?: string; orig?: ProgramSlot;
}
/** The cards the Program editor last copied from one day to another: their ids, so Undo can take them back out. */
export interface EdCopied { key: string; from: number; to: number; ids: string[] }
export interface EdRemoved { key: string; day: number; idx: number; slot: ProgramSlot }

export interface EditorSlice {
  edProg: string | null; // 'A' | 'B' (in the rotation) or 'L:<id>' (a library program); null = the one on the board
  edDay: number;
  edKey(): string;
  edItem(): LibraryItem | null;
  edProgram(): Program;
  edName(): string;
  /** `fromExp`: an Experiment entry the sheet starts from; it leaves the list once the card is saved. */
  openAddToProgram(col: number, fromExp?: string): void;
  setEdProg(edProg: string | null): void;
  setEdDay(edDay: number): void;
  /** Saves a program by key: 'A', 'B' or 'L:<library id>'. */
  saveProg(key: string, prog: Program): void;
  saveEdited(prog: Program): void;
  editProgram(fn: (prog: Program) => void): boolean;
  /** Fills the empty active program from a starter (lib/starterPrograms.ts). Returns why it could not, or null. */
  applyStarter(starterId: string, perWeek: number): string | null;
  setLibrary(library: LibraryItem[]): void;
  moveEdSlot(i: number, dir: number): void;
  /** Drag and drop in the Program editor: move the open day's card at `from` so it sits at `to`. */
  reorderEdSlot(from: number, to: number): void;
  /** The card the Program editor last removed, so its Undo notice can put it back where it was. */
  edRemoved: EdRemoved | null;
  removeEdSlot(i: number): void;
  /** Switches the open day's card at `i` off the Board (or back on); the card and its history stay. */
  toggleEdSlotOff(i: number): void;
  undoRemoveEdSlot(): void;
  dismissEdRemoved(): void;
  /** The card the Program editor last moved to another day, so its notice can offer Undo. */
  edMoved: EdMoved | null;
  /** Moves the open day's card at `i` to the end of its section on day `toDay` of the same program. */
  moveEdSlotToDay(i: number, toDay: number): void;
  /** Moves the open day's card at `i` to day `toDay` of another program (or the same one: then it is `moveEdSlotToDay`). */
  moveEdSlotToProgram(i: number, toKey: string, toDay: number): void;
  undoMoveEdSlot(): void;
  dismissEdMoved(): void;
  /** The cards last copied to another day, so the notice can offer Undo. */
  edCopied: EdCopied | null;
  /** Copies every card of the open day to the end of its section on day `toDay` of the same program, with new ids. */
  copyEdDay(toDay: number): void;
  undoCopyEdDay(): void;
  dismissEdCopied(): void;
  setDaySub(v: string): boolean;
  renameLibItem(raw: string): false | void;
  libSnapshot(name: string, prog: Program, from: string, auto: boolean): LibraryItem;
  saveCurrentAs(name: string): void;
  loadVersion(target: string, slot: ProgKey): void;
  deleteLibItem(id: string): void;
  archiveLibItem(id: string): void;
  restoreLibItem(id: string): void;
  /** `from` 'empty' starts with seven empty days (ADR 021); 'A' or 'B' starts as a copy of that program. */
  createProgram(name: string, from: ProgKey | 'empty', keepOpen?: boolean): boolean;
  /** Makes a library program from a starter (lib/starterPrograms.ts) and opens it in the editor; the open sheet stays. Returns why it could not, or null. */
  createStarterProgram(starterId: string, perWeek: number, name: string): string | null;
  /** Saves an assistant draft as a new library program (ADR 163); `names` are the exercise names the card showed. Returns an error sentence, or null when saved. */
  createProgramFromDraft(draft: ProgramDraft, names?: Record<string, string>, base?: ChangeBase): string | null;
  saveSlot(d: SlotForm): string | null;
}

export interface SettingsSlice {
  importDraft: ImportDraft | null;
  importBusy: boolean;
  importError: string;
  importCount: number;
  setImportUseSettings(v: boolean): void;
  setImportSection(k: string, v: boolean): void;
  setPct(p: PhaseKey, raw: string | number): boolean; // false: refused (bad value, or still loading)
  setRxOverride(p: PhaseKey, raw: string): boolean;
  setRest(raw: string | number): boolean;
  setHideKg(hide: boolean): void;
  setInjuryPrevention(on: boolean): void;
  setRm(exId: string, raw: string | number): boolean;
  setCfgField<K extends keyof Cfg>(k: K, v: Cfg[K]): void;
  readImportFile(file: File | null | undefined): Promise<void>;
  pasteImport(text: string): Promise<void>;
  applyImport(mode: 'merge' | 'replace'): Promise<void>;
}

/** What Not a food did, so Undo can put it back (brief grocery-not-food): the item, the Food that was taken back (or null), and the kept Food that was confirmed (or null). */
export interface NotAFoodDone { itemId: string; removed: Recipe | null; kept: string | null }

/** The Grocery section's add-item form: what was typed. `price` is dollars as text; `every` makes it an Every-month item (else When out); `oneTime` (quick add on Shopping) makes a When-out item that is out, which is the only way `every` is read. */
export interface GroceryForm { n: string; store: string; qty: string; price: string; every: boolean; note?: string; unit?: GroceryUnit | ''; oneTime?: boolean; /** The receipt form's Not a food tick (brief grocery-not-food): the item is made already flagged, so it makes no Food. */ nonFood?: boolean; /** Items a receipt made with its own wording as the name (brief receipt-tidy-names): marked until the person confirms the name. */ tidy?: boolean }

/** What the last single-item delete took out (or, with `verb`, what an add put in): `text` is the notice ("Removed <text>."), `restore` puts it back. */
export interface Removed { id: number; scope: string; text: string; restore: () => boolean | void; /** The bold first word of the notice (default Removed); an Undo of an add says Added. */ verb?: string; /** The flag Undo shows (default Put back); an Undo of an add says Removed. A function is read after the restore, for a count only it knows. */ undone?: string | (() => string); /** True when the notice must not take focus (a one-tap log on a long page: the page must not jump). */ quiet?: boolean }

export interface RemovedSlice {
  removed: Removed | null;
  noteRemoved(scope: string, text: string, restore: () => boolean | void, opts?: { verb?: string; undone?: string | (() => string); quiet?: boolean }): void;
  undoRemoved(): void;
  /** Drop the Undo; with a scope, only when it belongs to that list. */
  dismissRemoved(scope?: string): void;
}

/** Your food log and typed targets (ADR 086): entries are saved as the document diet/main, the targets as cfg.diet. */
/** What a batch copy did: the days it reached, the days it skipped with why, the one sentence to show, and an error text when nothing was written. */
export interface BatchResult { done: string[]; skipped: SkippedDay[]; message: string; error: string | null }

export interface DietSlice {
  diet: DietEntry[];
  saveDiet(): void;
  addDietEntry(d: { d: string; n: string; kcal: number; p: number; c?: number; f?: number; from?: string; micro?: Micro; est?: true; x?: number; parts?: DietPart[] }): { id: string | null; error: string | null }; // an error text (full day, bad numbers), else the new id; an entry for today is stamped with the local hour (`t`)
  replaceDietEntry(id: string, d: { d: string; n: string; kcal: number; p: number; c?: number; f?: number; micro?: Micro; est?: true; s?: PlanSlot; parts?: DietPart[] }): { id: string | null; error: string | null; replaced: boolean; undo: (() => boolean) | null }; // Combine foods after a log (brief goes-with-combine): one write that takes entry `id` out and puts `d` in its place (same position, same hour); the day count never rises. `replaced` is false when `id` was already gone (then `d` is just added); `undo` puts the original back only while the new entry is untouched
  copyDietEntry(id: string, toDay: string, move?: boolean): { id: string | null; error: string | null }; // the same food on another day (numbers, micronutrients and hour kept); a move also removes the original and offers Undo (brief nutrition-move-copy-eaten)
  restoreDietEntry(orig: DietEntry, written: DietEntry): boolean; // Undo of an add-on (brief meal-addon): puts `orig` back in place only while the stored entry still equals `written`; false when it changed or is gone
  updateDietEntry(id: string, patch: { n?: string; kcal?: number; p?: number; c?: number | null; f?: number | null; micro?: Micro | null; x?: number | null; from?: null; parts?: DietPart[] }): string | null; // an error text, or null when saved
  setDietPortion(id: string, x: number, max?: number): string | null; // Less and More (brief nutrition-log-first-portion-row): the entry's own numbers scaled to x portions (0.5 up to `max`, default 10 like the Edit sheet; calories stay under 9,999; refused if an amount would be dropped) and x recorded; an error text, or null when saved
  removeDietEntry(id: string, undoNotice?: boolean): void; // Undo is offered (noteRemoved 'diet') unless undoNotice is false
  setDietPace(pace: DietPace | null, rate?: number): string | null; // null goes back to the goal date (else Steady); Custom needs a rate; an error text, or null
  saveDietMeal(name: string, entryIds: string[]): string | null; // makes a Recipes meal from those entries (brief saved-meals-into-recipes); an error text, or null when saved
  moveSavedMeals(): number; // copies each saved meal not yet moved into Recipes as a meal, once; the old list is left as it is (brief saved-meals-into-recipes); how many were made
  copyDietEntries(id: string, days: string[], move?: boolean): BatchResult; // one eaten food to several days in one write: days up to today get an entry, days ahead a plan card (recipe-linked foods only); a full or invalid day is skipped and named; a move takes one day and offers Undo (brief nutrition-multi-day-picker)
  copyPlanItems(day: string, index: number, days: string[]): BatchResult; // a planned item to the same meal of several days in one plan write; days that can't take it are skipped and named
  addPlanItemToDays(kind: 'r' | 'm', id: string, days: string[], slot?: PlanSlot, portion?: number): BatchResult; // one recipe or saved meal on several days in one plan write; days that can't take it are skipped and named (`message` is empty on success: the caller words it)
  addWeekDraft(items: WeekDraftItem[]): { error: string | null; added: AddedItem[]; skipped: WeekSkip[] }; // the assistant's week draft (brief assistant-week-draft): every usable line becomes a planned item in one plan write, or none does and an error text says why; checked against the plan as it is now
  undoWeekDraft(added: AddedItem[]): number; // takes out exactly the items one addWeekDraft put there (not one eaten since) in one plan write; how many went
  addPlanItem(day: string, kind: 'r' | 'm', id: string, slot?: PlanSlot, portion?: number): string | null; // puts a recipe or saved meal on a day of the plan, in a meal when given; an error text, or null
  movePlanItem(day: string, index: number, toDay: string, slot?: PlanSlot): string | null; // moves a planned item to a meal of a day (the same day changes only its meal); an error text, or null
  setFoodMeal(id: string, meal: PlanSlot | undefined): string | null; // sets a food's usual meal (a recipe's `meal`) and makes every planned copy of it follow it; an error text, or null
  followFoodMeal(id: string, meal: PlanSlot): void; // moves every hand-placed planned copy of the recipe to `meal`
  setPlanPortion(day: string, index: number, portion: number): void; // a recipe's portion (half steps, 0.5 to 10)
  removePlanItem(day: string, index: number): void; // a listed daily snack removed from a day is skipped on that day only
  saveDailySnacks(list: DailySnack[]): void; // the daily snack list (cfg.diet.snacks, at most 6; brief daily-snacks); an empty list clears it
  skipDailySnack(day: string, id: string): void; // a listed snack is not shown on that day (it returns on the others)
  realizeDailySnack(day: string, id: string): number | string; // stores a shown listed snack as a real item of that day's Snack; its index, or an error text (outside the plan window; a day already holding 8 planned things still takes it, snacks never count toward the 8)
  unstoreDailySnack(day: string, index: number): void; // takes back a snack just stored when its log failed (does nothing for an item with an eaten mark)
  saveRepeat(day: string, item: { k: 'r' | 'm'; id: string; x?: number; s?: PlanSlot }, days: number[], rid?: string, handy?: boolean): string | null; // repeats the item on those weekdays (0 Sunday to 6 Saturday) of every week from `day`, stored once in cfg.diet.repeats (at most 12); with `rid`, changes that repeat's days; `handy` keeps it in its meal's tray on every day from today instead (at most 24, brief nutrition-keep-handy); an error text, or null
  stopRepeat(rid: string): void; // removes the repeat and its skips; items already stored on a day stay
  dropRepeatsFor(id: string): RepeatItem[]; // a deleted recipe or meal takes its repeats and their skips with it; the removed repeats come back for Undo
  restoreRepeats(list: RepeatItem[]): void; // puts repeats back (Undo of a recipe delete)
  setPlateHint(slot: PlanSlot, on: boolean): void; // switches the plate hint of one meal on or off for every day (cfg.diet.hintsOff)
  dismissPlateHint(day: string, slot: PlanSlot): void; // hides the plate hint of one meal on that day only (cfg.diet.hintSkips)
  skipRepeatDay(day: string, rid: string): void; // the repeat is not shown on that day only
  realizeRepeat(day: string, rid: string, planned?: boolean): number | string; // stores a shown repeat as a real item of that day and skips the repeat there; its index, or an error text (day full or outside the window)
  unstoreRepeat(day: string, index: number, rid: string): void; // takes back an item realizeRepeat just stored when its log failed
  addPlateFix(day: string, id: string, slot: PlanSlot): string; // the plate check's one-tap fix: adds the recipe to the meal and marks it planned; '' on success, else the reason (an error, or the 8-planned cap: the food is still added, just not marked)
  setPlanned(day: string, index: number, on: boolean): string | null; // marks a stored item planned or unmarks it; an error text when the day already holds 8 planned things
  planRow(day: string, ref: { index?: number; rid?: string }, forward: boolean): { ok: boolean; message: string }; // Plan from a tray row or card (`index` a stored item, `rid` a repeat or handy food shown that day, stored first): this day, or with `forward` the later days it appears too, in one write; refused (nothing stored) when the day holds 8 planned things; gives an Undo notice
  unplanRow(day: string, index: number, rid?: string): string | null; // Unplan: the item goes back to the tray (a shown planned repeat is stored first, unplanned); an error text, or null; gives an Undo notice
  setPlanEaten(day: string, index: number, ids: string[]): void; // marks a planned item eaten by the log entries its check added (none clears it)
  planToShopping(days: string[], month?: string, today?: string): { added: number; already: number; refused: string | null; recipes: number; ids: string[] }; // the days' planned, uneaten recipes' missing ingredients go on Shopping; `month` is the Shopping month (YYYY-MM, default the clock's); `today` (YYYY-MM-DD, default the clock's) sets the window the listed daily snacks show in; `ids` are the items it created, for Undo
  uncheckPlanItem(day: string, index: number): void; // removes the entries its check added and clears the mark
  setDietTarget(key: 'kcal' | 'protein' | 'carbs' | 'fat', value: number | null): string | null; // null clears the typed number (the recommendation is used again); an error text, or null
}

/** Your recipes (ADR 084): saved as the document recipes/main, like the other lists. */
export interface RecipesSlice {
  recipes: Recipe[];
  recipesLoaded: boolean; // the recipes list has been read (from this browser, or pulled from the account): a write built on it before then could replace the account's list
  saveRecipes(): void;
  setRecipeMicro(id: string, micro: Micro): string | null; // one serving's vitamins and minerals onto a recipe that has none (never overwrites; brief portion-scaled-micros); an error text, or null
  setRecipeUsual(id: string, usual: number | undefined): string | null; // the usual portion alone (undefined clears it); an error text when the recipe is gone, else null
  setRecipeHome(id: string, home: string | null): void; // a ready-made food's At home item: an item id, '-' for Not tracked, null to match by name again (brief ready-made-have-gate)
  toggleRecipeFav(id: string): void; // the star on a recipe (brief recipes-find-type-tabs); saved with the recipes
  saveRecipe(d: Omit<Recipe, 'id'> & { id?: string }): string | null; // create (no id) or update; an error text, or null when saved
  addRecipeDraft(draft: RecipeDraftEvent, price: Price | undefined, usual?: number | null): string | null; // the assistant's recipe draft (brief recipe-draft, ADR 205): one custom recipe through saveRecipe, with its numbers only when the card was priced; an error text, or null when saved
  copyCatalogRecipe(item: CatalogItem, servings?: number): string | null; // a Library recipe joins Mine as a copy of its own (at `servings`, amounts scaled, when set)
  renameTag(from: string, to: string): { error: string | null; name: string }; // rename a tag on every recipe that has it (a name in use merges); an error text, or null, and the name it ends up with
  removeTag(tag: string): number; // take a tag off every recipe (the recipes stay); how many recipes had it
  restoreTag(before: readonly Recipe[], tag: string): { restored: number; skipped: number }; // Undo of removeTag: `before` is the recipes list just ahead of it; how many recipes got the tag back, and how many could not (edited since, already at the most tags)
  setRecipeChips(chips: RecipeChips | undefined): void; // hide and reorder the built-in category chips (saved in the settings)
  fillRecipeNumbers(id: string, fields: FillFields): string | { undo: () => boolean }; // write a Fill's numbers, servings and estimate mark in one save (brief recipe-auto-nutrition); no edited mark; `undo` puts the old fields back, false when the recipe changed since; an error text when the recipe is gone or can't hold them
  setFoodTypes(choices: Record<string, FoodType>, uses?: Record<string, RecipeUse[]>): { changed: number; undo: () => boolean }; // give ready-made foods a Type in one save (the review screen's Looks right); `undo` puts back the untyped state for the whole batch, false when something changed since
  pairRecipes(aId: string, bId: string): string | null; // two recipes go with each other (both sides saved); an error text, or null
  unpairRecipes(aId: string, bId: string): void; // takes the pair off both
  makeMealFromPair(aId: string, bId: string): { id: string } | { error: string }; // a new meal linked to both, numbers rolled up
  undoCatalogCopy(id: string): boolean; // takes back a Library copy made a moment ago, silently (no removed-note); false when it is gone or not a Library copy
  removeRecipe(id: string): void; // Undo is offered (noteRemoved 'recipes')
  foodForNewItem(item: GroceryItem): void; // brief groceries-make-foods: a new grocery item makes its Food, or pins the Food it matches; nothing for a one-time item, a full Foods list or recipes not loaded yet
  foodOfRemovedItem(item: GroceryItem, undoAdd: boolean): string[]; // the item is leaving: Undo of an add takes back a Food it made when untouched; otherwise the Food stays and loses its pin (the ids unpinned are returned, for the item's own Undo)
  renameMadeFood(foodId: string, from: string, to: string): boolean; // brief receipt-tidy-names: a Food made for an item takes the item's new name while it is untouched (flagged, still named `from`) and no other Food has `to`; false when left alone
  repinFoods(ids: string[], itemId: string): void; // Undo of an item's delete: the Foods unpinned a moment ago are pinned to it again (only those with no pin now)
  setGroceryFoodType(id: string, type: FoodType): void; // a type chip on a waiting Food: type changes, its labels follow, the Food stays flagged
  confirmGroceryFoods(ids?: string[]): number; // Looks right: the flag goes off these Foods (every waiting one when ids is left out); how many
  notAFood(foodId: string): NotAFoodDone | null; // Not a food on a waiting row: the item behind the Food is flagged, the Food goes when it is still as it was made (else it stays, confirmed); null when the row has no item
  undoNotAFood(done: NotAFoodDone): void; // the flag comes off the item; a Food that went comes back (room and a free id permitting) and a kept one waits again
  makeFoodsFromItems(only?: string[], notFood?: string[]): { made: number; waiting: number }; // the opt-in sweep: a flagged Food for each list item that matches none (only the ids given, when given), up to the cap; `waiting` items had no room. `notFood`: the items unticked in the preview, which are flagged Not a food first (brief grocery-not-food) so the sweep never offers them again
  linkIngredient(id: string, index: number, home: string | null): void; // pin one ingredient to an At home item (null unpins)
  acceptSuggestions(id: string, month: string): number; // pin every "Maybe" suggestion of one recipe at once; how many were pinned
  addMissingToGrocery(id: string, month: string): { added: number; already: number; refused: string | null }; // new names go on the list; the rest are on To get already; `refused`: why an add was refused (a full list), else null
}

/** The grocery list (ADR 039): the catalogue and every saved month, saved like every other document (synced when syncing is on). */
/** One estimated price for a bought, unpriced line of a month: whole cents for one (ADR 216). */
export interface GroceryEstimate { month: string; id: string; cents: number }

export interface GrocerySlice {
  grocery: Grocery;
  groceryMonths: Record<string, GroceryMonth>; // "YYYY-MM" -> that month; a month with no entry is the fresh list
  loadGrocery(): void; // syncing off: read the list from this browser's storage
  setGrocery(data: GroceryData, deferRemoves?: boolean): string[]; // an import replaces everything; with deferRemoves the old months' paths are returned, not removed
  addGrocery(data: GroceryData): void; // an import, or this device's old list reaching the account, adds what is missing
  addGroceryItem(d: GroceryForm): string | null;
  markGroceryFromReceipt(month: string, id: string): void;
  updateGroceryItem(id: string, patch: Partial<{ n: string; store: string; qty: number; cents: number | null; every: boolean; note: string; unit: GroceryUnit | ''; aliases: string[]; oneTime: boolean; nonFood: boolean; tidy: boolean }>): string | null;
  flagNotFood(ids: string[]): void; // flags every listed item Not a food in one catalogue update (the sweep's unticked items)
  removeGroceryItem(id: string, opts?: { quiet?: boolean }): void;
  forgetGroceryAlias(id: string, text: string): void;
  confirmGroceryTidy(ids: string[]): void; // Looks fine: the marker comes off every listed item that still has it (an item changed elsewhere is read as it is now)
  tidyGroceryNames(renames: { id: string; n: string }[]): { done: string[]; refused: { id: string; reason: string }[]; foods: number }; // brief receipt-tidy-names: renames the items and each one's untouched made Food together; one Undo (noteRemoved 'grocerytidy'); a refused row stops only itself
  addGroceryStore(name: string): string | null;
  removeGroceryStore(name: string, opts?: { quiet?: boolean }): string | null;
  setGroceryOut(id: string, out: boolean): void; // the At home list: unchecking "Have" puts a When-out item on this month's list
  setGroceryBudget(cents: number | null): boolean; // the monthly budget in cents (null clears it); false when it was refused or data is still loading
  setGroceryGot(month: string, id: string, on: boolean, at?: string): boolean; // bought this month: it counts as had, and leaves that month's list; false when nothing changed
  addGroceryPurchase(month: string, id: string, at?: string): boolean; // the open purchase is closed and a new one ticked (a later receipt); false when nothing changed
  restoreGroceryLine(month: string, id: string, line: GroceryLine | null): void; // one month line back exactly as it was, for Undo after a receipt is applied
  setGroceryHave(month: string, id: string, on: boolean): boolean; // the At home tick: had this month, so off that month's list (ADR 054); unticking a bought item closes its purchase (ran out), false when it already holds the most closed ones
  ranOutGroceryItem(month: string, id: string): boolean; // "Still have these?" (brief grocery-still-have): unticks a Have tick, with Undo; false when nothing changed
  keepGroceryItem(month: string, id: string): boolean; // "Still have it": stamps the item's `keptAt` with today, with Undo; false when nothing changed
  setGroceryQty(month: string, id: string, qty: number): void;
  setGroceryCents(month: string, id: string, cents: number | null): void;
  saveGroceryEstimates(estimates: readonly GroceryEstimate[]): { saved: GroceryEstimate[]; skipped: GroceryEstimate[] }; // estimated prices for bought, unpriced month lines only; one Undo (noteRemoved 'groceryest')
  setGroceryPrices(month: string, id: string, prices: number[] | null): void;
  setGroceryLineStore(month: string, id: string, store: string | null): string | null; // where it was bought that month ('' is Anywhere; its usual store or null clears the choice)
  makeGroceryStoreUsual(month: string, id: string): string | null; // Move to made permanent: the item's own store becomes the one it is in that month
  carryGroceryTicks(month: string): void; // the first time the current month (the key the screen shows as this month) opens: its At home ticks start as the latest earlier month's (ADR 079); once per month
  takeGroceryAllOff(month: string): number; // Skip all: every unticked item still to get that month is marked as had; returns how many (Undo is offered)
  takeGroceryOff(month: string, id: string): void; // not needed this month: marked as had, so off that month's list
  // Sharing what you buy with other people (groups, shares, who paid). Nothing here changes a price or a total: it only says who shares it.
  addGroceryGroup(name: string, people: string[]): string | null;
  renameGroceryGroup(id: string, name: string): string | null;
  removeGroceryGroup(id: string): void;
  addGroceryPerson(groupId: string, name: string): string | null;
  updateGroceryPerson(groupId: string, personId: string, patch: Partial<{ n: string; covered: boolean }>): string | null;
  removeGroceryPerson(groupId: string, personId: string): void;
  setGroceryStoreGroup(store: string, groupId: string | null): void; // a store defaults to one group at most
  setGroceryAllStores(groupId: string, on: boolean): void; // the group is the default for every store with no group of its own; at most one group has it
  setGroceryItemShare(id: string, share: GroceryShare | null): void; // the item's usual share; null goes back to the store's group
  setGroceryLineShare(month: string, id: string, share: GroceryShare | null): void; // this month's share for the item; null goes back to the item's
  setGroceryReceiptShare(month: string, id: string, share: GroceryShare | null): void; // a receipt's split for one line, this month's line only (the item's usual split is not touched)
  setGroceryPackShare(month: string, id: string, index: number, share: GroceryShare | null): void; // one pack of an item priced pack by pack
  setGroceryCredit(month: string, store: string, cents: number | null): void; // the receipt's rewards credit for that store this month, in cents, taken off what was spent there; null clears it
  applyGroceryReceiptMoney(month: string, key: string, store: string, tax: number, credit: number): boolean; // adds a receipt's tax and rewards to the store's totals and records it in the month's ledger (brief receipt-tax-adds-up); false when the key is already there, or sync is loading
  undoGroceryReceiptMoney(month: string, key: string): void; // takes that receipt's recorded part back out of the totals and drops its entry; nothing when the entry is gone
  setGroceryTax(month: string, store: string, cents: number | null): void; // the receipt's sales tax for that store this month, in cents; null clears it
  setGroceryPayer(month: string, store: string, personId: string | null): void; // who paid for that store this month; null is you
  setGroceryPaid(month: string, store: string, person: string, paid: boolean): void; // an owed amount of that store this month has (or has not) been settled outside the app; amounts never change
}

export interface WellnessSlice {
  stretches: Stretch[];
  stretchExps: StretchExperiment[];
  strWeek: StretchWeek;
  supp: Supplements;
  dailyView: string;
  setDailyView(v: string): void;
  saveStretches(): void;
  saveStrWeek(): void;
  saveSupp(): void;
  mutateStretches(fn: (d: { items: Stretch[]; experiments: StretchExperiment[] }) => void): boolean;
  mutateStrWeek(fn: (w: StretchWeek) => void): boolean;
  mutateSupp(fn: (s: Supplements) => void): boolean;
  setStretchDoc(doc: unknown): void;
  setStretchDone(day: number, id: string, on: boolean): void;
  /** Moves the old warm-up list (cfg.warmup) into the stretch list as the Warm-up group (ADR 165). False when there was nothing to move or a write was refused. */
  drainWarmup(): boolean;
  /** Moves a progression stretch's current step one back (-1) or forward (1); stops at the first and last. Nothing for a stretch without steps. */
  moveStretchStep(id: string, dir: number): void;
  setStretchesDone(day: number, ids: string[], on: boolean): void;
  skipStretchDay(day: number, on: boolean): void;
  saveStretch(d: StretchForm): string | null;
  deleteStretch(id: string): void;
  moveStretch(id: string, dir: number): void;
  /** Sends a stretch to the other phase: writes `phase` explicitly (Pre-workout is 'dynamic', Post-workout 'static'). */
  setStretchPhase(id: string, phase: StretchPhase): void;
  saveStretchExp(d: StretchExpForm): string | null;
  deleteStretchExp(id: string): void;
  addStretchToDay(expId: string, day: number): boolean;
  removeStretchExtra(id: string): void;
  /** `nutrients`, `serving` and `brand` are read from a bottle's label (brief supplement-label-scan); left out, it is added with none. */
  addSupplement(slot: SupplementSlot, name: string, dose?: string, opts?: { nutrients?: SupplementNutrient[]; ingredients?: SupplementIngredient[]; serving?: SupplementServing; brand?: string }): boolean;
  setSupplementSlot(id: string, slot: SupplementSlot, dose?: string): boolean;
  /** Adds another instance of one of yours (same name, brand and catalog id; its own id, section and ticks) to a section, e.g. a second dose later in the day. `dose` replaces the copied one when typed. */
  addSupplementInstance(id: string, slot: SupplementSlot, dose?: string): boolean;
  /** Sets the times of day (and the amount at each) of one supplement from the sheet's chips; every time gets `dose`. Times turned off are removed with Undo. */
  saveSupplementTimes(id: string, times: TimeChoice[], dose?: string): boolean;
  removeSupplement(id: string): boolean;
  /** Sets your own daily target or cap for one active ingredient, or clears it with `null` (brief supplement-active-ingredients). Returns the words that say why it was refused, or null when saved. */
  setIngredientLimit(name: string, limit: { kind: string; amount: string | number; unit: string } | null): string | null;
  /** Adds a catalog supplement as Library only with its brand and catalog id (ADR 029). Returns an error message, or null. */
  /** `nutrients` and `serving` are one serving's amounts read from its label (brief supplement-label-amounts); left out, it is added with none. */
  addCatalogSupplement(item: CatalogItem, opts?: { slot?: SupplementSlot; dose?: string; nutrients?: SupplementNutrient[]; ingredients?: SupplementIngredient[]; serving?: SupplementServing }): string | null;
  saveSupplement(d: SupplementForm): string | null;
  deleteSupplement(id: string): void;
  moveSupplement(id: string, dir: number): void;
  setSupplementTaken(date: string, id: string, on: boolean): boolean;
  addWater(date: string, oz: string | number): boolean;
  removeWater(date: string, i: number): boolean;
  setWaterGoal(raw: string | number): boolean;
  setWaterBoost(date: string, patch: { hot?: boolean; mins?: string | number }): boolean;
  setWaterByWeight(): boolean;
}

/* ---------- The core store ---------- */
export interface CoreSlice {
  cfg: Cfg;
  weekStart: Date;
  week: Week;
  logs: Logs;
  unsaved: string[]; // doc paths whose last write was refused (storage full, permission): kept until a write succeeds
  refusals: number; // writes refused so far this session
  sync: SyncStatus | null; // how syncing through the API is going; null when it is off (see src/sync)
  tab: string;
  mDay: number | null; // day shown on phones; null = pick the first day with open work
  library: LibraryItem[];
  experiments: Experiment[];
  body: BodyEntry[];
  programs: Record<string, Program>;
  storeMode: 'loading' | 'local' | 'db';
  saveFlag: string;
  ready: Ready;
  uncheckNote: UncheckNote | null;
  skipNote: SkipNote | null;
  moveNote: MoveNote | null;
  /** The two days a swap just changed, for about a second and a half: the Board outlines them so the change is easy to see. Never saved. */
  swapFlash: number[] | null;
  modal: Modal | null;
  weekHist: Record<string, Week> | null; // every saved week, loaded on demand for Progress and exports
  historyLoading: boolean;
  historyFailed: boolean; // the last history load hit an error, so weekHist may be missing weeks
  dl: Downloads | null | undefined; // undefined = not checked yet, null = unavailable
  bodySel: MuscleKey | null;
  bodySec: boolean;

  selectMuscle(m: MuscleKey | null): void;
  setBodySec(v: boolean): void;
  saveTags(exId: string, tags: MuscleTags): void;
  resetTags(exId: string): void;

  snapshot(): Snapshot;
  stretchWeeksAll(): Promise<Record<string, StretchWeek>>;
  stretchWeekKeys(): Promise<string[]>;
  fullSnapshot(): Promise<Snapshot>;
  loadHistory(): Promise<void>;
  /** Gives each past week saved before ADR 022 its record of what it ran, from what it shows now (once). */
  recordPastWeeks(): void;
  allWeeks(): Promise<Record<string, Week>>;
  isReady(): boolean;
  weekKey(): string;
  activeProgKey(): ProgKey;
  activeProgram(): Program;
  /** Whether the board shows a finished week from its record of what it ran (ADR 022), not from today's program. */
  shownFromRecord(): boolean;
  activeSlots(): FlatSlot[];
  /** The cards the Board counts and finishes a day by: `activeSlots` without the cardio cards, which are rows, not workout cards (brief cardio-logging). */
  boardSlots(): FlatSlot[];
  slotById(id: string): FlatSlot | undefined;
  logTargetExists(slotId: string, idx: number): boolean;
  blocked(): boolean;
  /** What "Original" means for A or B: the blank program when syncing (ADR 016 step 2, so the owner's plan is not offered to other accounts), the built-in plan otherwise. */
  originalProgram(k: ProgKey): Program;
  /** True when A or B is still the original, i.e. nothing of the person's own would be lost by replacing it. */
  isOriginal(p: Program, k: ProgKey): boolean;

  setTab(tab: string): void;
  setMDay(d: number | null): void;
  openModal(modal: Modal | null): void;
  closeModal(): void;

  saveCfg(): void;
  saveWeek(): void;
  saveBody(): void;
  saveLibrary(): void;
  saveExperiments(): void;
  saveLog(exId: string): void;
  saveProgram(k: string, prog: Program): void;
  /** The synced assistant conversations as the sync holds them (`chats/<id>`, ADR 210), not yet cleaned; store/chatHistory.ts reads them. */
  chats: { id: string; data: unknown }[];
  saveDoc(path: string, data: unknown): void;
  removeDoc(path: string): void;
  mutateCfg(fn: (c: Cfg) => void): boolean;
  mutateWeek(fn: (w: Week) => void): boolean;
  transact<T>(fn: () => T, fallback: T): T;
  /** Rewrites this week's record of what it runs (ADR 022) from today's program, when the board shows this week and it has one. */
  refreshRan(): void;



  gotoWeek(which: 'today' | 'prev' | 'next'): void;


  retryUnsaved(): void;
  eraseData(parts: { logs?: boolean; weeks?: boolean; body?: boolean; programs?: boolean; settings?: boolean }): Promise<boolean>;

  init(): Promise<void>;
}

/** The automatic backup: one copy a day for the last 7 days, in this browser (lib/autoBackup.ts). */
export interface BackupSlice {
  backups: BackupInfo[] | null;
  refreshBackups(): Promise<void>;
  backupNow(): Promise<void>;
  /** Opens a copy in the import review. */
  restoreBackup(date: string): Promise<void>;
  downloadBackup(date: string): Promise<void>;
  /** Deletes every copy (Erase everything, Delete my account). */
  forgetBackups(): Promise<void>;
  /** The days kept on the account (ADR 066); null until asked, and unused when syncing is off. */
  serverBackups: ServerBackupList | null;
  refreshServerBackups(): Promise<void>;
  /** Opens a day kept on the account in the import review. */
  restoreServerBackup(date: string): Promise<void>;
}

export type AppState = BackupSlice & BodySlice & CoreSlice & EditorSlice & ExportSlice & SettingsSlice & WellnessSlice & GrocerySlice & LibrarySlice & GoalListSlice & TipListSlice & ProgramSlice & BoardSlice & LogSlice & RemovedSlice & RecipesSlice & DietSlice;
export type StoreSet = StoreApi<AppState>['setState'];
export type StoreGet = StoreApi<AppState>['getState'];
