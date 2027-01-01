// A program the assistant drafted (brief ai-assistant-phase-2, ADR 163). One place for the draft's shape, its schema, the checks and the words, so the server
// (which makes and checks a draft) and the browser (which checks it again before Save) cannot disagree. Pure; lives in src/shared because server/ may
// import only from there (ADR 015). A draft is data from a model: nothing here trusts it, every id is checked against the person's own library (ADR 133).
import { EQUIPMENT, exInfo } from '../lib/data.js';
import { rxOf } from '../lib/logic.js';
import { MUSCLES, tagsOf } from '../lib/muscles.js';
import type { CatalogData, Cfg, MuscleTags, PhaseKey, Program } from '../types.ts';

export const DRAFT_PHASES: readonly PhaseKey[] = ['strength', 'iso', 'hyp', 'exp', 'mob'];
export const DRAFT_LIMITS = {
  title: 60, minDays: 2, maxDays: 6, maxItems: 10, sets: [1, 8], reps: [1, 30], seconds: [5, 300], suggestedLb: [1, 1000],
  minutes: [20, 120], avoid: 200, goal: 300, changes: 300, equipment: 20,
  /** The prompt lists at most this many library exercises (about 10,000 tokens). */
  allowed: 400,
  /** New exercises one draft may propose (brief ai-assistant-any-exercise): the rest are dropped and the card says so. */
  maxNew: 6,
  /** Catalog ids the browser may send back (found by the search tool earlier in the conversation); the server re-reads each from the catalog. */
  catalogIds: 60,
  /** Results of one catalog search. */
  searchResults: 20,
  /** A new exercise's name, in characters. */
  newName: [2, 60],
  /** Muscles a new exercise may name, each of primary and secondary. */
  newMuscles: 3,
  /** Drafts in one conversation (counted by the browser, clamped by the server). */
  perConversation: 3,
  perQuestion: 1,
} as const;

export interface DraftItem {
  ex: string;
  sets: number;
  /** Reps or hold seconds: exactly one is set. */
  reps?: number;
  seconds?: number;
  phase: PhaseKey;
  /** The model's own weight guess: shown on the card as "suggested, not saved", never read by the program builder. */
  suggestedLb?: number;
}
export interface DraftDay { title: string; items: DraftItem[] }
/** An exercise a draft uses that is not in the person's library yet (brief ai-assistant-any-exercise, ADR 176): from the catalog (its row, read by the server) or a new one the model proposed. Muscles are `MUSCLES` keys, equipment an `EQUIPMENT` key. */
export interface AddedExercise { source: 'catalog' | 'new'; name: string; equipment: string; primary: string[]; secondary: string[] }
/** `added` has an entry for each catalog or new exercise a day uses, by the id the item carries (a catalog id, or `new:` plus the folded name); a library exercise has none. */
export interface ProgramDraft { title: string; days: DraftDay[]; added?: Record<string, AddedExercise> }
/** The id of a new exercise a draft proposes: `new:` plus its folded name. Never a library or catalog id. */
export const NEW_PREFIX = 'new:';
/** The fixed lists a new exercise's equipment and muscles come from (the app's own keys). */
export const EQUIPMENT_KEYS: readonly string[] = Object.keys(EQUIPMENT);
export const MUSCLE_KEYS: readonly string[] = Object.keys(MUSCLES);

/** A name folded for matching: lower case, letters and digits only, one trailing s dropped, so Pull-ups, pull up and pullups are one exercise. */
export function exerciseKey(name: string): string {
  const k = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  return k.length > 3 && k.endsWith('s') ? k.slice(0, -1) : k;
}

/** What a person asks for (the inputs of the `draft_program` tool, after `cleanRequest`). */
export interface DraftRequest {
  goal: string;
  daysPerWeek: number;
  minutes: number;
  equipment: string[];
  avoid: string;
  /** Only for a revision of the draft already shown. */
  changes?: string;
  /** Start from the person's own Program A or B (brief ai-assistant-change-program, ADR 178). Only the key: the server reads the program itself, the browser never sends program content. */
  base?: 'A' | 'B';
}

/** What was left out of a draft, and why, as counts. */
export interface DraftLeft { unknown: number; repeats: number; invalid: number; /** New exercises past the limit of DRAFT_LIMITS.maxNew. */ extraNew: number; emptyDays: number; extraDays: number; /** Days asked for that the draft does not have (after the drops above). */ missingDays: number }
export const noneLeft = (): DraftLeft => ({ unknown: 0, repeats: 0, invalid: 0, extraNew: 0, emptyDays: 0, extraDays: 0, missingDays: 0 });
export const totalLeft = (l: DraftLeft): number => l.unknown + l.repeats + l.invalid + l.extraNew + l.emptyDays + l.extraDays + l.missingDays;

/** JSON schema for the draft call's structured output. The numeric ranges are not in the schema (the API does not enforce them): `validateDraft` checks them. */
export const DRAFT_SCHEMA: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'days'],
  properties: {
    title: { type: 'string', description: 'A short name for the program.' },
    days: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'items'],
        properties: {
          title: { type: 'string', description: 'The day\'s focus, for example Upper body.' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['sets', 'reps', 'seconds', 'suggestedLb', 'phase'],
              properties: {
                ex: { type: 'string', description: 'An exercise id from the allowed list, exactly as written. Give this or new, never both.' },
                new: {
                  type: 'object',
                  additionalProperties: false,
                  required: ['name', 'equipment', 'primary'],
                  description: 'Only for an exercise the allowed list does not have: a new exercise to add to the person\'s library. At most 6 in the whole program.',
                  properties: {
                    name: { type: 'string', description: 'The exercise\'s usual name, for example Farmer\'s walk.' },
                    equipment: { type: 'string', enum: [...EQUIPMENT_KEYS] },
                    primary: { type: 'array', items: { type: 'string', enum: [...MUSCLE_KEYS] }, description: '1 to 3 main muscles.' },
                    secondary: { type: 'array', items: { type: 'string', enum: [...MUSCLE_KEYS] }, description: '0 to 3 helping muscles.' },
                  },
                },
                // Every property that matters is required, and the last one is a short required one: on Claude 5.5 and earlier a model can skip an optional property listed before a required one,
                // and an array can stop after its first item when an item ends in an optional property (the owner's eval 2026-12-27: revisions came back as one item, no reps or seconds, suggestedLb 0).
                // `anyOf` cannot sit beside `properties` in this API, so null stands for "not this kind" and "no suggestion".
                sets: { type: 'integer', description: '1 to 8.' },
                reps: { type: ['integer', 'null'], description: 'Reps per set, 1 to 30. Null for a hold.' },
                seconds: { type: ['integer', 'null'], description: 'Hold seconds per set, 5 to 300. Null when reps are given.' },
                suggestedLb: { type: ['integer', 'null'], description: 'Starting weight in lb, 1 to 1000. Null when unsure; never 0.' },
                phase: { type: 'string', enum: [...DRAFT_PHASES] },
              },
            },
          },
        },
      },
    },
  },
};

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const inRange = (v: unknown, [lo, hi]: readonly [number, number] | readonly number[]): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo! && v <= hi!;
const clean = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** The prescription as the starters write it: `3 × 8`, or `3 × 30 s` for a hold. */
export const rxText = (it: Pick<DraftItem, 'sets' | 'reps' | 'seconds'>): string => (it.seconds !== undefined ? `${it.sets} × ${it.seconds} s` : `${it.sets} × ${it.reps}`);

export interface AllowedExercise { id: string; name: string; equipment: string; muscles: string[] }

/** Whether an exercise's equipment passes the ticked equipment (none ticked: all; bodyweight is always allowed). The names are normalised (case, spaces, a plural such as dumbbells) so a near miss does not empty the list. */
export function equipmentFilter(equipment: readonly string[]): (eq: string) => boolean {
  const norm = (e: string) => e.trim().toLowerCase().replace(/s$/, '');
  const ticked = new Set(equipment.map(norm));
  return eq => !ticked.size || eq === 'bodyweight' || ticked.has(norm(eq));
}
const muscleLabels = (t?: MuscleTags | null): string[] => (t?.mob ? ['mobility'] : [...(t?.p ?? []), ...(t?.s ?? [])].map(m => MUSCLES[m]?.n ?? m));

/** A catalog exercise as the draft step sees it: the row the server read from `catalog_items` (never what the browser sent). */
export interface CatalogExercise { id: string; name: string; data: Pick<CatalogData, 'eq' | 'muscles'> }
export const catalogAdded = (c: CatalogExercise): AddedExercise => ({ source: 'catalog', name: c.name, equipment: c.data.eq ?? 'other', primary: [...(c.data.muscles?.p ?? [])], secondary: [...(c.data.muscles?.s ?? [])] });
/** The catalog exercises a draft may use, in the prompt's shape, after the ticked equipment. */
export function catalogAllowed(items: readonly CatalogExercise[], equipment: readonly string[]): AllowedExercise[] {
  const fits = equipmentFilter(equipment);
  return items.flatMap(c => { const eq = c.data.eq ?? 'other'; return fits(eq) ? [{ id: c.id, name: c.name, equipment: eq, muscles: muscleLabels(c.data.muscles) }] : []; });
}
/** Folded name to id for the library's exercises: a proposed new exercise with one of these names is that exercise. */
export function libraryByName(cfg: Cfg): Map<string, string> {
  const m = new Map<string, string>();
  for (const id of Object.keys(cfg.ex ?? {})) { const k = exerciseKey(exInfo(cfg, id).n); if (k && !m.has(k)) m.set(k, id); }
  return m;
}

/** What `validateDraft` may know beyond the library. */
export interface DraftContext {
  /** Catalog exercises the draft may use, by id: re-read from the catalog table by the server, never taken from the browser. Their ids must also be in `allowedIds`. */
  catalog?: ReadonlyMap<string, AddedExercise>;
  /** Folded name to the id of a library or catalog exercise: a proposed new exercise with such a name becomes that exercise instead of a duplicate. */
  byName?: ReadonlyMap<string, string>;
  /** The new exercises of the draft on screen, by their `new:` id (a revision): the model keeps one by repeating its id, since its own reply cannot carry an `added` list. */
  known?: ReadonlyMap<string, AddedExercise>;
  /** The ticked equipment of the request: a new exercise whose equipment it rules out is dropped (counted as unknown), like a library or catalog exercise. Omit to apply none (reading a draft already on screen). */
  equipment?: readonly string[];
}

interface NewProposal { name: string; key: string; equipment: string; primary: string[]; secondary: string[] }
/** A model's new exercise, cleaned: a usable name, equipment and muscles from the fixed lists. Null when it cannot be used (no name, no main muscle). */
function cleanNew(v: unknown): NewProposal | null {
  const o = isObj(v) ? v : {};
  const name = clean(o.name, DRAFT_LIMITS.newName[1]);
  const key = exerciseKey(name);
  if (name.length < DRAFT_LIMITS.newName[0] || !key || /^\d+$/.test(key)) return null;
  const muscles = (x: unknown, not: readonly string[] = []) => (Array.isArray(x) ? [...new Set(x.filter((m): m is string => typeof m === 'string' && Object.hasOwn(MUSCLES, m) && !not.includes(m)))].slice(0, DRAFT_LIMITS.newMuscles) : []);
  const primary = muscles(o.primary);
  if (!primary.length) return null;
  const equipment = typeof o.equipment === 'string' && Object.hasOwn(EQUIPMENT, o.equipment) ? o.equipment : 'other';
  return { name, key, equipment, primary, secondary: muscles(o.secondary, primary) };
}

/** The ids a draft may use: the keys of the person's own exercise library (`cfg.ex`), filtered by the equipment ticked (none ticked: all; bodyweight is always allowed; an exercise with no equipment counts as `other`).
 *  Sorted by sessions logged (when `logs` is given), then name, and cut to `cap` for the prompt. The browser passes no cap for its Save check. */
export function allowedExercises(cfg: Cfg, equipment: readonly string[], logs?: Record<string, readonly unknown[]>, cap: number = DRAFT_LIMITS.allowed): AllowedExercise[] {
  const fits = equipmentFilter(equipment);
  const rows = Object.keys(cfg.ex ?? {}).flatMap(id => {
    const info = exInfo(cfg, id);
    const eq = info.eq ?? 'other';
    if (!fits(eq)) return [];
    return [{ id, name: info.n, equipment: eq, muscles: muscleLabels(tagsOf(cfg, id)), n: logs?.[id]?.length ?? 0 }];
  });
  rows.sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)); // sort-ok: names
  return rows.slice(0, cap).map(({ n: _n, ...r }) => r);
}

/** The request as the tool received it, clamped into range. Days outside 2 to 6 are clamped (7 days asked is 6, never seven training days). */
export function cleanRequest(raw: unknown): DraftRequest {
  const a = isObj(raw) ? raw : {};
  const clamp = (v: unknown, [lo, hi]: readonly number[], fallback: number) => { const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : fallback; return Math.min(hi!, Math.max(lo!, n)); };
  const equipment = Array.isArray(a.equipment) ? [...new Set(a.equipment.filter((e): e is string => typeof e === 'string').map(e => e.trim().slice(0, 40)).filter(Boolean))].slice(0, DRAFT_LIMITS.equipment) : [];
  const changes = clean(a.changes, DRAFT_LIMITS.changes);
  const base = a.base === 'A' || a.base === 'B' ? a.base : undefined;
  return {
    goal: clean(a.goal, DRAFT_LIMITS.goal),
    daysPerWeek: clamp(a.daysPerWeek, [DRAFT_LIMITS.minDays, DRAFT_LIMITS.maxDays], 3),
    minutes: clamp(a.minutes, DRAFT_LIMITS.minutes, 60),
    equipment,
    avoid: clean(a.avoid, DRAFT_LIMITS.avoid),
    ...(changes ? { changes } : {}),
    ...(base ? { base } : {}),
  };
}

export interface DraftCheck {
  /** The valid part of the draft, or null when nothing usable is left. */
  draft: ProgramDraft | null;
  left: DraftLeft;
  /** Plain sentences for a repair call: what was wrong. */
  problems: string[];
  /** False when fewer than half of the asked days survive (or none): a plain refusal, not a draft. */
  trusted: boolean;
}

/** Checks a draft against the allowed ids: an id not in the list is dropped (ADR 133), so is a repeat within a day, a bad number or phase, an item past 10 a day and a day left empty; days past `daysAsked` are dropped.
 *  Used on a model's draft and again on a draft the browser sends back for a revision, and in the browser before Save. Never throws. */
export function validateDraft(raw: unknown, allowedIds: ReadonlySet<string>, daysAsked: number, ctx: DraftContext = {}): DraftCheck {
  const left = noneLeft();
  const problems: string[] = [];
  const src = isObj(raw) ? raw : {};
  const addedRaw = isObj(src.added) ? src.added : {};
  const news = new Map<string, AddedExercise>(); // the new exercises kept so far, by their `new:` id
  const rawDays = Array.isArray(src.days) ? src.days : [];
  const days: DraftDay[] = [];
  rawDays.forEach((d, di) => {
    const day = isObj(d) ? d : {};
    const seen = new Set<string>();
    const items: DraftItem[] = [];
    const rawItems = Array.isArray(day.items) ? day.items : [];
    for (const r of rawItems) {
      const it = isObj(r) ? r : {};
      let ex = typeof it.ex === 'string' ? it.ex : '';
      // A new exercise: the model's `new` object, or (a draft sent back for a revision) the `added` entry of a `new:` id. One whose folded name is a library or catalog exercise becomes that exercise.
      let proposal: NewProposal | null | undefined;
      if (isObj(it.new)) proposal = cleanNew(it.new);
      else if (!allowedIds.has(ex) && ex.startsWith(NEW_PREFIX)) { const a = ctx.known?.get(ex) ?? addedRaw[ex]; if (isObj(a) && a.source === 'new') proposal = cleanNew(a); }
      if (proposal === null) { left.invalid++; continue; }
      if (proposal && ctx.equipment && !equipmentFilter(ctx.equipment)(proposal.equipment)) { left.unknown++; continue; }
      if (proposal) {
        const hit = ctx.byName?.get(proposal.key);
        if (hit && !allowedIds.has(hit)) { left.unknown++; continue; } // the person's own exercise that the ticked equipment rules out: not proposed again as a new one
        ex = hit ?? NEW_PREFIX + proposal.key;
      }
      const isNew = ex.startsWith(NEW_PREFIX);
      if (!isNew && !allowedIds.has(ex)) { left.unknown++; continue; }
      // A catalog exercise with the name of one the person already has (a library exercise, never another catalog row) is that exercise, so a day never holds both and Save adds no duplicate.
      const cat = isNew ? undefined : ctx.catalog?.get(ex);
      const same = cat ? ctx.byName?.get(exerciseKey(cat.name)) : undefined;
      if (same && same !== ex && !ctx.catalog?.has(same)) { if (!allowedIds.has(same)) { left.unknown++; continue; } ex = same; }
      if (isNew && !proposal) { left.unknown++; continue; }
      if (seen.has(ex)) { left.repeats++; continue; }
      const hold = it.seconds !== undefined && it.seconds !== null;
      const numbersOk = inRange(it.sets, DRAFT_LIMITS.sets) && (hold ? inRange(it.seconds, DRAFT_LIMITS.seconds) && (it.reps === undefined || it.reps === null) : inRange(it.reps, DRAFT_LIMITS.reps));
      if (!numbersOk || !DRAFT_PHASES.includes(it.phase as PhaseKey)) { left.invalid++; continue; }
      if (items.length >= DRAFT_LIMITS.maxItems) { left.invalid++; continue; }
      if (isNew && proposal && !news.has(ex)) {
        if (news.size >= DRAFT_LIMITS.maxNew) { left.extraNew++; continue; }
        news.set(ex, { source: 'new', name: proposal.name, equipment: proposal.equipment, primary: proposal.primary, secondary: proposal.secondary });
      }
      seen.add(ex);
      items.push({
        ex, sets: it.sets as number, phase: it.phase as PhaseKey,
        ...(hold ? { seconds: it.seconds as number } : { reps: it.reps as number }),
        ...(inRange(it.suggestedLb, DRAFT_LIMITS.suggestedLb) ? { suggestedLb: it.suggestedLb } : {}),
      });
    }
    if (!items.length) { left.emptyDays++; problems.push(`Day ${di + 1} had no valid exercise.`); return; }
    days.push({ title: clean(day.title, DRAFT_LIMITS.title) || `Day ${days.length + 1}`, items });
  });
  if (left.unknown) problems.push(`${left.unknown} exercise${left.unknown === 1 ? '' : 's'} used an id that is not in the allowed list.`);
  if (left.repeats) problems.push(`${left.repeats} exercise${left.repeats === 1 ? ' was' : 's were'} repeated within one day.`);
  if (left.invalid) problems.push(`${left.invalid} exercise${left.invalid === 1 ? ' had' : 's had'} numbers, a phase or a new exercise's name or muscles that could not be used.`);
  if (left.extraNew) problems.push(`More than ${DRAFT_LIMITS.maxNew} new exercises were proposed; use ones from the allowed list instead.`);
  if (days.length > daysAsked) { left.extraDays = days.length - daysAsked; days.length = daysAsked; problems.push(`${daysAsked} training days were asked for, more were given.`); }
  else if (days.length < daysAsked) { left.missingDays = daysAsked - days.length; problems.push(`${daysAsked} training days were asked for, ${days.length} were valid.`); }
  const trusted = days.length > 0 && days.length * 2 >= daysAsked;
  const title = clean(src.title, DRAFT_LIMITS.title) || 'Drafted program';
  // `added` lists only what the kept days use: the new exercises as the model proposed them, the catalog ones as the server read them.
  const added: Record<string, AddedExercise> = {};
  for (const day of days) for (const it of day.items) { const a = news.get(it.ex) ?? ctx.catalog?.get(it.ex); if (a) added[it.ex] = a; }
  return { draft: days.length ? { title, days, ...(Object.keys(added).length ? { added } : {}) } : null, left, problems, trusted };
}

/** Whether a repair call is worth making: something was dropped or the day count is off. */
export const needsRepair = (c: DraftCheck): boolean => c.problems.length > 0;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** What the card says was left out, in plain words; empty when nothing was. */
export function leftText(l: DraftLeft, fromBase = false): string {
  const parts: string[] = [];
  if (l.unknown) parts.push(`${plural(l.unknown, 'exercise that is', 'exercises that are')} not in your library or the catalog`);
  if (l.extraNew) parts.push(`${plural(l.extraNew, 'new exercise', 'new exercises')} past the limit of ${DRAFT_LIMITS.maxNew}`);
  if (l.repeats) parts.push(`${plural(l.repeats, 'repeat', 'repeats')} within a day`);
  if (l.invalid) parts.push(`${plural(l.invalid, 'exercise', 'exercises')} with numbers I could not use`);
  if (l.emptyDays) parts.push(`${plural(l.emptyDays, 'day', 'days')} with nothing usable`);
  if (l.extraDays) parts.push(`${plural(l.extraDays, 'extra day', 'extra days')}`);
  if (l.missingDays && !l.emptyDays) parts.push(fromBase ? `${plural(l.missingDays, 'day', 'days')} of your program that I could not keep` : `${plural(l.missingDays, 'day', 'days')} you asked for that I could not make`);
  return parts.length ? `I left out ${parts.join(', ')}.` : '';
}

/** Exercises in a draft, all days together. */
export const countExercises = (d: ProgramDraft): number => d.days.reduce((n, day) => n + day.items.length, 0);
const LESS = '(?:shorter|shorten|fewer|trim|simpl(?:er|ify)|quicker)';
const NEGATION = /\b(?:don'?t|do not|doesn'?t|does not|not|never|no)\b/i;
const CLAUSE_BREAK = /[,;.!?\n]|\b(?:and|but|then|also|so|because|since|though|although)\b/i;
/** Whether a change asks for fewer exercises (shorter, fewer, trim); a bare "short" or "take it out" also fits a swap, so they are left out: then a smaller revision is what was asked for. Words that also fit a swap or a change that keeps every exercise (reduce the weight or the rest, remove, drop, cut, without, minutes, lighter) are left out on purpose: a miss means the shrink is flagged, which is the safe side. */
export const changeAsksForLess = (changes: string): boolean =>
  // Decided clause by clause: a negation cancels the word asking for less only in its own clause and only before it ("don't make the plan any shorter", "I do not want it to be shorter"), so a real ask in another clause ("don't touch Day 1 and make Day 2 shorter") still counts. A curly apostrophe from a phone keyboard is read as a plain one.
  changes.replace(/[\u2018\u2019\u02bc]/g, "'").split(new RegExp(CLAUSE_BREAK.source, 'gi')).some(clause => {
    const key = new RegExp(`\\b${LESS}\\b`, 'i').exec(clause);
    return !!key && !NEGATION.test(clause.slice(0, key.index));
  });
// Words that name an amount or a part of a session, not an exercise: a verb on them is not a removal ("drop the weight", "cut sets to 2", "skip warmups"). A miss is the safe side.
const QUANTITY = '(?:weights?|loads?|intensit(?:y|ies)|volumes?|rest|times?|paces?|reps?|sets?|calories|carbs|warm-?ups?|costs?|days?)';
const REMOVE_VERBS = "(?:drop(?:s|ped|ping)?|remov(?:e|es|ed|ing)|delet(?:e|es|ed|ing)|(?:take|takes|took|taking|taken)\\s+out|(?:get|gets|got|getting)\\s+rid\\s+of)";
const REMOVE_NEGATED = new RegExp(`\\b(?:don'?t|do not|doesn'?t|did not|didn'?t|not|never|no)\\s+(?:(?:to|just|ever|really|even|simply)\\s+)*(?:${REMOVE_VERBS}|cut(?:s|ting)?|skip(?:s|ped|ping)?)\\b`, 'gi');
// Not a removal: the verb as something not done ("instead of dropping the squat", "without dropping") or applied to a quantity ("drop the weight").
const NOT_DONE = new RegExp(`\\b(?:instead of|rather than|without|avoid|avoiding|stop|stopping)\\s+${REMOVE_VERBS}\\b`, 'gi');
const REMOVE_STRONG = new RegExp(`\\b${REMOVE_VERBS}\\b(?!\\s+(?:(?:the|a|an|my|some)\\s+)?(?:${QUANTITY})\\b)`, 'i');
// cut and skip also mean "shorten" and "move on" ("cut the rest short", "skip ahead", "cut 10 minutes"): they count only with an object that reads as an exercise, never a time, rest or direction.
const NOT_AN_OBJECT = `(?:${QUANTITY}|min(?:ute)?s?|sec(?:ond)?s?|hours?|this|its|as|us|less|across|ahead|back|short)\\b`;
const REMOVE_WEAK = new RegExp(`\\b(?:cut(?:s|ting)?|skip(?:s|ped|ping)?)\\s+(?:(?:the|a|an|my|all|any|some|those|these|\\d+|one|two|three)\\s+(?!${NOT_AN_OBJECT})\\w+|(?!${NOT_AN_OBJECT})\\w+s\\b)`, 'i');
const SHORTEN = /\b(?:cut|cutting|cuts)\s+(?:the\s+)?(?:rest|it|things|session|sessions|workout|workouts|time)\b[^.,;]*\bshort\b/gi;
/** Whether a change to the person's own program removes exercises (drop, remove, delete, take out, get rid of in any form; cut or skip with an exercise-like object): for a base, removing is the request, so a smaller copy is what was asked for (unlike a revision, where a miss is the safe side). "without" is not removal ("a workout without equipment"); a negated phrase ("don't drop the squat") is not either. */
export const changeRemoves = (changes: string): boolean => {
  const t = changes.replace(REMOVE_NEGATED, ' ').replace(SHORTEN, ' ').replace(NOT_DONE, ' ');
  return REMOVE_STRONG.test(t) || REMOVE_WEAK.test(t);
};
/** How many exercises of a draft fit the original equipment list but not the revised one: the most a revision may shrink by without it being a loss the change did not ask for. An empty list means all equipment (nothing removed). `equipmentOf` gives an exercise's equipment key. */
export const removedByEquipment = (d: ProgramDraft, original: readonly string[], revised: readonly string[], equipmentOf: (ex: string) => string): number => {
  if (!revised.length) return 0;
  const was = equipmentFilter(original);
  const fits = equipmentFilter(revised);
  return d.days.reduce((n, day) => n + day.items.filter(it => { const eq = equipmentOf(it.ex); return was(eq) && !fits(eq); }).length, 0);
};
/** How many exercises a revision lost beyond the one a swap can account for and beyond `allowance` (the exercises that used equipment the revision removed); 0 when the day count changed or the change asked for fewer. */
export function revisionShrink(before: ProgramDraft, after: ProgramDraft, changes: string, allowance = 0): number {
  if (before.days.length !== after.days.length || changeAsksForLess(changes)) return 0;
  const lost = countExercises(before) - countExercises(after) - allowance;
  return lost > 1 ? lost : 0;
}

const NUM = 'one|two|three|four|five|six|\\d+';
const ORD = 'second|third|fourth|fifth|sixth|extra|another';
/** Whether a revision's change text asks for a different number of training days: "make it a 5-day plan", "five day split", "4 days a week", "make it 5 days", "change to 5 days", "add a fifth day", "remove the fifth day".
 *  Not "keep the last 2 days lighter", "make the fifth day shorter", "make it 2 days of legs heavier" or "drop a day of squats": a number of days or an ordinal alone is about a day, not the count. A miss is the safe side (the draft keeps its days). */
export function namesDayCount(changes: string): boolean {
  const t = changes.toLowerCase();
  const n = `(?:${NUM})`;
  const notAbout = '(?!\\s+(?:of|short|shorter|longer|lighter|heavier|off|easier|harder))';
  // "4 days a week" names the count only when a count phrase leads into it ("train 4 days a week", "only 3 days a week", or the change starts with it); "squat 2 days a week" or "do legs 2 days a week" is how often one exercise or muscle is trained.
  const lead = '(?:^|[.,;!]\\s*|\\b(?:make it|train|training|work\\s*out|lift|go to|change to|switch to|up to|down to|only|just|to|for|have|do|on|about|around)\\s+(?:(?:only|just|about|around)\\s+)?)';
  // The day of "add a fifth day" ends the clause: "cut the fifth day by 10 minutes" or "drop a day of squats" is about one day.
  const dayEnds = '(?=\\s*(?:$|[.,;!]|\\band\\b|\\bso\\b|\\bbecause\\b|\\bplease\\b|\\b(?:from|to|in)\\s+(?:the\\s+)?(?:week|plan|program|split|routine|schedule)\\b))';
  return [
    new RegExp(`${lead}${n}[\\s-]*(?:training[\\s-]*)?days?[\\s-]*(?:a|per|each|every|/)\\s*week\\b`),
    new RegExp(`\\b${n}\\s*x\\s*(?:a|per|each|every|/)\\s*week\\b`),
    new RegExp(`\\b${n}[\\s-]*day[\\s-]*(?:plan|split|program|routine|schedule|week)\\b`),
    new RegExp(`\\b(?:make it|turn it into|change it to|change to|switch to|go to|up to|down to|cut it to|bump it to)\\s+(?:a\\s+)?${n}[\\s-]*(?:training[\\s-]*)?days?\\b${notAbout}`),
    new RegExp(`\\b(?:add|drop|remove|cut)\\s+(?:the\\s+|a\\s+|an\\s+|one\\s+)?(?:(?:${ORD})\\s+)?(?:training\\s+)?day\\b${dayEnds}`),
    // "add a fifth day on Saturday", "add another day for arms", "add a fifth day with legs": adding a day names where or what it is for.
    new RegExp(`\\badd\\s+(?:the\\s+|a\\s+|an\\s+|one\\s+)?(?:(?:${ORD})\\s+)?(?:training\\s+)?day\\s+(?:on|for|with)\\b`),
  ].some(r => r.test(t));
}

const normEq = (e: string) => e.trim().toLowerCase().replace(/s$/, '');
const esc = (w: string) => w.replace(/[^a-z0-9]/g, '');
/** Equipment for a revision: the original request's, plus any equipment the model sent that the change text actually names ("add some cable work").
 *  "only" or "just" right before a named piece (only filler words such as have, use, with, the or my may sit between; "just add some cable work" is an addition) ("I only have dumbbells now", "dumbbells only") means the named equipment alone; an empty original means all equipment and stays so unless then.
 *  An id that is nothing but punctuation is never named. The ids are checked against the library later, as ever. */
export function reviseEquipment(original: readonly string[], sent: unknown, changes: string | undefined, library: readonly string[] = []): string[] {
  const text = (changes ?? '').toLowerCase();
  const pattern = (e: string): string | null => {
    const words = normEq(e).split(/[^a-z0-9]+/).map(esc).filter(Boolean);
    return words.length ? words.join('[\\s-]*') + 's?' : null;
  };
  // Equipment the person no longer has ("I no longer have a barbell", "without the cable machine", "no dumbbells", "remove the bench"): dropped from the original, or from the whole library's equipment when the original was "all", and never added back by the model.
  const goneRe = (p: string) => new RegExp(`\\b(?:no longer (?:have|has|got|use|using|own)|(?:don'?t|do not|dont|doesn'?t|can'?t|cannot)\\s+(?:have|use|own|get to|access)|without|remove|lost|sold|got rid of|no)\\s+(?:(?:the|my|any|a|an|some|our)\\s+)*${p}\\b|\\b${p}\\b\\s+(?:is|are|got)\\s+(?:gone|broken|unavailable|taken)`);
  const removed = new Set<string>();
  for (const id of new Set([...original, ...library, ...(Array.isArray(sent) ? sent.filter((e): e is string => typeof e === 'string') : [])])) {
    const p = pattern(id);
    if (p && goneRe(p).test(text)) removed.add(normEq(id));
  }
  const keepOnly = (ids: string[]) => { const out = ids.filter(e => !removed.has(normEq(e))); return out.length || !removed.size ? out : ['bodyweight']; };
  const named: { id: string; alone: boolean }[] = [];
  if (Array.isArray(sent)) {
    for (const raw of new Set(sent.filter((e): e is string => typeof e === 'string').map(e => e.trim().slice(0, 40)).filter(Boolean))) {
      if (removed.has(normEq(raw))) continue;
      const p = pattern(raw);
      if (!p || !new RegExp(`\\b${p}\\b`).test(text)) continue;
      const alone = new RegExp(`(?<!\\bnot\\s)\\b(?:only|just)\\s+(?:(?:have|has|got|use|using|with|want|need|the|my|some|a|an)\\s+)*${p}\\b|\\b${p}\\b\\s+(?:only|alone)\\b`).test(text);
      named.push({ id: raw, alone });
    }
  }
  if (!named.length) return original.length || !removed.size ? keepOnly([...original]) : keepOnly([...new Set(library)]);
  const some = named.slice(0, DRAFT_LIMITS.equipment);
  if (some.some(x => x.alone)) return some.filter(x => x.alone).map(x => x.id);
  if (!original.length) return removed.size ? keepOnly([...new Set(library)]) : [];
  const have = new Set(original.map(normEq));
  return keepOnly([...original, ...some.map(x => x.id).filter(e => !have.has(normEq(e)))]).slice(0, DRAFT_LIMITS.equipment);
}

// ---- Change a program you already have (brief ai-assistant-change-program, ADR 178) -------------------------------------------------------------------------------

const REASONS = { empty: 'has no exercises to change; ask me to draft a new program', superset: 'has a superset or an either/or card, which a draft cannot hold yet; change it in the Program editor', repeat: 'uses one exercise twice in a day, which a draft cannot hold; change it in the Program editor', rx: 'has a prescription I cannot read as sets and reps or seconds; change it in the Program editor', size: 'has more days or exercises than a draft can hold; change it in the Program editor', gap: 'has a rest day between training days, and a draft would move the later days up; change it in the Program editor', cardio: 'has a cardio card, which a draft cannot hold yet; change it in the Program editor', oneDay: 'has only one training day, and a draft needs at least 2; change it in the Program editor' } as const;
/** What a base program becomes as a draft, or the plain reason it cannot. `notes` lists what the draft changes about the program on its own (a range becomes its lower number, section names become the day names, cards switched off are left out), so the card can say so. */
export type BaseDraft = { draft: ProgramDraft; notes: string[] } | { issue: string };

const RX_RE = /^\s*(\d+)\s*[×x*]\s*(\d+)(?:\s*[–-]\s*(\d+))?\s*(s|sec|secs)?\s*$/i;

/** Program A or B as a draft: one exercise per card, sets and reps or seconds read from the card's prescription (or its phase's), the card's section as the day title when there is one. A program with a superset or either/or card,
 *  a prescription that is not sets × reps or seconds, a repeat within a day, more than 6 days or 10 exercises a day is refused with a sentence; nothing is flattened silently. Cards switched off are left out and said so. Never throws. */
export function baseAsDraft(program: Program | undefined | null, cfg: Cfg, label = 'This program'): BaseDraft {
  const no = (why: string): BaseDraft => ({ issue: `${label} ${why}.` });
  const days: DraftDay[] = [];
  const notes: string[] = [];
  let off = false;
  let sections = false;
  let range = false;
  let loose = false; // a card with no phase, a card note or a bodyweight flag: not carried into a draft
  let gap = false; // an empty day seen: a trained day after it would move up
  for (const [di, day] of (Array.isArray(program?.days) ? program!.days : []).entries()) {
    const items: DraftItem[] = [];
    const seen = new Set<string>();
    for (const slot of Array.isArray(day?.slots) ? day.slots : []) {
      if (slot.off) { off = true; continue; }
      const list = Array.isArray(slot.items) ? slot.items : [];
      if (!list.length) continue;
      if ((slot.type && slot.type !== 'single') || list.length !== 1) return no(REASONS.superset);
      const it = list[0]!;
      if (typeof it.ex !== 'string' || !it.ex || seen.has(it.ex)) return no(REASONS.repeat);
      seen.add(it.ex);
      const phase: PhaseKey = it.ph ?? cfg.exPh?.[it.ex] ?? 'strength';
      if (!DRAFT_PHASES.includes(phase)) return no(REASONS.cardio);
      const sledCard = (it.ex === 'sled' || it.ex === 'sledlat') && slot.sec === 'Optional' && slot.note === 'Optional'; // the built-in sled card says nothing about the person's own cards
      if (!it.ph || it.note || it.bw || (slot.note && !sledCard)) loose = true;
      const m = RX_RE.exec(rxOf(cfg, { ...it, ph: it.ph ?? phase }, it.ph ?? phase));
      if (!m) return no(REASONS.rx);
      const sets = Number(m[1]), n = Number(m[2]);
      const hold = !!m[4];
      if (m[3]) range = true;
      if (!inRange(sets, DRAFT_LIMITS.sets) || !inRange(n, hold ? DRAFT_LIMITS.seconds : DRAFT_LIMITS.reps)) return no(REASONS.rx);
      if (slot.sec && day.title && slot.sec !== day.title && !sledCard) sections = true;
      items.push({ ex: it.ex, sets, phase, ...(hold ? { seconds: n } : { reps: n }) });
    }
    if (items.length > DRAFT_LIMITS.maxItems) return no(REASONS.size);
    if (!items.length) { gap = true; continue; }
    if (gap) return no(REASONS.gap);
    days.push({ title: clean(day.title, DRAFT_LIMITS.title) || `Day ${di + 1}`, items });
  }
  if (!days.length) return no(REASONS.empty);
  if (days.length > DRAFT_LIMITS.maxDays) return no(REASONS.size);
  if (days.length < DRAFT_LIMITS.minDays) return no(REASONS.oneDay);
  if (off) notes.push('Cards switched off in the program are left out of the copy.');
  if (sections) notes.push('Section names become the day names.');
  if (loose) notes.push('Cards with no phase are read as their exercise\'s usual phase (or strength); card notes and bodyweight-only marks are not copied.');
  if (range) notes.push('A range such as 15–30 becomes its lower number.');
  return { draft: { title: 'Changed program', days }, notes };
}

export type DraftChange =
  | { kind: 'added' | 'removed'; day: number; ex: string; rx: string }
  | { kind: 'changed'; day: number; ex: string; what: 'rx' | 'phase'; from: string; to: string }
  | { kind: 'moved'; day: number; ex: string; from: number; to: number };

/** What a draft changed against its base, day by day (days match by position): exercises added and removed, sets or reps or seconds or phase changed, and moved within a day. An exercise that leaves one day and enters another is a removal and an addition.
 *  Pure; judges nothing about intent. Items of a day the base lacks are added, of a day the draft lacks are removed. */
export function diffDraft(base: ProgramDraft, draft: ProgramDraft): DraftChange[] {
  const out: DraftChange[] = [];
  const n = Math.max(base.days.length, draft.days.length);
  for (let i = 0; i < n; i++) {
    const b = base.days[i]?.items ?? [], d = draft.days[i]?.items ?? [];
    const bIdx = new Map(b.map((it, k) => [it.ex, k]));
    const dIdx = new Map(d.map((it, k) => [it.ex, k]));
    for (const it of b) if (!dIdx.has(it.ex)) out.push({ kind: 'removed', day: i + 1, ex: it.ex, rx: rxText(it) });
    for (const it of d) if (!bIdx.has(it.ex)) out.push({ kind: 'added', day: i + 1, ex: it.ex, rx: rxText(it) });
    for (const it of d) {
      const was = b[bIdx.get(it.ex) ?? -1];
      if (!was) continue;
      if (rxText(was) !== rxText(it)) out.push({ kind: 'changed', day: i + 1, ex: it.ex, what: 'rx', from: rxText(was), to: rxText(it) });
      if (was.phase !== it.phase) out.push({ kind: 'changed', day: i + 1, ex: it.ex, what: 'phase', from: was.phase, to: it.phase });
    }
    // Moved: the exercises in both days, in the draft's order; those outside a longest run that keeps the base's order are the moved ones.
    const common = d.filter(it => bIdx.has(it.ex));
    const pos = common.map(it => bIdx.get(it.ex)!);
    const best: number[][] = pos.map(() => []);
    pos.forEach((p, k) => { for (let j = 0; j < k; j++) if (pos[j]! < p && best[j]!.length > best[k]!.length) best[k] = best[j]!; best[k] = [...best[k]!, k]; });
    const keep = new Set(best.reduce<number[]>((a, x) => (x.length > a.length ? x : a), []));
    common.forEach((it, k) => { if (!keep.has(k)) out.push({ kind: 'moved', day: i + 1, ex: it.ex, from: bIdx.get(it.ex)! + 1, to: dIdx.get(it.ex)! + 1 }); });
  }
  return out;
}

/** The exercises of a base draft in the prompt's shape, so keeping them never fails on the equipment filter, the prompt's cap or a built-in id that is not in the library list. */
export function baseAllowed(base: ProgramDraft, cfg: Cfg): AllowedExercise[] {
  const ids = [...new Set(base.days.flatMap(d => d.items.map(it => it.ex)))];
  return ids.map(id => { const info = exInfo(cfg, id); return { id, name: info.n, equipment: info.eq ?? 'other', muscles: muscleLabels(tagsOf(cfg, id)) }; });
}

/** A program draft as it reaches the app; kept with its turn in the chat history. */
export interface DraftEvent { draft: ProgramDraft; left: DraftLeft; note: string; /** The request the draft was made from: sent back with the draft so a revision keeps its days, equipment and avoid note. */ request?: DraftRequest }
