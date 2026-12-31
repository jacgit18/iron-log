import { DEFAULT_CFG } from '../lib/logic.js';
import type { Cfg, WarmupItem } from '../types.ts';
import { normDietCfg } from './diet.js';
import { cleanGoalList } from './goalList.js';
import { cleanHrZones } from './hrZones.js';
import { cleanProfile } from './profile.js';
import { cleanTipList } from './tipList.js';
import { normRecipeChips } from './recipes.js';
import { UNSAFE } from './unknownKeys.js';
import { progFields } from './stretchSteps.js';
import { ingredientLimitsOf } from './supplementIngredients.js';
import { LIMITS, validBodyLb, validDate, validGroceryBudget, validFreq, validGoal, validLiftGoalLb, validMax, validMode, validPct, validRest, validRm, validStep } from './validate.js';

/* ---------- Config shape ----------
   normConfig takes anything (a stored doc, a file, a database snapshot) and returns the keys that can be used.
   Framework-free, so the client and the API share it (ADR 015). */

// The config from a file: the keys the app reads as plain objects must be plain objects, or it would throw on every load.
const EX_NOTE_MAX = 200; // the longest note an exercise keeps (src/lib/exerciseNote.ts has the same cap)
const CFG_OBJECTS = ['muscleMap', 'ex', 'pct', 'rxOverride', 'rm', 'phDef', 'exPh', 'progNames', 'liftGoals', 'equipment', 'freqGoals'];
// A goal that scales with body weight keeps `bw` and `bwd` only as a valid pair; either one bad drops both and it becomes a plain goal.
const cleanGoal = (g: any) => {
  if (g.bw === undefined && g.bwd === undefined) return g;
  const { bw, bwd, ...rest } = g;
  return validBodyLb(bw) && validDate(bwd) ? g : rest;
};
export function normConfig(c: any): Partial<Cfg> {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return {};
  const out: any = { ...c };
  CFG_OBJECTS.forEach(k => { if (k in out && (!out[k] || typeof out[k] !== 'object' || Array.isArray(out[k]))) delete out[k]; });
  if ('mode' in out && !validMode(out.mode)) delete out.mode;
  if ('rest' in out && !validRest(out.rest)) delete out.rest;
  const own = (o: any, f: (k: string, v: any) => unknown) => { const r: Record<string, unknown> = {}; Object.entries(o).forEach(([k, v]) => { if (!UNSAFE.has(k)) { const x = f(k, v); if (x !== undefined) r[k] = x; } }); return r; };
  if (out.pct) out.pct = { ...DEFAULT_CFG.pct, ...own(out.pct, (k, v) => (typeof v === 'number' && validPct(v) ? v : undefined)) };
  // A bad step or note is dropped on its own; the rest of the exercise's entry stays.
  if (out.ex) out.ex = own(out.ex, (_k, v) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
    let r = v;
    if ('step' in r && !validStep(r.step)) { const { step: _step, ...rest } = r; r = rest; }
    if ('max' in r && !validMax(r.max)) { const { max: _max, ...rest } = r; r = rest; }
    if ('note' in r && !(typeof r.note === 'string' && r.note.length <= EX_NOTE_MAX)) { const { note: _note, ...rest } = r; r = rest; }
    if ('cardioAt' in r && r.cardioAt !== 'pre' && r.cardioAt !== 'post') { const { cardioAt: _c, ...rest } = r; r = rest; }
    if ('prog' in r || 'progAt' in r) { // steps are cleaned like a stretch's; a bad list drops with its place, a bad place drops alone
      const { prog: _p, progAt: _a, ...rest } = r; r = { ...rest, ...progFields(r.prog, r.progAt) };
    }
    return r;
  });
  if (out.rm) out.rm = own(out.rm, (k, v) => (typeof v === 'number' && validRm(v) ? v : undefined));
  if (out.liftGoals) out.liftGoals = own(out.liftGoals, (k, byKey) => (byKey && typeof byKey === 'object' && !Array.isArray(byKey) ? own(byKey, (_k, g) => (g && typeof g === 'object' && typeof g.w === 'number' && validLiftGoalLb(g.w) ? cleanGoal(g) : undefined)) : undefined));
  if (out.equipment) out.equipment = own(out.equipment, (k, v) => (/^x:[a-z0-9-]{1,40}$/.test(k) && typeof v === 'string' && v.trim() && v.length <= 30 ? v.trim() : undefined));
  if (out.freqGoals) out.freqGoals = own(out.freqGoals, (_k, n) => (validFreq(n) ? n : undefined));
  if ('goalList' in out) { const gl = cleanGoalList(out.goalList); if (gl.length) out.goalList = gl; else delete out.goalList; }
  if ('tipList' in out) { const tl = cleanTipList(out.tipList); if (tl.length) out.tipList = tl; else delete out.tipList; }
  if ('injuryPrevention' in out && typeof out.injuryPrevention !== 'boolean') delete out.injuryPrevention;
  // hideKg is only ever true: absent means the kg figures are shown, so a false (or anything else) is dropped.
  if ('hideKg' in out && out.hideKg !== true) delete out.hideKg;
  if ('bwGoal' in out && !(out.bwGoal && typeof out.bwGoal === 'object' && typeof out.bwGoal.w === 'number' && validBodyLb(out.bwGoal.w))) delete out.bwGoal;
  if ('groceryBudget' in out && !validGroceryBudget(out.groceryBudget)) delete out.groceryBudget;
  if ('diet' in out) { const d = normDietCfg(out.diet); if (d) out.diet = d; else delete out.diet; }
  if ('profile' in out) { const pr = cleanProfile(out.profile); if (pr) out.profile = pr; else delete out.profile; }
  if ('hrZones' in out) { const hz = cleanHrZones(out.hrZones); if (hz) out.hrZones = hz; else delete out.hrZones; }
  if ('recipeChips' in out) { const rc = normRecipeChips(out.recipeChips); if (rc) out.recipeChips = rc; else delete out.recipeChips; }
  if ('ingredientLimits' in out) { const il = ingredientLimitsOf(out.ingredientLimits); if (Object.keys(il).length) out.ingredientLimits = il; else delete out.ingredientLimits; }
  // The GitHub backup feature is gone: never keep its settings or a token, wherever the config came from.
  ['backup', 'ghBackup', 'token', 'ghToken'].forEach(k => { delete out[k]; });
  return out;
}

/* ---------- The config document the API stores ----------
   normConfigDoc keeps only the settings that belong on the server and cleans them with normConfig's rules plus a few
   more. Unknown keys are dropped, which also strips the retired GitHub backup keys (`backup`, `ghBackup`, `token`). */

export interface ConfigDoc extends Partial<Cfg> {
  waterGoal?: number;
  waterMode?: 'weight' | 'fixed';
}

const DOC_KEYS = ['ex', 'muscleMap', 'mode', 'm3Start', 'm3First', 'm2Even', 'pct', 'rxOverride', 'rm', 'phDef', 'exPh', 'progNames', 'bwGoal', 'groceryBudget', 'diet', 'liftGoals', 'equipment', 'freqGoals', 'goalList', 'tipList', 'rest', 'warmup', 'warmupMoved', 'injuryPrevention', 'hideKg', 'recipeChips', 'profile', 'hrZones', 'ingredientLimits'] as const;
const progKey = (v: unknown) => v === 'A' || v === 'B';
const MAX_WARMUP = 50;
/** Old warm-up ids already moved into the stretch list (ADR 165): a stale resend of the old list never re-adds one the user deleted.
 *  The config is last writer wins, so two updated devices that move different items before syncing can overwrite each other's ids (accepted: it needs a delete plus an older build's resend on top). */
export const MAX_WARMUP_MOVED = 200;
/** The moved-ids list after adding `ids`: no repeats, only ids the config cleaner keeps (1 to `LIMITS.text.id` characters), the newest `MAX_WARMUP_MOVED`. The cleaner and the drain share it. */
export const mergeWarmupMoved = (prev: readonly string[], ids: readonly string[]): string[] =>
  [...new Set([...prev, ...ids].filter(x => typeof x === 'string' && x.length > 0 && x.length <= LIMITS.text.id))].slice(-MAX_WARMUP_MOVED);
/** The days a warm-up item shows on, cleaned: whole numbers 0 to 6, sorted, no repeats. Nothing usable, or all seven days, means "every day" and the field is left out. */
export function normWarmDays(v: unknown): number[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const days = [...new Set(v.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
  return days.length && days.length < 7 ? days : undefined;
}

export function normConfigDoc(c: unknown): ConfigDoc | null {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
  const clean = normConfig(c) as Record<string, unknown>;
  const raw = c as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  DOC_KEYS.forEach(k => { if (k in clean) out[k] = clean[k]; });
  if ('m3Start' in out && !(Number.isInteger(out.m3Start) && (out.m3Start as number) >= 1 && (out.m3Start as number) <= 12)) delete out.m3Start;
  if ('m3First' in out && !progKey(out.m3First)) delete out.m3First;
  if ('m2Even' in out && !progKey(out.m2Even)) delete out.m2Even;
  if ('warmup' in out) {
    const list = Array.isArray(out.warmup) ? (out.warmup as unknown[]) : [];
    const seen = new Set<string>();
    const items: WarmupItem[] = [];
    list.slice(0, MAX_WARMUP).forEach(w => {
      const x = w as Record<string, unknown> | null;
      if (!x || typeof x !== 'object' || typeof x.id !== 'string' || !x.id || x.id.length > LIMITS.text.id || seen.has(x.id)) return;
      if (typeof x.n !== 'string' || !x.n.trim() || typeof x.rx !== 'string') return;
      seen.add(x.id);
      const item: WarmupItem = { id: x.id, n: x.n.trim().slice(0, LIMITS.program.name), rx: x.rx.slice(0, LIMITS.program.rx) };
      const days = normWarmDays(x.days);
      if (days) item.days = days;
      items.push(item);
    });
    if (Array.isArray(out.warmup)) out.warmup = items;
    else delete out.warmup;
  }
  if ('warmupMoved' in out) {
    if (Array.isArray(out.warmupMoved)) out.warmupMoved = mergeWarmupMoved([], out.warmupMoved as string[]);
    else delete out.warmupMoved;
  }
  const goal = Number(raw.waterGoal);
  if (validGoal(goal)) out.waterGoal = Math.round(goal * 10) / 10;
  if (raw.waterMode === 'weight' || raw.waterMode === 'fixed') out.waterMode = raw.waterMode;
  return out as ConfigDoc;
}
