import { isVideoUrl, VIDEO_ERR } from '../lib/data.js';
import { DAY_NAMES } from '../shared/dates.js';
import { DEFAULT_STRETCHES, DEFAULT_GROUP, adoptWarmup, doneKey, moveStretchIn, newStretchId, normStretchDays, normStretchWeek, normStretches, STRETCH_DAYS, withoutStretch } from '../lib/stretches.js';
import { SLOTS, newSupplementId, sameSupplement } from '../lib/supplements.js';
import { ingredientsOf, isCatalogId, normSupplementItem, nutrientsOf } from '../shared/listItems.js';
import { MAX_INGREDIENT_LIMITS, checkLimit, ingredientKey, ingredientName } from '../shared/supplementIngredients.js';
import { normPortion } from '../lib/supplementPortion.js';
import { movedStep, normSteps, stepFields, stepInfo, stepsError } from '../shared/stretchSteps.js';
import { planTimes } from '../lib/supplementTimes.js';
import type { StretchTier, SupplementItem, SupplementSlot } from '../types.ts';
import type { Flag, StoreGet, StoreSet, WellnessSlice } from './types.ts';
import { validOz, validGoal, normSupplements, MAX_TRAIN_MIN, fmtOz } from '../lib/water.js';
import { goalMetNow, trackWater } from '../lib/waterReminder.js';
import { ymd } from '../shared/dates.js';
import { mergeWarmupMoved } from '../shared/config.js';

// The same supplement: name and brand, any case (a catalog supplement has a brand; your own has none).

const uid = (p: string) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const r1 = (n: number) => Math.round(n * 10) / 10;

// Stretches tab (routine and library, Experiment list, the week's check-offs) and Supplements tab (water log).
// `flag` is the save-status helper from the app store.
export const wellnessSlice = (set: StoreSet, get: StoreGet, flag: Flag): WellnessSlice => {
  // The drink-water reminder follows today's log (lib/waterReminder.ts); a change to another day's log means nothing to it.
  const trackWaterToday = (why: 'drink' | 'change', date = ymd(new Date())) => { if (date === ymd(new Date())) trackWater(why, goalMetNow(get().supp, get().body)); };
  return {
  stretches: structuredClone(DEFAULT_STRETCHES), // the library: [{id, n, url, note, group, tier}]
  stretchExps: [], // stretches to try: [{id, n, url, note}]
  strWeek: normStretchWeek(null), // the viewed week's check-offs
  supp: normSupplements(null), // {waterGoal, water: {date: [oz]}}

  boardView: 'workout', // Board tab: 'workout' or 'stretches'
  setBoardView: boardView => set({ boardView }),
  dailyView: 'supplements', // which section of the Daily tab is open
  setDailyView: dailyView => set({ dailyView }),

  saveStretches() { get().saveDoc('stretches/main', { items: get().stretches, experiments: get().stretchExps }); },
  saveStrWeek() { get().saveDoc('stretchweeks/' + get().weekKey(), get().strWeek); },
  saveSupp() { get().saveDoc('supplements/main', get().supp); },
  mutateStretches(fn) {
    if (get().blocked()) return false;
    const d = structuredClone({ items: get().stretches, experiments: get().stretchExps }); fn(d);
    set({ stretches: d.items, stretchExps: d.experiments }); get().saveStretches(); return true;
  },
  mutateStrWeek(fn) {
    if (get().blocked()) return false;
    const w = structuredClone(get().strWeek); fn(w); set({ strWeek: w }); get().saveStrWeek(); return true;
  },
  mutateSupp(fn) {
    if (get().blocked()) return false;
    const s = structuredClone(get().supp); fn(s); set({ supp: s }); get().saveSupp(); return true;
  },
  // Applies a saved stretches doc (from storage or an import).
  setStretchDoc(doc) { const d = normStretches(doc); set({ stretches: d.items, stretchExps: d.experiments }); },

  /* Check-offs. `day` is 0-6 within the viewed week (Sunday first). */
  setStretchDone(day, id, on) { get().mutateStrWeek(w => { if (on) w.done[doneKey(day, id)] = true; else delete w.done[doneKey(day, id)]; }); },
  moveStretchStep(id, dir) {
    const cur = get().stretches.find(x => x.id === id); const info = cur && stepInfo(cur); if (!cur || !info) return;
    const to = movedStep(cur, dir); if (to === info.step) return;
    get().mutateStretches(x => { const i = x.items.findIndex(y => y.id === id); if (i >= 0) { const { step: _s, ...rest } = x.items[i]; x.items[i] = { ...rest, ...stepFields(rest.steps, to) }; } });
  },
  // ADR 165: the old warm-up list (cfg.warmup) moves into the stretch list as the Warm-up group. The stretch list is saved first, then the old list is emptied, so a
  // stop between the two writes only repeats the first step, which adds nothing (items are matched by id). cfg.warmup stays a key: a device on an older app build
  // still adds to it, and a backup from before the move still carries it; the next run adopts those.
  drainWarmup() {
    const old = get().cfg.warmup; if (!Array.isArray(old) || !old.length) return false;
    // Ids moved before are never added again (a deleted item stays deleted when an older build resends the old list); this move's ids are remembered with the empty list in one write.
    const moved = get().cfg.warmupMoved ?? [];
    if (adoptWarmup(get().stretches, old, moved) && !get().mutateStretches(x => { x.items = adoptWarmup(x.items, old, moved) ?? x.items; })) return false;
    // Same rule as the config cleaner (`mergeWarmupMoved`), so what is recorded is what persists. If this write fails after the stretch write, the next run adds none (matched by id)
    // and records the ids then; a delete of the moved item in that narrow gap would bring it back once (accepted).
    return get().mutateCfg(c => { c.warmup = []; c.warmupMoved = mergeWarmupMoved(c.warmupMoved ?? [], old.map(w => w.id)); });
  },
  setStretchesDone(day, ids, on) { get().mutateStrWeek(w => ids.forEach(id => { if (on) w.done[doneKey(day, id)] = true; else delete w.done[doneKey(day, id)]; })); },

  // Skip (or un-skip) a whole day. Its ticks are kept, so undoing the skip brings them back.
  skipStretchDay(day, on) {
    if (get().mutateStrWeek(w => { if (on) w.skipped[day] = true; else delete w.skipped[day]; })) flag(on ? 'Day skipped' : 'Skip undone');
  },

  /* The library. Returns an error message, or null when saved. */
  saveStretch(d) {
    if (get().blocked()) return null;
    // A catalog stretch keeps its catalog id and name whatever else changes (ADR 026): the sheet shows no Name field for it.
    const cur = d.id ? get().stretches.find(x => x.id === d.id) : undefined;
    // A new stretch picked from the catalog in the sheet (ADR 036): it joins the list with its catalog id and name, and the rest from the sheet.
    const cat = !cur && d.cat ? d.cat : null;
    if (cat && (!isCatalogId(cat.id) || cat.id.length > 100)) return 'That catalog item can’t be added.';
    if (cat && get().stretches.some(x => x.catalogId === cat.id)) return 'Already in your stretches.';
    const n = (cat ? cat.name : d.n || '').trim().replace(/\s+/g, ' ').slice(0, 80);
    if (!n) return 'Give the stretch a name.';
    const url = (d.url || '').trim();
    if (!isVideoUrl(url)) return VIDEO_ERR;
    const stepErr = d.steps ? stepsError(d.steps) : null; if (stepErr) return stepErr;
    const typed = d.steps ? normSteps(d.steps) : undefined; // what is stored: names and links cleaned (fewer than two is no progression)
    const same = get().stretches.find(x => x.n.toLowerCase() === n.toLowerCase() && x.id !== d.id);
    if (same) return 'Another stretch already has that name.';
    const tier = (d.tier === 'secondary' ? 'secondary' : 'primary') as StretchTier; // Library only is retired: anything else is every day
    const days = tier === 'primary' ? normStretchDays(d.days) : undefined; // none or all seven is every day (no list)
    if (tier === 'primary' && d.days !== undefined) {
      if (d.days.some(x => !Number.isInteger(x) || x < 0 || x > 6)) return 'Days must be Sunday to Saturday.';
      if (!d.days.length) return 'Pick at least one day.';
    }
    const phase = d.phase === 'dynamic' || d.phase === 'static' ? d.phase : cur?.phase; // the form always sends one; an older caller keeps what the stretch had
    const exp = d.fromExp ? get().stretchExps.find(y => y.id === d.fromExp) : undefined; // saved from a Stretches to try card: it leaves that list
    const expAt = exp ? get().stretchExps.indexOf(exp) : -1;
    const group = (d.group || '').trim().slice(0, 40) || DEFAULT_GROUP; const note = (d.note || '').trim().slice(0, 200);
    let sid = '';
    if (!get().mutateStretches(x => {
      const item = { id: d.id || newStretchId(x.items, n), n: cur?.catalogId ? cur.n : n, group, tier, ...(phase ? { phase } : {}), ...(days ? { days } : {}), ...(url ? { url } : {}), ...(note ? { note } : {}), ...(cur?.catalogId || cat || (exp?.catalogId && !x.items.some(y => y.catalogId === exp.catalogId)) ? { catalogId: cur?.catalogId || cat?.id || exp!.catalogId } : {}), ...stepFields(d.steps === undefined ? cur?.steps : typed, d.steps === undefined ? cur?.step : d.step ?? cur?.step) };
      sid = item.id;
      const i = x.items.findIndex(y => y.id === item.id);
      if (i >= 0) x.items[i] = item; else x.items.push(item);
      if (exp) x.experiments = x.experiments.filter(y => y.id !== exp.id);
    })) return null;
    set({ modal: null }); flag('Stretch saved');
    if (exp) { // Undo takes the stretch off the board again, with the ticks it got in the week on screen, and puts the card back
      const wk = get().weekKey();
      get().noteRemoved('stretchexps', `${exp.n} from Stretches to try`, () => {
        if (get().stretchExps.some(y => y.id === exp.id) || !get().mutateStretches(x => { x.items = x.items.filter(y => y.id !== sid); x.experiments.splice(Math.min(expAt, x.experiments.length), 0, exp); })) return false;
        if (get().weekKey() === wk) get().mutateStrWeek(w => { w.done = withoutStretch(w, sid).done; });
        return true;
      });
    }
    return null;
  },
  // Takes its check-offs out of the week on screen; other weeks keep theirs, which no longer match anything.
  // Undo puts it back where it was, with its ticks in that week if it is still the one on screen.
  deleteStretch(id) {
    const i = get().stretches.findIndex(y => y.id === id); if (i < 0) return;
    const item = get().stretches[i]; const wk = get().weekKey();
    const ticks = Object.keys(get().strWeek.done).filter(k => k.slice(2) === id);
    if (!get().mutateStretches(x => { x.items = x.items.filter(y => y.id !== id); })) return;
    get().mutateStrWeek(w => { w.done = withoutStretch(w, id).done; });
    set({ modal: null });
    get().noteRemoved('stretches', item.n, () => {
      if (get().stretches.some(y => y.id === id) || !get().mutateStretches(x => { x.items.splice(Math.min(i, x.items.length), 0, item); })) return false;
      if (ticks.length && get().weekKey() === wk) get().mutateStrWeek(w => { ticks.forEach(k => { w.done[k] = true; }); });
      return true;
    });
  },
  // Move a stretch up or down among the stretches it sits with on the board (same tier and group, a day in common); `moveStretchIn` is the rule.
  moveStretch(id, dir) {
    get().mutateStretches(x => { x.items = moveStretchIn(x.items, id, dir); });
  },

  // Send a stretch to the other phase (Pre-workout or Post-workout). Writes `phase` explicitly, the one place besides the form that does; nothing else about it changes.
  setStretchPhase(id, phase) {
    if (phase !== 'dynamic' && phase !== 'static') return;
    const cur = get().stretches.find(y => y.id === id); if (!cur || cur.phase === phase) return;
    get().mutateStretches(x => { const it = x.items.find(y => y.id === id); if (it) it.phase = phase; });
  },

  /* Experiments: stretches to try, added to one day of the viewed week. */
  saveStretchExp(d) {
    if (get().blocked()) return null;
    const n = (d.n || '').trim().replace(/\s+/g, ' ').slice(0, 80);
    if (!n) return 'Give the stretch a name.';
    const url = (d.url || '').trim();
    if (!isVideoUrl(url)) return VIDEO_ERR;
    const note = (d.note || '').trim().slice(0, 200); const group = (d.group || '').trim().slice(0, 40);
    const same = (y: { n: string }) => y.n.toLowerCase() === n.toLowerCase();
    if (get().stretchExps.some(y => same(y) && y.id !== d.id)) return 'That stretch is already on the Stretches to try list.';
    const prev = d.id ? get().stretchExps.find(y => y.id === d.id) : null; // an entry saved before its name was a stretch can still be edited
    if ((!prev || !same(prev)) && get().stretches.some(same)) return 'You already have that stretch. Add it to a day from the list.';
    get().mutateStretches(x => {
      const item = { id: d.id || uid('SE'), n, ...(url ? { url } : {}), ...(note ? { note } : {}), ...(group ? { group } : {}) };
      const i = x.experiments.findIndex(y => y.id === item.id);
      if (i >= 0) x.experiments[i] = item; else x.experiments.push(item);
    });
    set({ modal: null }); flag('Saved'); return null;
  },
  deleteStretchExp(id) {
    const i = get().stretchExps.findIndex(y => y.id === id); if (i < 0) return;
    const e = get().stretchExps[i];
    if (!get().mutateStretches(x => { x.experiments = x.experiments.filter(y => y.id !== id); })) return;
    get().noteRemoved('stretchexps', e.n, () => !get().stretchExps.some(y => y.id === id) && get().mutateStretches(x => { x.experiments.splice(Math.min(i, x.experiments.length), 0, e); }));
  },
  // Add an experiment to a day of the viewed week: a card for that day only.
  addStretchToDay(expId, day) {
    const e = get().stretchExps.find(x => x.id === expId); if (!e || !(day >= 0 && day < STRETCH_DAYS)) return false;
    const ok = get().mutateStrWeek(w => { w.extra.push({ id: uid('SX'), day, n: e.n, ...(e.url ? { url: e.url } : {}), ...(e.note ? { note: e.note } : {}) }); });
    if (ok) flag(`Added ${e.n}`);
    return ok;
  },
  // Undo puts it back with its tick, in the same week (the notice belongs to that week and day).
  removeStretchExtra(id) {
    const w0 = get().strWeek; const i = w0.extra.findIndex(x => x.id === id); if (i < 0) return;
    const x0 = w0.extra[i]; const wk = get().weekKey(); const ticks = Object.keys(w0.done).filter(k => k.slice(2) === id);
    if (!get().mutateStrWeek(w => { w.extra = w.extra.filter(x => x.id !== id); Object.keys(w.done).forEach(k => { if (k.slice(2) === id) delete w.done[k]; }); })) return;
    get().noteRemoved(`sday:${wk}:${x0.day}`, `${x0.n} from ${DAY_NAMES[x0.day]}`, () => get().weekKey() === wk && !get().strWeek.extra.some(x => x.id === id) && get().mutateStrWeek(w => {
      w.extra.splice(Math.min(i, w.extra.length), 0, x0); ticks.forEach(k => { w.done[k] = true; });
    }));
  },

  /* Supplement library and schedule: Morning, Noon, Night. The same list every day; ticks are kept per date. */
  // From the Supplements tab: a new supplement straight into a section.
  // `opts` (brief supplement-label-scan): amounts, serving size and brand read from a bottle's label, cleaned like any typed rows; left out, it is added exactly as before.
  addSupplement(slot, name, dose, opts = {}) {
    if (!SLOTS.some(([k]) => k === slot)) return false;
    const n = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 60); if (!n) { flag('Give the supplement a name'); return false; }
    const dz = String(dose || '').trim().slice(0, 40);
    const brand = String(opts.brand || '').trim().replace(/\s+/g, ' ').slice(0, 60);
    const nutrients = nutrientsOf(opts.nutrients), ingredients = ingredientsOf(opts.ingredients), serving = opts.serving ? normSupplementItem({ id: 'x', n: 'x', serving: opts.serving })?.serving : undefined;
    return get().mutateSupp(s => { s.items.push({ id: newSupplementId(s.items, n), n, slot, ...(dz ? { dose: dz } : {}), ...(brand ? { brand } : {}), ...(serving ? { serving } : {}), ...(nutrients.length ? { nutrients } : {}), ...(ingredients.length ? { ingredients } : {}) }); });
  },
  // Takes it off the schedule (slot ''), or puts a library one into a section. It stays in the library either way.
  // `dose`, when typed (the Supplements tab's add form), replaces the saved one.
  setSupplementSlot(id, slot, dose) {
    const dz = String(dose || '').trim().slice(0, 40);
    return get().mutateSupp(s => { const x = s.items.find(i => i.id === id); if (x && (slot === '' || SLOTS.some(([k]) => k === slot))) { x.slot = slot; if (dz) x.dose = dz; } });
  },
  // Another instance of the same supplement (taken twice a day): its own id, section, dose and ticks; the name, brand, catalog id and note
  // are copied. It sits right after the one it copies.
  addSupplementInstance(id, slot, dose) {
    const src = get().supp.items.find(x => x.id === id);
    if (get().blocked() || !SLOTS.some(([k]) => k === slot) || !src) return false;
    if (get().supp.items.some(x => x.slot === slot && sameSupplement(x, src.n, src.brand))) return false; // already in that section
    const dz = String(dose || '').trim().slice(0, 40);
    return get().mutateSupp(s => {
      const i = s.items.findIndex(x => x.id === id);
      const { dose: d0, ...rest } = s.items[i];
      const nd = dz || d0;
      const copy = { ...rest, id: newSupplementId(s.items, rest.n), slot, ...(nd ? { dose: nd } : {}) };
      delete copy.portion; // a new intake starts at one serving: you choose its amount
      s.items.splice(i + 1, 0, copy);
    });
  },
  // Save from the sheet's time chips (brief supplement-split-times): the product of `id` ends up at `times`, each with its own amount. `planTimes` says what
  // changes: new entries are copies (like addSupplementInstance), a time turned off is removed with its Undo notice. `dose` is written to every time; left out (undefined), the doses stay as they are (the merged list's chips, brief supplement-merged-list).
  saveSupplementTimes(id, times, dose) {
    if (get().blocked()) return false;
    const plan = planTimes(get().supp.items, id, times); if (!plan) return false;
    const dz = String(dose || '').trim().slice(0, 40);
    const cur = get().supp.items.find(x => x.id === id)!;
    if (!get().mutateSupp(s => {
      const put = (x: SupplementItem, portion: number) => { const p = normPortion(portion); if (p) x.portion = p; else delete x.portion; };
      for (const m of plan.move) { const x = s.items.find(i => i.id === m.id); if (x) { x.slot = m.slot; put(x, m.portion); } }
      for (const a of plan.add) {
        const i = s.items.findIndex(x => x.id === a.from); if (i < 0) continue;
        const copy: SupplementItem = { ...s.items[i], id: newSupplementId(s.items, s.items[i].n), slot: a.slot }; put(copy, a.portion);
        s.items.splice(i + 1, 0, copy);
      }
      for (const m of plan.set) { const x = s.items.find(i => i.id === m.id); if (x) put(x, m.portion); }
      if (dose !== undefined) for (const x of s.items) if (x.slot && sameSupplement(x, cur.n, cur.brand) && !plan.remove.includes(x.id)) { if (dz) x.dose = dz; else delete x.dose; }
    })) return false;
    for (const rid of plan.remove) get().removeSupplement(rid);
    return true;
  },
  // Undo puts it back in that section, if it has not been scheduled somewhere since.
  removeSupplement(id) {
    const x0 = get().supp.items.find(x => x.id === id); if (!x0 || !x0.slot) return false;
    const slot = x0.slot;
    // An extra instance (the same supplement is also scheduled elsewhere) is deleted, not kept as a second library entry; Undo puts it back with its ticks.
    const i = get().supp.items.findIndex(x => x.id === id);
    if (get().supp.items.some(x => x.id !== id && x.slot && sameSupplement(x, x0.n, x0.brand))) {
      const days = Object.keys(get().supp.taken).filter(d => get().supp.taken[d][id]);
      if (!get().mutateSupp(s => {
        s.items = s.items.filter(x => x.id !== id);
        Object.keys(s.taken).forEach(d => { delete s.taken[d][id]; if (!Object.keys(s.taken[d]).length) delete s.taken[d]; });
      })) return false;
      get().noteRemoved('suppslot:' + slot, `${x0.n} from ${SLOTS.find(([k]) => k === slot)?.[1] || slot}`, () => !get().supp.items.some(x => x.id === id) && get().mutateSupp(s => {
        s.items.splice(Math.min(i, s.items.length), 0, x0);
        days.forEach(d => { s.taken[d] = { ...(s.taken[d] || {}), [id]: true }; });
      }));
      return true;
    }
    if (!get().setSupplementSlot(id, '')) return false;
    get().noteRemoved('suppslot:' + slot, `${x0.n} from ${SLOTS.find(([k]) => k === slot)?.[1] || slot}`, () => get().supp.items.find(x => x.id === id)?.slot === '' && get().setSupplementSlot(id, slot));
    return true;
  },
  // A catalog supplement joins the library as a snapshot (ADR 026, 029): name (cut to 60 characters) and brand, kept as Library only until
  // you schedule it, with your own dose. Never a dose from the catalog. From the Supplements tab (ADR 036) it goes straight into that
  // section (`slot`) with the dose typed there.
  addCatalogSupplement(c, opts = {}) {
    if (get().blocked()) return null;
    const full = c.name.trim().replace(/\s+/g, ' ');
    const n = full.length > 60 ? `${full.slice(0, 59).trimEnd()}…` : full;
    const brand = (c.brand || '').trim().replace(/\s+/g, ' ').slice(0, 60);
    if (!n || !isCatalogId(c.id)) return 'That catalog item can’t be added.';
    const items = get().supp.items;
    if (items.some(x => x.catalogId === c.id)) return 'Already in your supplements.';
    if (items.some(x => sameSupplement(x, n, brand))) return `You already have ${brand ? `${n} from ${brand}` : n}.`;
    const slot = opts.slot && SLOTS.some(([k]) => k === opts.slot) ? opts.slot : ''; const dz = String(opts.dose || '').trim().slice(0, 40);
    // The label's amounts (brief supplement-label-amounts) are cleaned like any typed rows and become the supplement's own (ADR 026); none given adds it exactly as before.
    const nutrients = nutrientsOf(opts.nutrients), ingredients = ingredientsOf(opts.ingredients), serving = opts.serving ? normSupplementItem({ id: 'x', n: 'x', serving: opts.serving })?.serving : undefined;
    if (!get().mutateSupp(s => { s.items.push({ id: newSupplementId(s.items, n), n, slot, ...(dz ? { dose: dz } : {}), ...(brand ? { brand } : {}), catalogId: c.id, ...(serving ? { serving } : {}), ...(nutrients.length ? { nutrients } : {}), ...(ingredients.length ? { ingredients } : {}) }); })) return null;
    flag(`Added ${n}`); return null;
  },
  // From the library sheet. Returns an error message, or null when saved. A catalog supplement keeps its name, brand and catalog id
  // (ADR 026): the sheet shows no Name field for it. Two supplements may share a name and brand only as instances of the same one
  // (addSupplementInstance), each with its own section and dose (taken twice a day).
  saveSupplement(d) {
    if (get().blocked()) return null;
    const cur = d.id ? get().supp.items.find(x => x.id === d.id) : undefined;
    const n = cur?.catalogId ? cur.n : String(d.n || '').trim().replace(/\s+/g, ' ').slice(0, 60);
    if (!n) return 'Give the supplement a name.';
    // A new supplement, or a rename, may not copy another's name; saving an instance as it is (its dose, section or note) is fine.
    if ((!cur || !sameSupplement(cur, n, cur.brand)) && get().supp.items.some(x => sameSupplement(x, n, cur?.brand) && x.id !== d.id)) return 'You already have that supplement. To take it more than once a day, add it to another section on the Supplements tab.';
    const slot = (SLOTS.some(([k]) => k === d.slot) ? d.slot : '') as SupplementSlot;
    const dose = String(d.dose || '').trim().slice(0, 40); const note = String(d.note || '').trim().slice(0, 200);
    const nutrients = d.nutrients === undefined ? cur?.nutrients || [] : nutrientsOf(d.nutrients);
    const ingredients = d.ingredients === undefined ? cur?.ingredients || [] : ingredientsOf(d.ingredients);
    const serving = d.serving === undefined ? cur?.serving : normSupplementItem({ id: 'x', n: 'x', serving: d.serving })?.serving; // one serving size per product; the same cleaner as a synced item
    const portion = d.portion === undefined ? cur?.portion : normPortion(d.portion);
    get().mutateSupp(s => {
      const item = { id: d.id || newSupplementId(s.items, n), n, slot, ...(dose ? { dose } : {}), ...(note ? { note } : {}), ...(cur?.catalogId ? { ...(cur.brand ? { brand: cur.brand } : {}), catalogId: cur.catalogId } : {}),
        ...(serving ? { serving } : {}), ...(nutrients.length ? { nutrients } : {}), ...(ingredients.length ? { ingredients } : {}), ...(portion ? { portion } : {}) }; // the form sends the rows it shows; a caller that sends none keeps what the item has
      const i = s.items.findIndex(x => x.id === item.id);
      if (i >= 0) s.items[i] = item; else s.items.push(item);
      // The same product in other sections shares its name, one set of nutrient rows and one serving size (what the label says); the portion and the section stay each one's own.
      if (cur) for (const x of s.items) {
        if (x.id === item.id || !sameSupplement(x, cur.n, cur.brand)) continue;
        x.n = n; // a rename reaches every time of the product: the sheet shows them as one supplement, and Save groups them by name
        if (d.nutrients !== undefined) { if (nutrients.length) x.nutrients = nutrients.map(r => ({ ...r })); else delete x.nutrients; }
        if (d.ingredients !== undefined) { if (ingredients.length) x.ingredients = ingredients.map(r => ({ ...r })); else delete x.ingredients; }
        if (d.serving !== undefined) { if (serving) x.serving = { ...serving }; else delete x.serving; }
      }
    });
    set({ modal: null }); flag('Supplement saved'); return null;
  },
  // Your own daily target or cap for one active ingredient (brief supplement-active-ingredients): per name, all supplements. `null` removes it. The limit is the person's own number, so removing an ingredient row elsewhere keeps it.
  setIngredientLimit(name, limit) {
    const key = ingredientKey(name); if (!key) return 'Name the ingredient.';
    if (get().blocked()) return 'Try again in a moment.';
    if (limit === null) { get().mutateCfg(c => { if (c.ingredientLimits) { delete c.ingredientLimits[key]; if (!Object.keys(c.ingredientLimits).length) delete c.ingredientLimits; } }); flag('Limit removed'); return null; }
    const ok = checkLimit(limit.kind, limit.amount, limit.unit);
    if ('error' in ok) return ok.error;
    if (!get().cfg.ingredientLimits?.[key] && Object.keys(get().cfg.ingredientLimits || {}).length >= MAX_INGREDIENT_LIMITS) return 'You have set as many limits as fit. Remove one first.';
    if (!get().mutateCfg(c => { c.ingredientLimits = { ...(c.ingredientLimits || {}), [key]: { ...ok.limit, name: ingredientName(name) } }; })) return 'Try again in a moment.';
    flag('Limit saved'); return null;
  },
  // Undo puts it back where it was, with every day it was ticked.
  deleteSupplement(id) {
    const i = get().supp.items.findIndex(x => x.id === id); if (i < 0) return;
    const item = get().supp.items[i];
    const days = Object.keys(get().supp.taken).filter(d => get().supp.taken[d][id]);
    if (!get().mutateSupp(s => {
      s.items = s.items.filter(x => x.id !== id);
      Object.keys(s.taken).forEach(d => { delete s.taken[d][id]; if (!Object.keys(s.taken[d]).length) delete s.taken[d]; });
    })) return;
    set({ modal: null });
    get().noteRemoved('supplements', item.n, () => !get().supp.items.some(x => x.id === id) && get().mutateSupp(s => {
      s.items.splice(Math.min(i, s.items.length), 0, item);
      days.forEach(d => { s.taken[d] = { ...(s.taken[d] || {}), [id]: true }; });
    }));
  },
  // Move up or down among the ones in the same section (or the same library-only group).
  moveSupplement(id, dir) {
    get().mutateSupp(s => {
      const i = s.items.findIndex(x => x.id === id); if (i < 0) return;
      let j = i + dir; while (j >= 0 && j < s.items.length && s.items[j].slot !== s.items[i].slot) j += dir;
      if (j < 0 || j >= s.items.length) return;
      [s.items[i], s.items[j]] = [s.items[j], s.items[i]];
    });
  },
  setSupplementTaken(date, id, on) {
    return get().mutateSupp(s => {
      const t = { ...(s.taken[date] || {}) }; if (on) t[id] = true; else delete t[id];
      if (Object.keys(t).length) s.taken[date] = t; else delete s.taken[date];
    });
  },

  /* Water. `date` is 'YYYY-MM-DD'; each drink is kept on its own so the last one can be taken back. */
  addWater(date, oz) {
    const n = Number(oz); if (!validOz(n)) { flag('Enter ounces, up to 200'); return false; }
    const ok = get().mutateSupp(s => { s.water[date] = [...(s.water[date] || []), r1(n)]; });
    if (ok) trackWaterToday('drink', date);
    return ok;
  },
  removeWater(date, i) {
    const oz = (get().supp.water[date] || [])[i]; if (oz == null) return false;
    if (!get().mutateSupp(s => { const l = [...(s.water[date] || [])]; l.splice(i, 1); if (l.length) s.water[date] = l; else delete s.water[date]; })) return false;
    // Drinks have no ids: Undo only while the day's list is as the removal left it, so a drink added again by hand is not doubled.
    const left = (get().supp.water[date] || []).join();
    get().noteRemoved('water:' + date, `${fmtOz(oz)} oz of water`, () => {
      if ((get().supp.water[date] || []).join() !== left) return false;
      const ok = get().mutateSupp(s => { const l = [...(s.water[date] || [])]; l.splice(Math.min(i, l.length), 0, oz); s.water[date] = l; });
      if (ok) trackWaterToday('change', date);
      return ok;
    });
    trackWaterToday('change', date);
    return true;
  },
  setWaterGoal(raw) {
    const n = Number(raw); if (!validGoal(n)) { flag('Enter a daily goal between 8 and 500 oz'); return false; }
    const ok = get().mutateSupp(s => { s.waterGoal = r1(n); s.waterMode = 'fixed'; });
    if (ok) trackWaterToday('change');
    return ok;
  },
  // Extra water for a hot day or for training minutes. Clears the day's entry when both are off.
  setWaterBoost(date, patch) {
    if (patch.mins !== undefined && patch.mins !== '') {
      const m = Number(patch.mins); if (!Number.isFinite(m) || m < 0 || m > MAX_TRAIN_MIN) { flag(`Enter training minutes, up to ${MAX_TRAIN_MIN}`); return false; }
    }
    const ok = get().mutateSupp(s => {
      const b = { ...((s.boost || {})[date] || {}) }; s.boost = { ...(s.boost || {}) };
      if (patch.hot !== undefined) { if (patch.hot) b.hot = true; else delete b.hot; }
      if (patch.mins !== undefined) { const m = Math.round(Number(patch.mins)); if (m > 0) b.mins = m; else delete b.mins; }
      if (Object.keys(b).length) s.boost[date] = b; else delete s.boost[date];
    });
    if (ok) trackWaterToday('change', date);
    return ok;
  },
  setWaterByWeight() { const ok = get().mutateSupp(s => { s.waterMode = 'weight'; }); if (ok) trackWaterToday('change'); return ok; },
  };
};
