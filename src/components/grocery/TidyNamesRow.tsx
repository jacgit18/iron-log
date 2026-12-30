import { tidyRowText, untidyItems } from '../../lib/tidyNames.js';
import { useAppStore } from '../../store/useAppStore.js';
import RemovedNotice from '../RemovedNotice.js';
import './TidyNames.css';

/** How many items still carry their receipt wording (not counting the ones marked Looks fine on this device). */
export function useTidyCount(): number {
  const items = useAppStore(s => s.grocery.items);
  return untidyItems(items).length;
}

export const openTidyNames = (): void => useAppStore.getState().openModal({ type: 'tidynames' });

// The Tidy names row on Shopping (brief receipt-tidy-names): one row while any item a receipt made is marked `tidy` (not yet confirmed), under the To log card. The marker is on the item, so leaving
// the screen loses nothing. The Renamed notice with Undo shows here too, after Save names closes the sheet.
export default function TidyNamesRow() {
  const items = useAppStore(s => s.grocery.items);
  const n = untidyItems(items).length;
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
