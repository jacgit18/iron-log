import { useEffect, useMemo, useRef, useState } from 'react';
import { addOnSeed, addedText, changedSince, nameFollowsFoods } from '../../lib/addOn.js';
import { ateDayError, fmtNum, roomOn } from '../../lib/dietLog.js';
import type { Say } from '../../lib/eatenStep.js';
import { amountText } from '../../lib/foodUnit.js';
import { leaveSheet } from '../../lib/backNav.js';
import { entryChanged, replacesText, withMealOf } from '../../lib/goesWithCombine.js';
import { MAX_PLATE_NAME, MAX_PLATE_PARTS, defaultName, hasLine, isMeal, lineFromFood, linesFromParts, loggedPlate, macroText, partOf, plateChoices, plateEntry, platePatch, plateProblem, plateToRecipe, plateTotal, sameParts, stepLine, type PlateChoice, type PlateLine } from '../../lib/plateTotals.js';
import { shortDay } from '../../lib/nutritionBoard.js';
import { stampMeal } from '../../lib/stampMeal.js';
import { SLOT_LABEL } from '../../lib/weekBoard.js';
import { PLAN_SLOTS } from '../../shared/diet.js';
import { ymd } from '../../shared/dates.js';
import { useAppStore } from '../../store/useAppStore.js';
import { useToday } from '../../store/useToday.js';
import Icon from '../Icon.jsx';
import PortionStepper from '../PortionStepper.js';
import Sheet from '../Sheet.js';
import { navigate } from '../useRoute.js';
import './PlateSheet.css';

// Combine foods (brief meal-composer): pick saved foods, set an amount for each with Less and More, see one live total, then log one entry that keeps its parts or save the combination as a Recipes meal.
// `modal.day` and `modal.meal` are where Log goes (the day and meal the Add food sheet was opened from); `modal.id` reopens a combined entry (Edit on its row); `modal.onMsg` is the board's status line.
// Nothing here knows what a food is, no food group is required and Log is never held back for what is on the plate.
export default function PlateSheet() {
  const modal = useAppStore(s => s.modal);
  const closeModal = useAppStore(s => s.closeModal);
  const recipes = useAppStore(s => s.recipes);
  const diet = useAppStore(s => s.diet);
  const today = ymd(useToday(s => s.today));
  const editId = typeof modal?.id === 'string' ? modal.id : undefined;
  const entry = editId ? diet.find(e => e.id === editId) : undefined;
  // Goes with (brief goes-with-combine): opened from the suggestion after a log with `seed` (the two lines) and `replaceId` (the single entry that was logged, which Log replaces).
  const replaceId = typeof modal?.replaceId === 'string' ? modal.replaceId : undefined;
  const original = replaceId ? diet.find(e => e.id === replaceId) : undefined;
  const base = entry ?? original;
  const day = base ? base.d : typeof modal?.day === 'string' ? modal.day : today;
  const slot = base ? base.s : PLAN_SLOTS.find(s => s === modal?.meal);
  const onMsg = modal?.onMsg as Say | undefined;
  // Add a food (brief meal-addon): opened on a logged entry with `addOn`; a single entry is the first line at its logged amount. `opened` is the entry as it was when the sheet opened, for the stale check and Undo.
  const addOn = modal?.addOn === true && !!entry;
  const opened = useRef(addOn ? entry : undefined);
  // A meal draft from the assistant (brief meal-assistant-draft): `draftSeed` holds lines the app built from the person's saved foods, the model's optional name and the foods that could not be added. Nothing is logged until Log.
  const draftSeed = modal?.draftSeed && typeof modal.draftSeed === 'object' ? (modal.draftSeed as { lines: PlateLine[]; name?: string; left?: string[] }) : undefined;
  const [lines, setLines] = useState<PlateLine[]>(() => (addOn && entry ? addOnSeed(entry, recipes) ?? [] : entry?.parts ? linesFromParts(entry.parts, recipes) : Array.isArray(modal?.seed) && replaceId ? (modal.seed as PlateLine[]) : draftSeed && Array.isArray(draftSeed.lines) ? draftSeed.lines : []));
  const [name, setName] = useState(entry ? entry.n : draftSeed?.name ?? '');
  const [named, setNamed] = useState(() => (!!entry && !(addOn && !entry.parts && nameFollowsFoods(entry, recipes))) || !!draftSeed?.name); // until a name is typed it follows the foods; an add-on to a single entry still named as its food follows them too // the name was typed (or came with the entry): until then it follows the foods
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  const [savedKey, setSavedKey] = useState('');
  const [done, setDone] = useState<{ text: string; undo: (() => boolean) | null; undone?: string } | null>(null);
  useEffect(() => { if (editId && !entry) closeModal(); }, [editId, entry, closeModal]);
  const choices = useMemo(() => plateChoices(recipes), [recipes]);
  const total = plateTotal(lines);
  const shownName = named ? name : defaultName(lines.map(l => l.n));
  const problem = lines.length ? plateProblem(lines) : null;
  const full = !editId && !replaceId && !roomOn(diet, day);
  const key = JSON.stringify([shownName, lines.map(l => [l.from, l.n, l.q])]);
  const any = choices.foods.length + choices.meals.length + choices.sauces.length > 0;
  const setLine = (i: number, patch: Partial<PlateLine>) => { setMsg(''); setLines(ls => ls.map((l, k) => (k === i ? { ...l, ...patch } : l))); };
  const add = (c: PlateChoice) => { const l = lineFromFood(c.food); if (!l) { setMsg(`Add calories and protein to ${c.food.n} first.`); return; } setMsg(''); setLines(ls => [...ls, l]); };
  const match = (c: PlateChoice) => !q.trim() || c.food.n.toLowerCase().includes(q.trim().toLowerCase());
  const st = () => useAppStore.getState();

  const log = () => {
    const bad = ateDayError(day, today);
    if (bad) { setMsg(bad); return; }
    const made = plateEntry(day, named ? name : '', lines);
    if ('error' in made) { setMsg(made.error); return; }
    if (replaceId) {
      // The single entry was changed since the chip was tapped (Less or More, Edit, another tab): do not throw that change away without saying so.
      if (original && Array.isArray(modal?.seed) && entryChanged(original, modal.seed as PlateLine[])) { setMsg(`${original.n} changed since you logged it, so nothing was replaced. Close this and log the foods again.`); return; }
      const r = st().replaceDietEntry(replaceId, original ? withMealOf(made.entry, original) : slot ? { ...made.entry, s: slot } : made.entry);
      if (r.error || !r.id) { setMsg(r.error ?? 'Couldn’t log that.'); return; }
      setDone({ text: `${loggedPlate(made.entry.n, lines.length)}${r.replaced ? '' : ` ${modal?.replaceName ?? 'The first entry'} was already gone.`}`, undo: r.replaced ? r.undo : null });
      return;
    }
    const r = stampMeal(st(), slot).addDietEntry(made.entry);
    if (r.error || !r.id) { setMsg(r.error ?? 'Couldn’t log that.'); return; }
    const id = r.id;
    if (draftSeed) { // opened from the assistant: there is no board line to say it, so the sheet does
      setDone({ text: loggedPlate(made.entry.n, lines.length), undo: () => { if (!st().diet.some(e => e.id === id)) return false; st().removeDietEntry(id, false); return true; }, undone: 'Removed it.' });
      return;
    }
    closeModal();
    onMsg?.(loggedPlate(made.entry.n, lines.length), () => st().removeDietEntry(id, false));
  };
  const save = () => {
    if (!entry) return;
    const was = opened.current;
    if (addOn && was && changedSince(was, entry)) { setMsg(`${entry.n} changed since you opened this, so nothing was saved. Close this and try again.`); return; }
    if (addOn && was && !was.parts && lines.length === 1 && lines[0]!.from === was.from && lines[0]!.q === (was.x ?? 1)) { closeModal(); return; } // nothing was added: a single entry stays a single entry
    const made = platePatch(named ? name : '', lines);
    if ('error' in made) { setMsg(made.error); return; }
    // Only the name changed: keep the stored totals, parts and vitamins and minerals exactly (a part keeps no amounts of its own, so a rebuild could lose them).
    const err = st().updateDietEntry(entry.id, sameParts(lines, entry.parts) ? { n: made.patch.n } : made.patch);
    if (err) { setMsg(err); return; }
    closeModal();
    const after = st().diet.find(e => e.id === entry.id);
    if (addOn && was && after) { // Undo puts the entry back as it was, while it is still as this wrote it
      onMsg?.(addedText(was, lines, made.patch.n), () => { if (!st().restoreDietEntry(was, after)) onMsg?.('That entry was changed since, so it was left as it is.'); });
      return;
    }
    onMsg?.(`Saved ${made.patch.n}.`);
  };
  const saveMeal = () => {
    const draft = plateToRecipe(named ? name : '', lines, recipes);
    if (!draft) { setMsg(plateProblem(lines) ?? 'Couldn’t save that.'); return; }
    const err = st().saveRecipe(draft);
    if (err) { setMsg(err); return; }
    setSavedKey(key);
    setMsg(`Saved ${draft.n} as a meal in Recipes.`);
  };
  const toFoods = () => leaveSheet(window.history, window, () => navigate('daily/recipes', 'push'), closeModal);

  const where = entry ? `Edit · ${shortDay(entry.d)}` : `${slot ? `${SLOT_LABEL[slot]} · ` : ''}${day === today ? 'today' : day}`;
  const group = (label: string, list: PlateChoice[]) => {
    const shown = list.filter(match);
    return shown.length === 0 ? null : (
      <section key={label} aria-label={label}>
        <h3 className="pl-grouph">{label}</h3>
        <ul className="pl-pick">
          {shown.map(c => {
            const have = hasLine(lines, c.food.id), blocked = c.needsNumbers || have || lines.length >= MAX_PLATE_PARTS;
            return (
              <li key={c.food.id}>
                <span className="pl-n">{c.food.n}{isMeal(c.food) && <span className="pl-tag">meal</span>}</span>
                {c.needsNumbers ? <span className="pl-tag" id={`pl-need-${c.food.id}`}>Needs numbers</span> : (
                  <button type="button" className="btn sm" aria-label={`${have ? 'Added' : 'Add'} ${c.food.n}`} disabled={blocked} onClick={() => add(c)}>{have ? 'Added' : 'Add'}</button>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    );
  };

  if (done) {
    const back = () => { if (done.undo?.()) setDone({ text: done.undone ?? 'Put back the single entry.', undo: null }); else setDone({ ...done, text: 'That entry was changed since, so it was left as it is.', undo: null }); };
    return (
      <Sheet className="nbsheet plate" aria-label="Combine foods">
        <h2 className="cond">Combine foods</h2>
        <p className="note" role="status">{done.text}</p>
        <div className="actions">
          {done.undo && <button type="button" className="btn" onClick={back}>Undo</button>}
          <button type="button" key={done.undo ? 'undoable' : 'settled'} className="btn primary" autoFocus onClick={closeModal}>Done</button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet className="nbsheet sheet-wide plate" aria-label={entry ? `${addOn && !entry.parts ? 'Add to' : 'Edit'} ${entry.n}` : 'Combine foods'}>
      <h2 className="cond">{entry ? `${addOn && !entry.parts ? 'Add to' : 'Edit'} ${entry.n}` : 'Combine foods'}</h2>
      <p className="note">{where}{original && !entry ? ` · ${replacesText(original)}` : ''}</p>
      {draftSeed && <p className="note">Drafted by the assistant. Check the amounts, then Log.{draftSeed.left?.length ? ` Not added: ${draftSeed.left.join(', ')}.` : ''}</p>}
      <label className="field" htmlFor="pl-name">Name
        <input id="pl-name" value={shownName} maxLength={MAX_PLATE_NAME} autoComplete="off" placeholder="Named from its foods" onChange={e => { setNamed(true); setName(e.target.value); setMsg(''); }} />
      </label>
      {lines.length === 0 ? <p className="note">Pick a food below to start.</p> : (
        <ul className="pl-lines" aria-label="Foods in this meal">
          {lines.map((l, i) => {
            const part = partOf(l);
            return (
              <li key={`${l.from ?? l.n}-${i}`} className="pl-line">
                <span className="pl-n">{l.n}{l.gone && <span className="pl-tag">food removed</span>}</span>
                <span className="pl-kcal">{part ? `${fmtNum(part.kcal)} kcal` : '—'}</span>
                <PortionStepper name={l.n} text={amountText(l.q, { ...(l.unit ? { unit: l.unit } : {}), ...(l.plural ? { plural: l.plural } : {}) })} less={stepLine(l, -1)} more={stepLine(l, 1)} onLess={to => setLine(i, { q: to })} onMore={to => setLine(i, { q: to })} />
                <button type="button" className="btn sm pl-x" aria-label={`Remove ${l.n}`} onClick={() => { setMsg(''); setLines(ls => ls.filter((_, k) => k !== i)); }}><Icon name="close" /></button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="pl-total" role="status" aria-live="polite" aria-label="Total">
        {total ? (<><b className="pl-big">{fmtNum(total.kcal)} kcal</b><span>{macroText(total)}</span></>) : <span>{problem ?? 'Total: add a food to see it.'}</span>}
      </div>
      {problem && total === null && lines.length > 0 && <p className="note" role="alert">{problem}</p>}
      {msg && <p className="note" role="status">{msg}</p>}
      {full && <p className="note">That’s 20 things for the day. Delete one to add another.</p>}
      <div className="actions">
        {entry
          ? <button type="button" className="btn primary" disabled={!total} onClick={save}>Save changes</button>
          : <button type="button" className="btn primary" disabled={!total || full} onClick={log}>{slot ? `Log to ${SLOT_LABEL[slot]}` : 'Log'}</button>}
        <button type="button" className="btn" disabled={!total || savedKey === key} onClick={saveMeal}>{savedKey === key ? 'Saved as a meal' : 'Save as a meal'}</button>
        <button type="button" className="btn" onClick={closeModal}>{entry ? 'Cancel' : 'Done'}</button>
      </div>
      <h3 className="pl-grouph">Add a food</h3>
      {!any ? (
        <p className="note">You have no saved foods yet. <button type="button" className="nb-inlink" onClick={toFoods}>Add a food in Foods</button>, then come back to combine it.</p>
      ) : (
        <>
          <label className="field" htmlFor="pl-q">Search your foods
            <input id="pl-q" type="search" value={q} maxLength={80} autoComplete="off" autoFocus={addOn} onChange={e => setQ(e.target.value)} />
          </label>
          {lines.length >= MAX_PLATE_PARTS && <p className="note">A meal can hold {MAX_PLATE_PARTS} foods.</p>}
          {group('Foods', choices.foods)}
          {group('Meals', choices.meals)}
          {group('Sauces and Seasonings', choices.sauces)}
        </>
      )}
    </Sheet>
  );
}
