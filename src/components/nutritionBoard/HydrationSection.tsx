import { useMemo } from 'react';
import { hydrationView, shortDay } from '../../lib/nutritionBoard.js';
import { readUsual, showWaterChips, undoWaterIndex, waterChips, writeUsual } from '../../lib/quickWater.js';
import { fmtOz } from '../../lib/water.js';
import { useAppStore } from '../../store/useAppStore.js';
import RemovedNotice from '../RemovedNotice.jsx';
import './QuickLog.css';

// A day's Hydration (brief nutrition-board): the goal left to drink or "Goal met", the reason tags (hot day, training) and + Drink, which opens the drink sheet. A day ahead says "Goal n oz" until something is logged.
// Quick chips (brief quick-water-supplement-log): the usual size (remembered on this device), 8 and 24 oz, and Other (the drink sheet) log a drink in one tap on today and past days, none on a day ahead. A tap offers Undo (noteRemoved scope "quick-water:<day>", drawn inside this card so it sits beside the tap, in a slot whose height is reserved so the notice appearing or expiring moves nothing). The chips keep their order for this visit: a tap does not reorder them under the finger.
export default function HydrationSection({ day, today }: { day: string; today: string }) {
  const supp = useAppStore(s => s.supp);
  const body = useAppStore(s => s.body);
  const h = hydrationView(day, today, supp, body);
  const modal = useAppStore(s => s.modal);
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- `modal` is the trigger, not an input
  const usual = useMemo(() => readUsual(), [modal]); // read when the board opens and again each time a sheet opens or closes (the drink sheet can set a new usual); a chip tap opens no sheet, so the chips never reorder under the finger
  const chips = showWaterChips(day, today) ? waterChips(usual) : [];
  return (
    <div className="wb-slot nb-hydration" role="group" aria-labelledby={`nb-hyd-h-${day}`}>
      <div className="wb-slothd"><b id={`nb-hyd-h-${day}`}>Hydration</b></div>
      <span className="nb-hstatus">{h.status}</span>
      {h.tags.length > 0 && <div className="nb-tags">{h.tags.map(t => <span key={t} className="nb-tag">{t}</span>)}</div>}
      {chips.length > 0 && (
        <div className="ql-chips" role="group" aria-label={`Quick water on ${shortDay(day)}`}>
          {chips.map(c => <button key={c.oz} type="button" className={`ql-chip${c.usual ? ' usual' : ''}`} aria-label={`${c.text} on ${shortDay(day)}`} onClick={() => quickAdd(day, c.oz)}>{c.text}</button>)}
          <button type="button" className="ql-chip" aria-label={`Other amount on ${shortDay(day)}`} onClick={() => useAppStore.getState().openModal({ type: 'nbdrink', day })}>Other</button>
        </div>
      )}
      {chips.length > 0 && <div className="ql-undoslot"><RemovedNotice scope={'quick-water:' + day} expires /></div>}
      <button type="button" className="wb-add nb-drink" aria-label={`+ Drink on ${shortDay(day)}`} onClick={() => useAppStore.getState().openModal({ type: 'nbdrink', day })}>+ Drink</button>
    </div>
  );
}

// One drink in one tap: the same store call the drink sheet uses, the size remembered as the usual one, and an Undo that takes back that drink only while the day's list is as the tap left it.
function quickAdd(day: string, oz: number) {
  const st = useAppStore.getState();
  if (!st.addWater(day, oz)) return;
  writeUsual(oz);
  const left = (useAppStore.getState().supp.water[day] ?? []).join();
  st.noteRemoved('quick-water:' + day, `${fmtOz(oz)} oz of water`, () => {
    const s = useAppStore.getState();
    const i = undoWaterIndex(s.supp.water[day], left);
    if (i == null) return false;
    const ok = s.removeWater(day, i);
    useAppStore.getState().dismissRemoved('water:' + day); // removeWater offers its own Undo for the drink sheet; this one is already undone
    return ok;
  }, { verb: 'Added', undone: 'Drink taken back', quiet: true });
}
