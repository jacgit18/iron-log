import { useEffect } from 'react';
import { pruneFine, tidyRowText, untidyItems } from '../../lib/tidyNames.js';
import { useAppStore } from '../../store/useAppStore.js';
import RemovedNotice from '../RemovedNotice.js';
import { setTidyFine, useTidyFine } from './useTidyFine.js';
import './TidyNames.css';

/** How many items still carry their receipt wording (not counting the ones marked Looks fine on this device). */
export function useTidyCount(): number {
  const items = useAppStore(s => s.grocery.items);
  const fine = useTidyFine();
  return untidyItems(items, fine).length;
}

export const openTidyNames = (): void => useAppStore.getState().openModal({ type: 'tidynames' });

// The Tidy names row on Shopping (brief receipt-tidy-names): one row while any item carries its receipt wording, under the To log card. It is derived from the names, so leaving
// the screen loses nothing. The Renamed notice with Undo shows here too, after Save names closes the sheet.
export default function TidyNamesRow() {
  const items = useAppStore(s => s.grocery.items);
  const blocked = useAppStore(s => s.blocked());
  const fine = useTidyFine();
  const n = untidyItems(items, fine).length;
  useEffect(() => { // an item renamed to something else, or deleted, is forgotten (one renamed back to the wording comes back); nothing is judged before the list has loaded
    if (blocked || !items.length) return;
    const kept = pruneFine(fine, items);
    if (kept.length !== fine.length) setTidyFine(kept);
  }, [blocked, items, fine]);
  return (
    <>
      {n > 0 && (
        <div className="tnrow" id="groc-tidy" role="group" aria-label="Tidy names">
          <p className="tnhead"><b>{tidyRowText(n)}</b><span>Fix receipt wording on items your receipt added.</span></p>
          <button type="button" className="btn sm primary tnopen" id="groc-tidy-open" onClick={openTidyNames}>Tidy names</button>
        </div>
      )}
      <RemovedNotice scope="grocerytidy" expires />
    </>
  );
}
