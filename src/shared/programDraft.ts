// A program the assistant drafted (brief ai-assistant-phase-2, ADR 163). One place for the draft's shape, its schema, the checks and the words, so the server
// (which makes and checks a draft) and the browser (which checks it again before Save) cannot disagree. Pure; lives in src/shared because server/ may
// import only from there (ADR 015). A draft is data from a model: nothing here trusts it, every id is checked against the person's own library (ADR 133).
import { exInfo } from '../lib/data.js';
import { MUSCLES, tagsOf } from '../lib/muscles.js';
import type { Cfg, PhaseKey } from '../types.ts';

export const DRAFT_PHASES: readonly PhaseKey[] = ['strength', 'iso', 'hyp', 'exp', 'mob'];
export const DRAFT_LIMITS = {
  title: 60, minDays: 2, maxDays: 6, maxItems: 10, sets: [1, 8], reps: [1, 30], seconds: [5, 300], suggestedLb: [1, 1000],
  minutes: [20, 120], avoid: 200, goal: 300, changes: 300, equipment: 20,
  /** The prompt lists at most this many library exercises (about 10,000 tokens). */
  allowed: 400,
  /** A library with fewer exercises than this that fit the equipment gets a refusal, not an invented draft. */
  minAllowed: 8,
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
export interface ProgramDraft { title: string; days: DraftDay[] }

/** What a person asks for (the inputs of the `draft_program` tool, after `cleanRequest`). */
export interface DraftRequest {
  goal: string;
  daysPerWeek: number;
  minutes: number;
  equipment: string[];
  avoid: string;
  /** Only for a revision of the draft already shown. */
  changes?: string;
}

/** What was left out of a draft, and why, as counts. */
export interface DraftLeft { unknown: number; repeats: number; invalid: number; emptyDays: number; extraDays: number; /** Days asked for that the draft does not have (after the drops above). */ missingDays: number }
export const noneLeft = (): DraftLeft => ({ unknown: 0, repeats: 0, invalid: 0, emptyDays: 0, extraDays: 0, missingDays: 0 });
export const totalLeft = (l: DraftLeft): number => l.unknown + l.repeats + l.invalid + l.emptyDays + l.extraDays + l.missingDays;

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
              required: ['ex', 'sets', 'phase'],
              properties: {
                ex: { type: 'string', description: 'An exercise id from the allowed list, exactly as written.' },
                sets: { type: 'integer', description: '1 to 8.' },
                reps: { type: 'integer', description: 'Reps per set, 1 to 30. Leave out for a hold.' },
                seconds: { type: 'integer', description: 'Hold seconds per set, 5 to 300. Leave out when reps are given.' },
                phase: { type: 'string', enum: [...DRAFT_PHASES] },
                suggestedLb: { type: 'integer', description: 'Optional starting weight in lb, 1 to 1000.' },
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

/** The ids a draft may use: the keys of the person's own exercise library (`cfg.ex`), filtered by the equipment ticked (none ticked: all; bodyweight is always allowed; an exercise with no equipment counts as `other`).
 *  Sorted by sessions logged (when `logs` is given), then name, and cut to `cap` for the prompt. The browser passes no cap for its Save check. */
export function allowedExercises(cfg: Cfg, equipment: readonly string[], logs?: Record<string, readonly unknown[]>, cap: number = DRAFT_LIMITS.allowed): AllowedExercise[] {
  // The model's ids are normalised (case, spaces, a plural such as dumbbells) so a near miss does not empty the list.
  const norm = (e: string) => e.trim().toLowerCase().replace(/s$/, '');
  const ticked = new Set(equipment.map(norm));
  const rows = Object.keys(cfg.ex ?? {}).flatMap(id => {
    const info = exInfo(cfg, id);
    const eq = info.eq ?? 'other';
    if (ticked.size && eq !== 'bodyweight' && !ticked.has(norm(eq))) return [];
    const t = tagsOf(cfg, id);
    const muscles = t?.mob ? ['mobility'] : [...(t?.p ?? []), ...(t?.s ?? [])].map(m => MUSCLES[m]?.n ?? m);
    return [{ id, name: info.n, equipment: eq, muscles, n: logs?.[id]?.length ?? 0 }];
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
  return {
    goal: clean(a.goal, DRAFT_LIMITS.goal),
    daysPerWeek: clamp(a.daysPerWeek, [DRAFT_LIMITS.minDays, DRAFT_LIMITS.maxDays], 3),
    minutes: clamp(a.minutes, DRAFT_LIMITS.minutes, 60),
    equipment,
    avoid: clean(a.avoid, DRAFT_LIMITS.avoid),
    ...(changes ? { changes } : {}),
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
export function validateDraft(raw: unknown, allowedIds: ReadonlySet<string>, daysAsked: number): DraftCheck {
  const left = noneLeft();
  const problems: string[] = [];
  const src = isObj(raw) ? raw : {};
  const rawDays = Array.isArray(src.days) ? src.days : [];
  const days: DraftDay[] = [];
  rawDays.forEach((d, di) => {
    const day = isObj(d) ? d : {};
    const seen = new Set<string>();
    const items: DraftItem[] = [];
    const rawItems = Array.isArray(day.items) ? day.items : [];
    for (const r of rawItems) {
      const it = isObj(r) ? r : {};
      const ex = typeof it.ex === 'string' ? it.ex : '';
      if (!allowedIds.has(ex)) { left.unknown++; continue; }
      if (seen.has(ex)) { left.repeats++; continue; }
      const hold = it.seconds !== undefined && it.seconds !== null;
      const numbersOk = inRange(it.sets, DRAFT_LIMITS.sets) && (hold ? inRange(it.seconds, DRAFT_LIMITS.seconds) && (it.reps === undefined || it.reps === null) : inRange(it.reps, DRAFT_LIMITS.reps));
      if (!numbersOk || !DRAFT_PHASES.includes(it.phase as PhaseKey)) { left.invalid++; continue; }
      if (items.length >= DRAFT_LIMITS.maxItems) { left.invalid++; continue; }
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
  if (left.invalid) problems.push(`${left.invalid} exercise${left.invalid === 1 ? ' had' : 's had'} numbers or a phase out of range.`);
  if (days.length > daysAsked) { left.extraDays = days.length - daysAsked; days.length = daysAsked; problems.push(`${daysAsked} training days were asked for, more were given.`); }
  else if (days.length < daysAsked) { left.missingDays = daysAsked - days.length; problems.push(`${daysAsked} training days were asked for, ${days.length} were valid.`); }
  const trusted = days.length > 0 && days.length * 2 >= daysAsked;
  const title = clean(src.title, DRAFT_LIMITS.title) || 'Drafted program';
  return { draft: days.length ? { title, days } : null, left, problems, trusted };
}

/** Whether a repair call is worth making: something was dropped or the day count is off. */
export const needsRepair = (c: DraftCheck): boolean => c.problems.length > 0;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** What the card says was left out, in plain words; empty when nothing was. */
export function leftText(l: DraftLeft): string {
  const parts: string[] = [];
  if (l.unknown) parts.push(`${plural(l.unknown, 'exercise that is', 'exercises that are')} not in your library`);
  if (l.repeats) parts.push(`${plural(l.repeats, 'repeat', 'repeats')} within a day`);
  if (l.invalid) parts.push(`${plural(l.invalid, 'exercise', 'exercises')} with numbers I could not use`);
  if (l.emptyDays) parts.push(`${plural(l.emptyDays, 'day', 'days')} with nothing usable`);
  if (l.extraDays) parts.push(`${plural(l.extraDays, 'extra day', 'extra days')}`);
  if (l.missingDays && !l.emptyDays) parts.push(`${plural(l.missingDays, 'day', 'days')} you asked for that I could not make`);
  return parts.length ? `I left out ${parts.join(', ')}.` : '';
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
