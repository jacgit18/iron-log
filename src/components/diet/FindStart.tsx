import { useState } from 'react';
import { entryFromFood, fmtNum, hasMacros } from '../../lib/dietLog.js';
import { findStart } from '../../lib/dietRecent.js';
import type { Say } from '../../lib/eatenStep.js';
import type { Food } from '../../lib/foodMacros.js';
import { runInstantLog } from '../../lib/instantLog.js';
import { logRecipeAtUsual } from '../../lib/logAtUsual.js';
import { stampMeal } from '../../lib/stampMeal.js';
import { useAppStore } from '../../store/useAppStore.js';
import type { PlanSlot, Recipe } from '../../types.ts';
import './Diet.css';

// Suggested and recent foods, one tap each (the Add food sheet). A food with a recipe behind it logs at its usual portion on today or an earlier day; a day ahead opens the portion sheet.
export default function FindStart({ day, today, slot, onMsg }: { day: string; today: string; slot?: PlanSlot; onMsg: Say }) {
  const diet = useAppStore(s => s.diet);
  const recipes = useAppStore(s => s.recipes);
  const [hour] = useState(() => new Date().getHours()); // read once on opening, not on each render
  const st = () => useAppStore.getState();
  const { full, suggested, items } = findStart(diet, recipes, day, today, hour);
  const addFood = (f: Food) => {
    const run = runInstantLog(stampMeal(st(), slot).addDietEntry, [entryFromFood(day, f)], { from: f.n });
    onMsg(run.error ?? run.text); // a refusal shows the store's words alone, never 'Added 0 from ...'
  };
  const logNow = (r: Recipe) => { if (!hasMacros(r)) { st().openModal({ type: 'portion', id: r.id, day }); return; } const m = logRecipeAtUsual(stampMeal(st(), slot), r, day, today); if (m.ok) onMsg(m.text, m.undo); else onMsg(m.error); };
  return full ? <p className="note">That’s 20 things for the day. Delete one to add another.</p> : (
    <div>
      {suggested.length > 0 && (<><p className="note" id="nb-sugg-h">Suggested now</p><ul className="dt-recents" aria-labelledby="nb-sugg-h">{suggested.map(f => <li key={f.n}><button type="button" className="btn sm" onClick={() => addFood(f)}>{f.n} · {fmtNum(f.kcal)} kcal</button></li>)}</ul></>)}
      {items.length > 0 && (<><p className="note" id="nb-quick-h">Recent and favorites</p><ul className="dt-recents" aria-labelledby="nb-quick-h">{items.map(i => <li key={i.id}><button type="button" className={i.fav ? 'btn sm dt-fav' : 'btn sm'} aria-label={i.fav ? `${i.n}, favorite` : undefined} onClick={() => { const r = recipes.find(x => x.id === i.id); if (day <= today && r) logNow(r); else st().openModal({ type: 'portion', id: i.id, day }); }}>{i.n}</button></li>)}</ul></>)}
      {suggested.length === 0 && items.length === 0 && <p className="note">Nothing here yet. Log a few foods and the ones you use most appear.</p>}
    </div>
  );
}
