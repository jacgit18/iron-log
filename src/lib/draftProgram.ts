// Turns a checked draft into a saved program (brief ai-assistant-phase-2, ADR 163). Pure: the store action `createProgramFromDraft` adds the result to the library;
// nothing here touches the Board, programs A and B or the log. The weight is the person's own last logged one, never the model's guess (`suggestedLb` is not read here).
import { catalogPickError, catalogSnapshot } from './catalogExercise.js';
import { EQUIPMENT, exInfo, findExId, isCatalogId, newExId, PHASES, withAllDays } from './data.js';
import { MUSCLES } from './muscles.js';
import { progName, setsOfEntry } from './logic.js';
import { baseAsDraft, diffDraft, DRAFT_LIMITS, NEW_PREFIX, rxText, type AddedExercise, type DraftChange, type DraftRequest, type ProgramDraft } from '../shared/programDraft.js';
import type { CatalogItem, Cfg, EquipmentKey, ExerciseInfo, Logs, MuscleTags, Program, ProgramItem, ProgramSlot } from '../types.ts';

/** The weight of the heaviest set of the exercise's latest session logged by hand (a check-off logs the target, so it never counts); null when never logged or a bodyweight lift with no weight. */
export function lastLoggedWeight(logs: Logs, exId: string): number | null {
  const mine = (logs[exId] ?? []).filter(e => !e.auto);
  if (!mine.length) return null;
  const last = mine.reduce((a, e) => (e.d >= a.d ? e : a));
  const w = Math.max(0, ...setsOfEntry(last).map(s => (typeof s.w === 'number' && Number.isFinite(s.w) ? s.w : 0)));
  return w > 0 ? w : null;
}

/** The name a saved draft gets: the title and " (draft)", all within 60 characters. */
export const savedName = (title: string): string => `${title.trim().slice(0, DRAFT_LIMITS.title - ' (draft)'.length).trim() || 'Drafted program'} (draft)`;

export type DraftSource = 'library' | 'catalog' | 'new';
/** An exercise Save adds to the library: its id, `cfg.ex` snapshot and muscle tags. */
export interface DraftAdd { id: string; source: 'catalog' | 'new'; info: Partial<ExerciseInfo>; tags: MuscleTags | null }
export interface ResolvedDraft {
  /** The draft with every id final: a catalog or new exercise named like one in the library is that library exercise. */
  draft: ProgramDraft;
  /** Where each id of `draft` comes from; `catalog` and `new` ones are added by Save. */
  sources: Record<string, DraftSource>;
  adds: DraftAdd[];
  /** The draft's id to the final id (the same for a library exercise). */
  idMap: Record<string, string>;
}

const nameK = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
const catalogItemOf = (id: string, a: AddedExercise): CatalogItem => ({
  id, name: a.name, data: { eq: Object.hasOwn(EQUIPMENT, a.equipment) ? (a.equipment as EquipmentKey) : null, muscles: { ...(a.primary.length ? { p: a.primary } : {}), ...(a.secondary.length ? { s: a.secondary } : {}) } as MuscleTags },
});

/** Settles every exercise of a draft against the library right now, without writing: a library id stays; a catalog (`c:`) or new (`new:`) id uses `draft.added`, and one whose name is already in the library (or twice in the draft)
 *  is that exercise, never a duplicate. Returns a sentence when something cannot be used (an id gone from the library, a name taken by a different exercise); the caller then saves nothing.
 *  `names` is what the card showed; `inUse` the exercise ids your programs and log use (`exIdsInUse`), so a name used by a built-in that is not in `cfg.ex` is not taken twice. */
export function resolveDraft(draft: ProgramDraft, cfg: Cfg, names: Readonly<Record<string, string>> = {}, inUse: string[] = []): ResolvedDraft | { issue: string } {
  const sources: Record<string, DraftSource> = {};
  const adds: DraftAdd[] = [];
  const newEx: Record<string, Partial<ExerciseInfo>> = {};
  const byName = new Map<string, string>(); // a name added by this draft: the id that took it
  const idOf = new Map<string, string>(); // the draft's id: the final id
  let issue: string | null = null;
  const days = draft.days.map(d => {
    const seen = new Set<string>();
    const items = d.items.flatMap(it => {
      if (issue) return [];
      let id = idOf.get(it.ex);
      if (id === undefined) {
        const a = draft.added?.[it.ex];
        if (Object.hasOwn(cfg.ex ?? {}, it.ex)) id = it.ex;
        else if (a && (a.source === 'catalog' ? isCatalogId(it.ex) : it.ex.startsWith(NEW_PREFIX))) {
          const k = nameK(a.name);
          const lib = findExId(cfg, a.name) ?? inUse.find(u => nameK(exInfo(cfg, u).n) === k);
          if (lib) id = lib; // already yours under this name (in the library, built in, or used by a program or the log)
          else if (byName.has(k)) id = byName.get(k)!;
          else if (a.source === 'catalog') {
            const item = catalogItemOf(it.ex, a);
            const bad = catalogPickError(cfg, item, inUse);
            if (bad) { issue = bad; return []; }
            const snap = catalogSnapshot(item);
            id = it.ex; adds.push({ id, source: 'catalog', info: snap.info, tags: snap.tags });
            sources[id] = 'catalog'; byName.set(k, id);
          } else {
            const nm = a.name.trim().replace(/\s+/g, ' ');
            id = newExId(cfg, nm, newEx);
            const eq = Object.hasOwn(EQUIPMENT, a.equipment) ? a.equipment as EquipmentKey : undefined;
            newEx[id] = { n: nm, ...(eq ? { eq } : {}) };
            const tags: MuscleTags = { ...(a.primary.length ? { p: a.primary } : {}), ...(a.secondary.length ? { s: a.secondary } : {}) } as MuscleTags;
            adds.push({ id, source: 'new', info: newEx[id]!, tags: Object.keys(tags).length ? tags : null });
            sources[id] = 'new'; byName.set(k, id);
          }
        } else { issue = `${names[it.ex] ?? a?.name ?? exInfo(cfg, it.ex).n} is no longer in your library. Ask me for a new draft.`; return []; }
        idOf.set(it.ex, id);
      }
      if (!Object.hasOwn(sources, id)) sources[id] = 'library';
      if (seen.has(id)) return []; // two spellings folded into one exercise in a day
      seen.add(id);
      return [{ ...it, ex: id }];
    });
    return { ...d, items };
  });
  if (issue) return { issue };
  return { draft: { title: draft.title, days }, sources, adds, idMap: Object.fromEntries(idOf) };
}

/** The first problem that disables Save (an exercise gone from the library, a name taken by another exercise); null when the draft can be saved. `names` is what the card showed. */
export function draftIssue(draft: ProgramDraft, cfg: Cfg, names: Readonly<Record<string, string>> = {}, inUse: string[] = []): string | null {
  const r = resolveDraft(draft, cfg, names, inUse);
  return 'issue' in r ? r.issue : null;
}

/** What Save keeps of the program a draft started from (brief ai-assistant-change-program, ADR 178): its name, and the planned weight of each exercise in each draft day (null when the card had none). */
export interface ChangeBase { name: string; weights: Record<string, number | null>[] }

/** The saved copy's name: `<program name> (changed)`, all within 60 characters. */
export const changedName = (programName: string): string => `${programName.trim().slice(0, DRAFT_LIMITS.title - ' (changed)'.length).trim() || 'Program'} (changed)`;

/** The planned weights of a program in the day order `baseAsDraft` gives (days with no card on are skipped, cards switched off are left out, as there). */
export function baseWeights(program: Program | undefined | null): Record<string, number | null>[] {
  const out: Record<string, number | null>[] = [];
  for (const day of Array.isArray(program?.days) ? program!.days : []) {
    const m: Record<string, number | null> = {};
    for (const slot of Array.isArray(day?.slots) ? day.slots : []) {
      if (slot.off) continue;
      for (const it of Array.isArray(slot.items) ? slot.items : []) if (typeof it.ex === 'string') m[it.ex] = typeof it.w === 'number' && Number.isFinite(it.w) && it.w > 0 ? it.w : null;
    }
    if (Object.keys(m).length) out.push(m);
  }
  return out;
}

/** The program: one single card for each exercise (an exercise that stays from the base keeps the base's planned weight; any other gets the last one you logged, never the model's guess), the section named for the day's title (as the starters do), `Day n` as the day title, padded to seven days by `withAllDays`. */
export function programFromDraft(draft: ProgramDraft, logs: Logs, from?: string, base?: Pick<ChangeBase, 'weights'>): Program {
  const days = draft.days.map((d, di) => ({
    title: `Day ${di + 1}`,
    slots: d.items.map((it, si): ProgramSlot => ({
      id: `N-d${di + 1}s${si + 1}`,
      sec: d.title,
      ...(from ? { from } : {}),
      items: [{ ex: it.ex, ph: it.phase, w: base && Object.hasOwn(base.weights[di] ?? {}, it.ex) ? base.weights[di]![it.ex]! : lastLoggedWeight(logs, it.ex), rx: rxText(it) } satisfies ProgramItem],
    })),
  }));
  return { ...withAllDays({ days, sledAdded: true, sledTop: true } as never), key: 'N' };
}

export interface CardRow { id: string; name: string; rx: string; lastLb: number | null; suggestedLb: number | null; source: DraftSource; /** The id the exercise has after Save (a folded name shares one). */ finalId: string; /** For an exercise Save adds: its equipment and muscles in words, for "check this". */ detail: string }
export interface CardDay { title: string; rows: CardRow[] }

const detailOf = (a: AddedExercise | undefined, eqLabel: string): string => {
  if (!a) return '';
  const m = [...a.primary, ...a.secondary].map(k => (MUSCLES as Record<string, { n: string }>)[k]?.n ?? k);
  return [eqLabel, m.join(', ')].filter(Boolean).join(' · ');
};

/** What the draft card draws: each day's exercises with the prescription, where each comes from (library, catalog or new), the person's own last weight (saved on Save) and the model's guess (shown, labelled, never saved).
 *  A catalog or new exercise named like one in the library shows as the library one. An exercise that cannot be settled keeps its draft id and name (Save is off then, with its sentence). */
export function cardDays(draft: ProgramDraft, cfg: Cfg, logs: Logs): CardDay[] {
  const r = resolveDraft(draft, cfg);
  const res = 'issue' in r ? null : r;
  return draft.days.map(d => ({
    title: d.title,
    rows: d.items.map(it => {
      const id = res?.idMap[it.ex] ?? it.ex;
      const src: DraftSource = res ? (res.sources[id] ?? 'library') : (Object.hasOwn(cfg.ex ?? {}, it.ex) ? 'library' : (draft.added?.[it.ex]?.source ?? 'library'));
      const a = draft.added?.[it.ex];
      const name = src === 'library' ? exInfo(cfg, id).n : (res?.adds.find(x => x.id === id)?.info.n ?? a?.name ?? exInfo(cfg, id).n);
      return { id: it.ex, name, rx: rxText(it), lastLb: lastLoggedWeight(logs, id), suggestedLb: it.suggestedLb ?? null, source: src, finalId: id, detail: src === 'library' ? '' : detailOf(a, a ? (EQUIPMENT[a.equipment as EquipmentKey] ?? '') : '') };
    }),
  }));
}

/** The names the card showed, kept so a later "no longer in your library" sentence can name an exercise that has gone. */
export const namesOf = (draft: ProgramDraft, cfg: Cfg): Record<string, string> => Object.fromEntries(draft.days.flatMap(d => d.items).map(it => [it.ex, draft.added?.[it.ex]?.name ?? exInfo(cfg, it.ex).n]));

export const SOURCE_PILL: Record<DraftSource, string> = { library: 'In your library', catalog: 'Catalog', new: 'New, check this' };
/** The distinct exercises Save adds, in card order (a catalog or new one that folds into a library exercise is not among them). */
export const addedNames = (days: readonly CardDay[]): string[] => { const m = new Map<string, string>(); for (const r of days.flatMap(d => d.rows)) if (r.source !== 'library' && !m.has(r.finalId)) m.set(r.finalId, r.name); return [...m.values()]; };
/** "from your library, the catalog and new ones", naming only the kinds the draft uses. */
export function sourcesText(days: readonly CardDay[]): string {
  const kinds = new Set(days.flatMap(d => d.rows).map(r => r.source));
  const parts = [kinds.has('library') && 'your library', kinds.has('catalog') && 'the catalog', kinds.has('new') && 'new ones'].filter(Boolean) as string[];
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] ?? 'your library';
}
export const addLine = (names: readonly string[]): string => (names.length ? `Save adds ${names.length} exercise${names.length === 1 ? '' : 's'} to your library: ${names.join(', ')}.` : '');
export const undoLine = (n: number): string => (n ? 'To undo: delete the program, then delete the added exercises in Settings > Your exercises.' : '');

// ---- The Changes list of a draft made from Program A or B (ADR 178) ---------------------------------------------------------------------------------------------

export type ChangeView =
  | { ok: true; key: 'A' | 'B'; label: string; /** Short plain sentences, one per difference, in day order. */ lines: string[]; base: ChangeBase; notes: string[] }
  | { ok: false; key: 'A' | 'B'; label: string; issue: string };

const phaseName = (p: string): string => (Object.hasOwn(PHASES, p) ? PHASES[p as keyof typeof PHASES].label : p);

/** One plain line for a difference; `name` turns an exercise id into the words the card uses. */
export function changeLine(c: DraftChange, name: (ex: string) => string): string {
  const n = name(c.ex), day = `Day ${c.day}`;
  if (c.kind === 'changed') return c.what === 'rx' ? `${n}: ${c.from} to ${c.to} (${day})` : `${n}: phase ${phaseName(c.from)} to ${phaseName(c.to)} (${day})`;
  if (c.kind === 'moved') return `Moved ${n}, ${day}: place ${c.from} to place ${c.to}`;
  return `${c.kind === 'added' ? 'Added' : 'Removed'} ${n}, ${c.rx} (${day})`;
}

/** The Changes list for a card whose request started from Program A or B: null when it did not. The base is read from the program as it is now (the card shows what Save will copy it against); a program that has since become one a draft
 *  cannot hold gives an `issue`, and Save is off with it. Pure. */
export function changeView(request: DraftRequest | undefined, draft: ProgramDraft, cfg: Cfg, programs: Readonly<Record<string, Program>>): ChangeView | null {
  const key = request?.base;
  if (key !== 'A' && key !== 'B') return null;
  const label = progName(cfg, key);
  const b = baseAsDraft(programs[key], cfg, label);
  if ('issue' in b) return { ok: false, key, label, issue: `${b.issue} It changed after this draft was made: ask me for a fresh draft.` };
  const name = (ex: string) => draft.added?.[ex]?.name ?? exInfo(cfg, ex).n;
  return { ok: true, key, label, lines: diffDraft(b.draft, draft).map(c => changeLine(c, name)), base: { name: label, weights: baseWeights(programs[key]) }, notes: b.notes };
}
