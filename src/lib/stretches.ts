import { DEFAULT_GROUP, normStretchDays, normStretchExperimentItem, normStretchItem } from '../shared/listItems.js';
import { STRETCH_DAYS, normStretchWeek } from '../shared/stretchWeek.js';
import type { CatalogItem, Stretch, StretchExperiment, StretchPhase, StretchTier, StretchWeek, WarmupItem } from '../types.ts';
import { MUSCLES } from './muscles.js';

export { DEFAULT_GROUP, STRETCH_DAYS, normStretchDays, normStretchWeek };
/** The seven stretch days, 0 (Sunday) to 6. */
export const DAYS7: number[] = Array.from({ length: STRETCH_DAYS }, (_, i) => i);

/** The group a catalog stretch goes in: its main muscle's name, or the default group (ADR 026). */
export const catalogStretchGroup = (c: CatalogItem) => { const main = c.data.muscles?.p?.[0]; return main && MUSCLES[main] ? MUSCLES[main].n : DEFAULT_GROUP; };

/* ---------- Stretches: the routine, the library and the week's check-offs ----------
   items: [{id, n, url, note, group, tier, days?}]. tier 'primary' is on the board every day (or only on `days`), 'secondary' sits under
   "Occasional". '' (Library only) is retired: a saved one moves to the Ideas to try list (Stretches tab) when the doc is read. Order in the array is the order shown.
   A stretch week is {done: {"<day 0-6>:<id>": true}, skipped: {"<day 0-6>": true}, extra: [{id, day, n, url, note}]}: the week's check-offs,
   plus stretches added to one day from the Experiment list. */

const S = (id: string, n: string, group: string, tier: StretchTier, extra: Partial<Stretch> = {}): Stretch => ({ id, n, group, tier, ...extra });
const yt = (id: string) => `https://youtu.be/${id}`;
export const DEFAULT_STRETCHES: Stretch[] = [
  S('scarecrow', 'Scarecrow', 'Bands', 'primary', { url: yt('qzNQ3_TQHDs') }),
  S('v-raise', 'V Raise', 'Bands', 'primary', { url: yt('5WBdE0TSoUQ'), note: 'Cross' }),
  S('spinal-twist', 'Supine Spinal Twist', 'Back', 'primary', { url: 'https://www.youtube.com/watch?v=mNdJti7ZwKI' }),
  S('reverse-plank', 'Reverse Plank', 'Back', 'primary', { url: yt('mwaEHn2mZsE') }),
  S('crab-position', 'Crab Position', 'Back', 'primary', { url: yt('2AWWezRz3cI'), note: 'Flow into it from the reverse plank' }),
  S('hip-switch-90', '90/90 Hip Switch', 'Back', 'primary', { url: 'https://www.youtube.com/watch?v=qq_Z7sAmVrA' }),
  S('sky-squat-reach', 'Sky Squat Reach', 'Squatting', 'primary', { url: 'https://www.youtube.com/watch?v=Zv1wILGzeec', note: 'Or Deep Squat Band Single Arm Reach, or BJJ Hip Switch to Extension' }),
  S('bjj-roll-up', 'BJJ Roll Up', 'Squatting', 'primary'),
  S('duck-walk', 'Duck Walk', 'Squatting', 'primary'),
  S('wall-angels', 'Wall Angels', 'Standing', 'primary', { url: yt('ywYi4rBhRBQ') }),
  S('shoulder-arm-circles', 'Shoulder and Arm Circles', 'Standing', 'primary'),
  S('up-kicks-leg-swings', 'Up Kicks or Leg Swings', 'Standing', 'primary'),
  S('superman-roll', 'Grounded Superman Roll', 'On stomach', 'secondary'),
  S('scorpion', 'Scorpion Stretch', 'On stomach', 'secondary', { url: yt('uNDfgnWN2G0'), note: 'Be on the side of your face' }),
  S('prayer-stretch', 'Elevated Prayer Stretch', 'Squatting', 'secondary', { url: yt('c7cnNg6rBes'), note: 'On a bench or cube' }),
  S('twisted-arms', 'Twisted Arms', 'Standing', 'secondary'),
  S('twisted-leg-reach', 'Twisted Leg Reach', 'Standing', 'secondary'),
];

/** What a person reads for the secondary tier (stored as `secondary`; it was "Once in a while" before 2026-12-25). */
export const OCCASIONAL = 'Occasional';
export const TIERS: [StretchTier, string][] = [['primary', 'Every day'], ['secondary', OCCASIONAL]];
export const tierLabel = (t: string) => (TIERS.find(([k]) => k === t) || TIERS[0])[1];

/** How often a stretch is done, as the sheet's "How often" field shows it: every day, occasional, or on picked days. */
export type HowOften = 'every' | 'sometimes' | 'days';
export const HOW_OFTEN: [HowOften, string][] = [['every', 'Every day'], ['sometimes', OCCASIONAL], ['days', 'Pick days']];
export const howOften = (s: Pick<Stretch, 'tier' | 'days'>): HowOften => (s.tier === 'secondary' ? 'sometimes' : s.days?.length ? 'days' : 'every');
/** The tier and days a How-often choice is saved as. Pick days is tier 'primary' with a day list, so an older app still shows it every day. */
export const howToFields = (how: HowOften, days: number[]): { tier: StretchTier; days?: number[] } =>
  how === 'sometimes' ? { tier: 'secondary' } : how === 'days' ? { tier: 'primary', days: normStretchDays(days) ?? [...days] } : { tier: 'primary' };
/** The error for Pick days with no day ticked (null when fine). All seven ticked is allowed: it is saved as every day. */
export const pickDaysError = (how: HowOften, days: number[]) => (how === 'days' && !days.length ? 'Pick at least one day.' : null);
/** Is this stretch on the board on this day (0 = Sunday)? Every day ones with no day list always are; occasional ones sit under them and are not day-bound here. */
export const onDay = (s: Pick<Stretch, 'tier' | 'days'>, day: number) => s.tier === 'primary' && (!s.days || s.days.includes(day));
export const SHORT_DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** "Mon, Wed, Fri" for a Pick days stretch; null for any other. */
export const stretchDaysLabel = (s: Pick<Stretch, 'tier' | 'days'>) => (howOften(s) === 'days' ? s.days!.map(d => SHORT_DAY_NAMES[d]).join(', ') : null);

/* ---------- Phase: before the workout (dynamic) or after it (static), ADR 166 ----------
   `phase` is optional on a stretch and never rewritten for an old one: the Warm-up group reads as Dynamic, every other group as Static. */
export const PHASES: StretchPhase[] = ['dynamic', 'static'];
/** The form's two buttons. */
export const PHASE_FIELD: [StretchPhase, string][] = [['dynamic', 'Dynamic'], ['static', 'Static']];
/** What the board calls each phase (never Dynamic or Static: those words are the form's). */
export const PHASE_HEAD: Record<StretchPhase, string> = { dynamic: 'Pre-workout', static: 'Post-workout' };
/** The phase a new stretch starts with in the form. */
export const NEW_PHASE: StretchPhase = 'dynamic';
export const phaseOf = (s: Pick<Stretch, 'group' | 'phase'>): StretchPhase => s.phase ?? (isWarmGroup(s.group) ? 'dynamic' : 'static');
/** The phase the form's Phase field shows: the stored one, or for an old stretch (none stored) what its group reads as. Saving sends only a stored or chosen phase, never this read one, so renaming an old
 *  stretch writes no phase (ADR 166). */
export const shownPhase = (phase: StretchPhase | undefined, group: string): StretchPhase => phase ?? phaseOf({ group });
/** The line an empty section shows: "Nothing pre-workout on Monday". */
export const emptyPhaseNote = (phase: StretchPhase, dayName: string) => `Nothing ${PHASE_HEAD[phase].toLowerCase()} on ${dayName}`;

/** Library only (tier '') is retired: those stretches move to Ideas to try (Stretches tab), tagged, and lose nothing: link, note, group, steps (with the current step) and catalog id come along.
 *  A name already on the try list or the board is not added twice: the one that is there keeps its own values and takes the link, note and steps it lacks. An id that clashes gets a new one. */
export function moveLibraryOnly(items: Stretch[], experiments: StretchExperiment[]): { items: Stretch[]; experiments: StretchExperiment[] } {
  if (!items.some(i => i.tier === '')) return { items, experiments };
  const kept = items.filter(i => i.tier !== '').map(i => ({ ...i })); const out = experiments.map(e => ({ ...e }));
  const byName = new Map<string, Stretch | StretchExperiment>([...kept, ...out].map(x => [x.n.toLowerCase(), x])); const ids = new Set(out.map(x => x.id));
  const fill = (to: Stretch | StretchExperiment, from: Stretch) => {
    if (!to.url && from.url) to.url = from.url;
    if (!to.note && from.note) to.note = from.note;
    if (!to.steps && from.steps) { to.steps = from.steps; if (from.step) to.step = from.step; }
  };
  items.filter(i => i.tier === '').forEach(i => {
    const there = byName.get(i.n.toLowerCase());
    if (there) { fill(there, i); return; }
    let id = i.id, k = 2; while (ids.has(id)) id = `${i.id}-${k++}`.slice(0, 60);
    const e: StretchExperiment = { id, n: i.n, ...(i.url ? { url: i.url } : {}), ...(i.note ? { note: i.note } : {}), ...(i.group && i.group !== DEFAULT_GROUP ? { group: i.group } : {}), fromLibrary: true, ...(i.catalogId ? { catalogId: i.catalogId } : {}), ...(i.steps ? { steps: i.steps, ...(i.step ? { step: i.step } : {}) } : {}) };
    byName.set(i.n.toLowerCase(), e); ids.add(id); out.push(e);
  });
  return { items: kept, experiments: out };
}

// Whatever was saved, cleaned: bad rows dropped, ids unique. A doc that was never saved is the default routine.
export function normStretches(d: any): { items: Stretch[]; experiments: StretchExperiment[] } {
  if (!d || typeof d !== 'object' || !Array.isArray(d.items)) return { items: structuredClone(DEFAULT_STRETCHES), experiments: normExperiments(d && d.experiments) };
  const seen = new Set<string>(); const items: Stretch[] = [];
  d.items.forEach((x: any) => {
    const item = normStretchItem(x);
    if (!item || seen.has(item.id)) return;
    seen.add(item.id); items.push(item);
  });
  return moveLibraryOnly(items, normExperiments(d.experiments));
}
export function normExperiments(list: unknown): StretchExperiment[] {
  const seen = new Set<string>(); const out: StretchExperiment[] = [];
  (Array.isArray(list) ? list : []).forEach(x => {
    const item = normStretchExperimentItem(x);
    if (!item || seen.has(item.id)) return;
    seen.add(item.id); out.push(item);
  });
  return out;
}
export const stretchWeekEmpty = (w: StretchWeek) => !Object.keys(w.done).length && !Object.keys(w.skipped).length && !w.extra.length;

// Items of one tier (and, when given, one phase), grouped by their group name in order of first appearance.
export function groupsOf(items: Stretch[], tier: StretchTier, day?: number, phase?: StretchPhase) {
  const out: { name: string; items: Stretch[] }[] = [];
  items.filter(i => i.tier === tier && (day === undefined || tier !== 'primary' || onDay(i, day)) && (phase === undefined || phaseOf(i) === phase)).forEach(i => {
    const name = tier === 'primary' && isWarmGroup(i.group) ? WARM_GROUP : i.group; // any spelling of the warm-up group is one card
    let g = out.find(x => x.name === name);
    if (!g) { g = { name, items: [] }; out.push(g); }
    g.items.push(i);
  });
  if (tier === 'primary') out.sort((a, b) => Number(b.name === WARM_GROUP) - Number(a.name === WARM_GROUP)); // the warm-up card is first of the day's groups
  return out;
}
/** The group as the board draws it: any spelling of the Warm-up group is one group, so the move rules agree with the cards. */
const groupKey = (g: string) => (isWarmGroup(g) ? WARM_GROUP : g);
const ALL_DAYS = Array.from({ length: STRETCH_DAYS }, (_, d) => d);
/** Do two stretches sit together on the board? Same tier, phase and group (the same group in two phases is two cards), and (every day or picked days) at least one day in common, so a swap between them always shows. */
export const sitTogether = (a: Stretch, b: Stretch) =>
  a.tier === b.tier && groupKey(a.group) === groupKey(b.group) && phaseOf(a) === phaseOf(b) && (a.tier !== 'primary' || (a.days ?? ALL_DAYS).some(d => (b.days ?? ALL_DAYS).includes(d)));
/** The array index of the nearest stretch that sits together with this one in that direction (-1 up, +1 down); -1 when there is none. */
function neighbourIndex(items: Stretch[], id: string, dir: number): number {
  const i = items.findIndex(y => y.id === id); if (i < 0 || !dir) return -1;
  const step = dir < 0 ? -1 : 1;
  for (let j = i + step; j >= 0 && j < items.length; j += step) if (sitTogether(items[i], items[j])) return j;
  return -1;
}
/** The list with that stretch rotated past the neighbour at index j: only the stretches of its own tier and group take part, among the places they already hold. */
function rotated(items: Stretch[], id: string, j: number): Stretch[] {
  const me = items.find(y => y.id === id)!; const slots = items.flatMap((y, k) => (y.tier === me.tier && groupKey(y.group) === groupKey(me.group) && phaseOf(y) === phaseOf(me) ? [k] : []));
  const seq = slots.map(k => items[k]!); const from = seq.findIndex(y => y.id === id); const to = slots.indexOf(j);
  const [moved] = seq.splice(from, 1); seq.splice(to, 0, moved!);
  const out = items.slice(); slots.forEach((k, n) => { out[k] = seq[n]!; });
  return out;
}
/** The group card order of every day column and of Occasional, as the board draws it (group cards go by first appearance on that day). */
const cardOrders = (items: Stretch[]) => JSON.stringify([...PHASES.flatMap(p => [...ALL_DAYS.map(d => groupsOf(items, 'primary', d, p)), groupsOf(items, 'secondary', undefined, p)])].map(gs => gs.map(g => g.name)));
/** The array index a stretch swaps with when moved up (dir -1) or down (+1): the nearest one that sits together with it; -1 when it is already at that end, or when the move
 *  would reorder the group cards of some day (a Pick days stretch that is first of its group on one day only can pull the whole group card above or below another one). */
export function stretchMoveTarget(items: Stretch[], id: string, dir: number): number {
  const j = neighbourIndex(items, id, dir); if (j < 0) return -1;
  return cardOrders(rotated(items, id, j)) === cardOrders(items) ? j : -1;
}
/** The list with that stretch moved past the nearest one it sits with. Only the stretches of its own tier and group are rotated among the places they already hold,
 *  every other index stays where it is. So other groups and other tiers never change, no day's group card order changes, and inside the group only the moved stretch
 *  changes its order against the ones it passes. The same list comes back when it cannot move. */
export function moveStretchIn(items: Stretch[], id: string, dir: number): Stretch[] {
  const j = stretchMoveTarget(items, id, dir); if (j < 0) return items;
  return rotated(items, id, j);
}
/** Where a stretch stands on the board: "position 2 of 5" among the stretches of its tier, phase and group on each day it shows. Null when that differs from day to day
 *  (Pick days neighbours), because then no single position is true. */
export function orderPosition(items: Stretch[], id: string): { pos: number; total: number } | null {
  const me = items.find(y => y.id === id); if (!me) return null;
  const daysOf = (s: Stretch) => (s.tier === 'primary' ? s.days ?? ALL_DAYS : [-1]); // occasional ones are not day-bound
  const seen = new Set<string>();
  daysOf(me).forEach(d => {
    const col = items.filter(y => y.tier === me.tier && groupKey(y.group) === groupKey(me.group) && phaseOf(y) === phaseOf(me) && daysOf(y).includes(d));
    seen.add(`${col.findIndex(y => y.id === id) + 1}/${col.length}`);
  });
  if (seen.size !== 1) return null;
  const [pos, total] = [...seen][0]!.split('/').map(Number);
  return { pos: pos!, total: total! };
}
export const doneKey = (day: number, id: string) => `${day}:${id}`;
/* ---------- The warm-up is a group of the stretch list (ADR 165) ----------
   A warm-up item is a stretch whose group is "Warm-up". Items that came from the old `cfg.warmup` list keep their tick keys: their id is
   `warm:<old id>`, so the stretch tick key "<day>:warm:<old id>" is the one already stored (no week is rewritten). A stretch id made by
   `newStretchId` is a slug and never holds a colon, so the two never clash. An older app build still reads these as plain stretches. */
export const WARM_GROUP = 'Warm-up';
/** The stretch id of an old warm-up item: `warm:<old id>`, so its stretch tick key `<day>:warm:<old id>` is the tick key already stored. The stretch cleaner keeps 60 characters,
 *  so an old id over 55 (the app made ones of about 12; only a hand-made file has longer) gets `warm:<first 40>~<hash of the whole id>`: nothing merges, but its old ticks do not carry over. */
export const warmStretchId = (id: string) => {
  const plain = `warm:${id}`;
  if (plain.length <= 60) return plain;
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
  return `warm:${id.slice(0, 40)}~${h.toString(36)}`.slice(0, 60);
};
/** The id 1135 gave (`warm:<id>` cut to 60): a device that already moved a long id holds this one, so `adoptWarmup` treats it as already moved. */
const legacyWarmId = (id: string) => `warm:${id}`.slice(0, 60);
export const isWarmGroup = (g: string) => g.trim().toLowerCase() === WARM_GROUP.toLowerCase();
/** The group names the stretch form offers: each name once, any spelling of the warm-up group as "Warm-up", and "Warm-up" always (it is where a warm-up item goes). */
export const groupChoices = (groups: readonly string[]): string[] => [...new Set([...groups.map(g => (isWarmGroup(g) ? WARM_GROUP : g)), WARM_GROUP])];
/** The old warm-up items as stretch items, put first in the list; null when there is nothing to add (every `warm:` id is already there). Repeat-safe: items are matched by id. */
export function adoptWarmup(items: Stretch[], warmup: readonly WarmupItem[], moved: readonly string[] = []): Stretch[] | null {
  const gone = new Set(moved);
  const have = new Set(items.map(i => i.id));
  const names = new Set(items.map(i => i.n.trim().toLowerCase()));
  const fresh: Stretch[] = [];
  warmup.forEach(w => {
    const id = warmStretchId(w.id); const n = w.n.trim();
    if (!n || gone.has(w.id) || have.has(id) || have.has(legacyWarmId(w.id))) return;
    have.add(id);
    // Stretch names are unique across the list: a clash is renamed, never dropped, so the ticks and days stay.
    let name = n.slice(0, 80); let k = 1;
    while (names.has(name.toLowerCase())) { name = `${n.slice(0, 70)} (warm-up${k > 1 ? ` ${k}` : ''})`; k++; }
    names.add(name.toLowerCase());
    const days = normStretchDays(w.days); const note = (w.rx || '').trim();
    fresh.push({ id, n: name, group: WARM_GROUP, tier: 'primary', ...(days ? { days } : {}), ...(note ? { note: note.slice(0, 200) } : {}) });
  });
  return fresh.length ? [...fresh, ...items] : null;
}

export const isStretchDone = (week: StretchWeek, day: number, id: string) => !!week.done[doneKey(day, id)];
export const isDaySkipped = (week: StretchWeek, day: number) => !!week.skipped[day];

/** The Occasional stretches' ticks on one day, for the fold row's "done/total" (they are not part of dayTally). */
export function occasionalTally(items: Stretch[], week: StretchWeek, day: number, phase?: StretchPhase) {
  const ids = items.filter(i => i.tier === 'secondary' && (phase === undefined || phaseOf(i) === phase)).map(i => i.id);
  const done = ids.filter(id => isStretchDone(week, day, id)).length;
  return { done, total: ids.length, all: ids.length > 0 && done === ids.length };
}
/** The fold row's visible text, "Occasional" and "1/3". Its accessible name is that text (plus a hidden "done"), so it holds the visible words. */
export const occasionalFold = (t: { done: number; total: number }) => ({ text: OCCASIONAL, count: `${t.done}/${t.total}` });


export const extrasOn = (week: StretchWeek, day: number) => week.extra.filter(x => x.day === day);

// A day counts its every-day stretches and what was added to it; occasional ones don't count toward done.
export function dayTally(items: Stretch[], week: StretchWeek, day: number) {
  if (isDaySkipped(week, day)) return { done: 0, total: 0, full: false, skipped: true };
  const ids = [...items.filter(i => onDay(i, day)).map(i => i.id), ...extrasOn(week, day).map(x => x.id)];
  const done = ids.filter(id => isStretchDone(week, day, id)).length;
  return { done, total: ids.length, full: ids.length > 0 && done === ids.length };
}
/** One section's own count on one day (its every-day stretches on that day, in that phase), for the section's count and tick-all. Extras and Occasional are not part of it. */
export function phaseTally(items: Stretch[], week: StretchWeek, day: number, phase: StretchPhase) {
  const ids = items.filter(i => onDay(i, day) && phaseOf(i) === phase).map(i => i.id);
  const done = ids.filter(id => isStretchDone(week, day, id)).length;
  return { ids, done, total: ids.length, all: ids.length > 0 && done === ids.length };
}
export const weekDaysDone = (items: Stretch[], week: StretchWeek) => Array.from({ length: STRETCH_DAYS }, (_, d) => d).filter(d => dayTally(items, week, d).full).length;
export const weekDaysCounted = (week: StretchWeek) => STRETCH_DAYS - Object.keys(week.skipped).length; // a skipped day isn't counted for or against the week

/** The desktop week card's progress: the text ("2 of 7 days done · 1 skipped · Today 3 of 12") and the bar's width in percent. Today's part shows only in the current week and only when today has stretches. */
export function weekProgress(items: Stretch[], week: StretchWeek, todayDay: number | null) {
  const days = weekDaysDone(items, week);
  const counted = weekDaysCounted(week);
  const t = todayDay === null ? null : dayTally(items, week, todayDay);
  const text = `${days} of ${counted} days done${counted < STRETCH_DAYS ? ` · ${STRETCH_DAYS - counted} skipped` : ''}${t && t.total > 0 ? ` · Today ${t.done} of ${t.total}` : ''}`;
  return { text, pct: counted ? Math.round(days / counted * 100) : 0 };
}

// Drop check-offs for a stretch that was deleted from the library.
export function withoutStretch(week: StretchWeek, id: string): StretchWeek {
  const done: Record<string, true> = {}; Object.keys(week.done).forEach(k => { if (k.slice(2) !== id) done[k] = true; });
  return { ...week, done };
}

export function newStretchId(items: Stretch[], name: unknown) {
  const base = String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'stretch';
  const taken = new Set(items.map(i => i.id)); let id = base, n = 2;
  while (taken.has(id)) id = `${base}-${n++}`;
  return id;
}
