import { useMemo, useState } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { stillHaveRows } from '../../lib/groceryStillHave.js';
import { ymd } from '../../shared/dates.js';
import Icon from '../Icon.jsx';
import RemovedNotice from '../RemovedNotice.jsx';
import type { Grocery, GroceryMonth } from '../../types.ts';
import './StillHave.css';

// "Still have these?" on Shopping (brief grocery-still-have): one folded line, and a row each for the ticked items not bought for longest. `off`: another
// month, a search or Select mode, where the line is not drawn; the Undo notice stays, so it is drawn whatever the rows do.
export default function StillHave({ g, months, nowKey, off }: { g: Grocery; months: Record<string, GroceryMonth>; nowKey: string; off: boolean }) {
  const [open, setOpen] = useState(false);
  const today = ymd(new Date());
  const rows = useMemo(() => stillHaveRows(g, months, nowKey, today), [g, months, nowKey, today]);
  const act = useAppStore.getState();
  return (
    <div className="gstill">
      {!off && rows.length > 0 && (
        <>
          <button type="button" className="btn sm ghost gstilltoggle" id="groc-still" aria-expanded={open} aria-controls="groc-still-body" onClick={() => setOpen(!open)}>
            <Icon name={open ? 'chevron-down' : 'chevron-right'} /> Still have these? ({rows.length})
          </button>
          <div id="groc-still-body" hidden={!open}>
            <p className="note">Ticked at home, not bought in 2 months or more.</p>
            <ul className="gstilllist">
              {rows.map(r => (
                <li key={r.id}>
                  <div className="gstillname"><b>{r.n}</b><span className="note">{r.text}</span></div>
                  <div className="gstillacts">
                    <button type="button" className="btn sm" aria-label={`Still have it: ${r.n}`} onClick={() => act.keepGroceryItem(nowKey, r.id)}>Still have it</button>
                    <button type="button" className="btn sm" aria-label={`Ran out: ${r.n}`} onClick={() => act.ranOutGroceryItem(nowKey, r.id)}>Ran out</button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
      <RemovedNotice scope="grocerystill" />
    </div>
  );
}
