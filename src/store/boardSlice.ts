import { trackNudge } from '../lib/dayNudge.js';
import { exInfo } from '../lib/data.js';
import { applySplits, joinMoveState, joinRules, moveRules, repointEntries, type SlotRule } from '../lib/boardSplit.js';
import { applyWeekPatch, splitWeekState } from '../lib/programMove.js';
import { weekStartOf, ymd } from '../shared/dates.js';
import { nowStamp } from '../shared/validate.js';
import { autoLogs, phaseOf, clearForSkip, colOf, currentLayout, dayAt, defaultLogDate, injuryPreventionOn, isPaired, isSkipped, itemKey2, moveClashes, setCardDone, setItemDone, setItemSkipped, weekOfEntry } from '../lib/logic.js';
import type { FlatSlot, Logs, SplitCard } from '../types.ts';
import type { BoardSlice, Flag, StoreGet, StoreSet } from './types.ts';

// The week's entries follow a card's new ids (lib/boardSplit.ts repointEntries), so unticking a moved exercise still finds what its tick logged.
function repoint(set: StoreSet, get: StoreGet, rules: SlotRule[]) {
  if (get().uncheckNote) set({ uncheckNote: null }); // its saved entries carry the old card ids
  const changed = repointEntries(get().logs, weekOfEntry, get().weekKey(), rules, nowStamp);
  const ids = Object.keys(changed); if (!ids.length) return;
  set(state => ({ logs: { ...state.logs, ...changed } })); ids.forEach(id => get().saveLog(id));
}

// Ticking, skipping and moving cards on the board.
export const boardSlice = (set: StoreSet, get: StoreGet, flag: Flag): BoardSlice => ({
  // A change to check-offs from the board: exercises that became done log their planned numbers,
  // and ones that were unchecked (or skipped) lose that entry.
  // `removeLogged`: unticking a box also removes the entries you logged yourself for that card this week.
  // A box that was unticked leaves an Undo notice (`label` names what was unticked).
  mutateChecks(fn, { removeLogged = false, label = '' } = {}) {
    return get().transact(() => {
      const slots = get().activeSlots(); const before = get().week; const logs = get().logs;
      if (!get().mutateWeek(fn)) return false;
      const changed = autoLogs(get().cfg, logs, slots, before, get().week, get().weekKey(), defaultLogDate(get().weekStart), { removeLogged });
      if (Object.keys(changed).length) {
        set(state => ({ logs: { ...state.logs, ...changed } }));
        Object.keys(changed).forEach(id => get().saveLog(id));
      }
      // Entries you logged yourself that this removed, kept so the uncheck can be undone.
      const entries: Logs = {}; let gone = 0;
      Object.keys(changed).forEach(id => {
        const kept = new Set(changed[id].map(e => JSON.stringify(e)));
        const lost = (logs[id] || []).filter(e => !e.auto && !kept.has(JSON.stringify(e)));
        if (lost.length) { entries[id] = lost; gone += lost.length; }
      });
      const done: Record<string, boolean> = {}; const after = get().week.done || {};
      new Set([...Object.keys(before.done || {}), ...Object.keys(after)]).forEach(k => { if (!!(before.done || {})[k] !== !!after[k]) done[k] = !!(before.done || {})[k]; });
      // A superset's per-exercise ticks fold into the card's own tick when its last half is ticked: that is not an uncheck.
      const stillDone = (k: string) => !!after[k] || (k.includes('#') && !!after[k.split('#')[0]]);
      const unticked = Object.entries(done).some(([k, was]) => was && !stillDone(k));
      if (get().weekKey() === ymd(weekStartOf(new Date()))) trackNudge(before, get().week, get().boardSlots()); // cardio rows are not a day's to-do; only this week's days are worth a nudge
      if (removeLogged && unticked) {
        const text = `Unchecked${label ? ' ' + label : ''}${gone ? ` · removed ${gone} logged ${gone === 1 ? 'entry' : 'entries'}` : ''}.`;
        set({ uncheckNote: { week: get().weekKey(), text, entries, done } });
      } else if (get().uncheckNote) set({ uncheckNote: null }); // any other check-off change replaces the old notice
      return true;
    }, false);
  },
  // Put back what the last uncheck removed: the entries, and the ticks.
  undoUncheck() {
    const n = get().uncheckNote; if (!n || n.week !== get().weekKey() || get().blocked()) return;
    set({ uncheckNote: null });
    const logs = { ...get().logs };
    Object.entries(n.entries).forEach(([id, lost]) => {
      const have = new Set((logs[id] || []).map(e => JSON.stringify(e)));
      logs[id] = [...(logs[id] || []), ...lost.filter(e => !have.has(JSON.stringify(e)))].sort((a, b) => a.d.localeCompare(b.d)); // sort-ok: ISO date strings
    });
    set({ logs }); Object.keys(n.entries).forEach(id => get().saveLog(id));
    // Ticking again through the check-off path, so a card without logged numbers gets its check-off entry back too.
    get().mutateChecks(w => { w.done = w.done || {}; Object.entries(n.done).forEach(([k, on]) => { if (on) w.done[k] = true; else delete w.done[k]; }); });
    flag('Put back');
  },
  dismissUncheck: () => set({ uncheckNote: null }),
  checkCard(slotId, on) { const s = get().slotById(slotId); if (s) get().mutateChecks(w => setCardDone(w, s, on), { removeLogged: true, label: s.items.map(it => exInfo(get().cfg, it.ex).n).join(' → ') }); },
  checkItem(slotId, idx, on) { const s = get().slotById(slotId); if (s) get().mutateChecks(w => setItemDone(w, s, idx, on), { removeLogged: true, label: exInfo(get().cfg, s.items[idx].ex).n }); },
  checkDay(day, on) {
    const slots = get().boardSlots();
    get().mutateChecks(w => currentLayout(w, slots)[day].forEach(s => { if (!isSkipped(s, w)) setCardDone(w, s, on); }), { removeLogged: true, label: `Day ${day}` });
  },
  skipCard(slotId) {
    const s = get().slotById(slotId); let skipped = false; let cleared: string[] = [];
    const ok = get().mutateChecks(w => {
      w.skipped = w.skipped || {};
      if (s && isSkipped(s, w)) { delete w.skipped[slotId]; if (isSkipped(s, w)) s.items.forEach((_, i) => delete w.skipped[itemKey2(s, i)]); } // back; if every exercise was skipped on its own, those go too
      else {
        w.skipped[slotId] = true; skipped = true; const had = Object.keys(w.done || {});
        if (s) clearForSkip(w, s); else delete w.done[slotId];
        cleared = had.filter(k => !(w.done || {})[k]);
      }
    });
    if (!ok) return;
    const label = s ? s.items.map(it => exInfo(get().cfg, it.ex).n).join(s.type === 'either' ? ' or ' : ' → ') : '';
    const keep = get().skipNote; // un-skipping a different card leaves this card's notice alone
    set({ skipNote: skipped ? { week: get().weekKey(), slotId, text: `Skipped${label ? ' ' + label : ''} for this week.`, done: cleared } : keep && keep.slotId !== slotId ? keep : null });
    if (!skipped) flag('Skip undone'); // skipping shows its own notice with Undo, so no second line saying the same
  },
  skipItem(slotId, idx) {
    const s = get().slotById(slotId); if (!s || !isPaired(s)) return;
    const key = itemKey2(s, idx); let skipped = false;
    let cleared: string[] = [];
    const ok = get().mutateChecks(w => { skipped = !(w.skipped || {})[key]; const had = Object.keys(w.done || {}); setItemSkipped(w, s, idx, skipped); cleared = had.filter(k => !(w.done || {})[k]); }, { removeLogged: true, label: exInfo(get().cfg, s.items[idx].ex).n });
    if (!ok) return;
    const name = exInfo(get().cfg, s.items[idx].ex).n;
    const keep = get().skipNote;
    set({ skipNote: skipped ? { week: get().weekKey(), slotId, key, text: `Skipped ${name} for this week.`, done: cleared } : keep && keep.key !== key ? keep : null });
    if (!skipped) flag('Skip undone');
  },
  // Un-skip the last skipped card and put back the ticks the skip cleared (and with them their check-off entries).
  undoSkip() {
    const n = get().skipNote; if (!n || n.week !== get().weekKey() || get().blocked()) return;
    set({ skipNote: null });
    const key = n.key ?? n.slotId;
    if (!(get().week.skipped || {})[key]) return; // already back
    if (get().mutateChecks(w => { delete w.skipped[key]; w.done = w.done || {}; n.done.forEach(k => { w.done[k] = true; }); })) flag('Skip undone');
  },
  dismissSkip: () => set({ skipNote: null }),
  // Yesterday's leftovers: skip or move a batch of cards at once.
  skipCards(ids) {
    const ok = get().mutateChecks(w => ids.forEach(id => { const s = get().slotById(id); w.skipped[id] = true; if (s) clearForSkip(w, s); }));
    if (ok) { set({ skipNote: null }); flag(`Skipped ${ids.length} for this week`); } // a batch skip replaces any single-card notice (its saved ticks would be stale)
  },
  moveCards(ids, day) {
    const week0 = get().week; const pd = dayAt(week0, day);
    if (pd == null) { flag('That is your rest day'); return; }
    const cards = ids.map(id => get().slotById(id)).filter((s): s is FlatSlot => !!s); if (!cards.length) return;
    const batch = Object.fromEntries(cards.map(s => [s.id, week0.moved[s.id] ?? null])); // what undo puts back
    if (!get().mutateWeek(w => cards.forEach(s => { if (pd === s.day) delete w.moved[s.id]; else w.moved[s.id] = pd; }))) return;
    const { cfg, week } = get(); const slots = get().activeSlots();
    const lines = [...new Set(cards.flatMap(s => moveClashes(cfg, week, slots, s, day)))];
    const fromShown = colOf(week0, week0.moved[cards[0].id] || cards[0].day);
    const warn = lines.length > 0 && injuryPreventionOn(cfg);
    set({ moveNote: warn ? { batch, fromShown, to: day, week: get().weekKey(), lines } : null });
    if (!warn) flag(`Moved ${cards.length} to Day ${day}`); // a heads-up is its own notice
  },
  // One exercise of a superset card to another day, for this week only. The card is shown without it under a new id, the exercise is a plain card of
  // its own, and this week's ticks, skips and phases follow them (lib/boardSplit.ts). Undo (or Put back on the moved card) takes it out of week.split.
  moveSupersetItem(slotId, idx, day) {
    const s = get().slotById(slotId); if (!s || s.type !== 'superset' || s.items.length < 2 || !s.items[idx]) return false;
    const week0 = get().week; const wk = get().weekKey(); const pd = dayAt(week0, day); const cfg = get().cfg;
    const name = exInfo(cfg, s.items[idx].ex).n;
    if (pd == null) { flag('That is your rest day'); return false; }
    if (colOf(week0, week0.moved[s.id] || s.day) === day) { flag(`${name} is already on Day ${day}`); return false; }
    const sfx = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    const movedId = `S-${sfx}m`; const restId = `S-${sfx}r`;
    const st = splitWeekState(week0, s.id, s.items.length, idx, movedId, { restId, phase: j => phaseOf(cfg, week0, s, j) });
    const entry = { id: movedId, from: s.id, rest: restId, k: idx, day: pd, item: structuredClone(s.items[idx]) as SplitCard['item'] };
    if (!applySplits([s], [entry]).some(x => x.id === movedId)) { flag(`${name} cannot be moved on its own`); return false; } // the item must be one the week can show
    const ok = get().transact(() => get().mutateWeek(w => {
      w.split = [...(w.split || []), entry]; applyWeekPatch(w, st.patch);
      if (w.moved[s.id]) w.moved[restId] = w.moved[s.id]; // the rest of the card stays where it was
    }) && (repoint(set, get, s.items.filter(it => it.ex === s.items[idx].ex).length > 1 ? [{ from: s.id, to: restId }] : moveRules(s.id, movedId, restId, s.items[idx].ex)) /* the same exercise twice on a card cannot be told apart: its entries stay with the rest */, true), false);
    if (!ok) return false;
    set({ moveNote: null });
    get().noteRemoved('board:' + wk, `${name} to Day ${day} for this week`, () => {
      if (get().weekKey() !== wk || !(get().week.split || []).some(x => x.id === movedId)) { flag('Could not put it back'); return false; }
      return get().unmoveSupersetItem(movedId);
    });
    flag(`Moved ${name} to Day ${day}`);
    return true;
  },
  // Put a moved exercise back in its superset (Undo in the notice, or Put back on the moved card, which stays possible after later moves). A move made
  // from the cards of this one goes back first. What was ticked or skipped on the new cards goes back onto the card (lib/boardSplit.ts).
  unmoveSupersetItem(movedId) {
    const list = get().week.split || [];
    if (!list.some(x => x.id === movedId)) { flag('Could not put it back'); return false; }
    const gone = new Set([movedId]);
    for (let grew = true; grew;) { grew = false; for (const x of list) if (!gone.has(x.id) && list.some(y => gone.has(y.id) && y.rest === x.from)) { gone.add(x.id); grew = true; } }
    const todo = list.filter(x => gone.has(x.id)); const order: SplitCard[] = [];
    while (todo.length) { const i = todo.findIndex(x => !todo.some(y => y.from === x.rest)); order.push(...todo.splice(i < 0 ? 0 : i, 1)); }
    // how many exercises the card each move came from had: the card left behind now, or the one a later move took it from
    const count = (e: SplitCard): number => { const cur = get().slotById(e.rest); const next = list.find(y => y.from === e.rest); return (cur ? cur.items.length : next ? count(next) : e.k + 1) + 1; };
    const counts = new Map(order.map(e => [e.id, count(e)] as const));
    return get().transact(() => get().mutateWeek(w => {
      order.forEach(e => { applyWeekPatch(w, joinMoveState(w, e, counts.get(e.id)!)); delete w.moved[e.rest]; delete w.moved[e.id]; });
      w.split = (w.split || []).filter(y => !gone.has(y.id)); if (!w.split.length) delete w.split;
    }) && (order.forEach(e => repoint(set, get, joinRules(e))), true), false);
  },
});
