import { useEffect, useRef, useState } from 'react';
import { centsText, money } from '../../lib/grocery.js';
import { draftNotes, draftTotal, priceRows, totalText, typedCents } from '../../lib/priceDraftCard.js';
import type { PriceDraftEvent } from '../../shared/priceDraft.js';
import type { SavedPrices } from '../../store/assistantChat.js';
import { useAppStore } from '../../store/useAppStore.js';
import EstTag from '../grocery/EstTag.js';
import './PriceDraftCard.css';

// The price draft card in the chat (brief assistant-price-estimates, ADR 217, layout A): a price box for each bought item with none. Editing one price moves no other.
// Nothing is written until you tap Save prices; that is the only write (no form, so Enter saves nothing), each price is marked as an estimate, and Undo takes them out.
export default function PriceDraftCard({ event, saved, onSaved, onDiscard }: { event: PriceDraftEvent; saved: SavedPrices | null; onSaved: (saved: SavedPrices) => void; onDiscard: () => void }) {
  const grocery = useAppStore(s => s.grocery);
  const months = useAppStore(s => s.groceryMonths);
  const canUndo = useAppStore(s => saved?.notice != null && s.removed?.scope === 'groceryest' && s.removed.id === saved.notice);
  const [boxes, setBoxes] = useState<Record<string, string>>({});
  const undoRef = useRef<HTMLButtonElement>(null);
  const focused = useRef(false);
  // Save's button goes when it is tapped, so focus moves to Undo, once.
  useEffect(() => { if (canUndo && !focused.current) { focused.current = true; undoRef.current?.focus(); } }, [canUndo]);

  const rows = priceRows(event, grocery, months);
  const sum = draftTotal(rows, boxes, centsText);
  const open = rows.filter(r => r.open);
  const save = () => {
    const st = useAppStore.getState();
    const out = st.saveGroceryEstimates(open.map(r => ({ month: r.month, id: r.id, cents: typedCents(boxes[r.key] ?? centsText(r.drafted))! })));
    const name = (e: { month: string; id: string }) => rows.find(r => r.month === e.month && r.id === e.id)?.name ?? '';
    const now = useAppStore.getState().removed;
    // A line priced, unticked or removed before the tap is named, whether the card or the store left it out.
    onSaved({ count: out.saved.length, skipped: [...rows.filter(r => !r.open).map(r => r.name), ...out.skipped.map(name)], notice: out.saved.length && now?.scope === 'groceryest' ? now.id : null });
  };
  const undo = () => { useAppStore.getState().undoRemoved(); onSaved({ ...saved!, undone: true }); };

  return (
    <section className="pricecard" aria-label="Price draft">
      <h3 className="pricecard-h">Estimated prices</h3>
      {!saved && draftNotes(event).map(t => <p key={t} className="note">{t}</p>)}
      {saved && (
        <>
          <p className="note" role="status">{saved.undone ? 'The estimated prices are taken out again.' : saved.count ? `Saved ${saved.count} as ${saved.count === 1 ? 'an estimate' : 'estimates'}. A receipt replaces the ones it matches.` : 'Nothing was saved.'}</p>
          {saved.skipped.length > 0 && <p className="note">Not saved, priced, unticked or removed since: {saved.skipped.join(', ')}.</p>}
        </>
      )}
      <ul className="pricecard-rows" aria-label="Items in this draft">
        {rows.map(r => (
          <li key={r.key} className="pricecard-row">
            <span className="pricecard-name">{r.name}{r.count && <span className="pricecard-count"> {r.count}</span>}</span>
            {!saved && r.open && (
              <input className="pricecard-in" inputMode="decimal" autoComplete="off" aria-label={`Estimated price of ${r.name}${r.per ? `, per ${r.per.slice(1)}` : r.count ? ', each' : ''}`}
                aria-invalid={typedCents(boxes[r.key] ?? centsText(r.drafted)) == null}
                value={boxes[r.key] ?? centsText(r.drafted)} onChange={e => setBoxes({ ...boxes, [r.key]: e.target.value })} />
            )}
            {(saved || !r.open) && <span className="pricecard-was">{r.cents == null ? 'no price' : <>{money(r.cents)}{r.per}{r.est && <EstTag />}</>}</span>}
          </li>
        ))}
      </ul>
      {!saved && (
        <>
          {sum != null && <p className="pricecard-total"><span>{open.length === 1 ? 'This one' : `These ${open.length}`}</span><span>{money(sum)}</span></p>}
          <p className="note" role="status">{sum == null ? 'Type a price in every box.' : totalText(event, rows, sum)}</p>
          <div className="actions">
            <button type="button" className="btn primary" disabled={sum == null || !open.length} onClick={save}>Save prices</button>
            <button type="button" className="btn" onClick={onDiscard}>Discard</button>
          </div>
        </>
      )}
      {canUndo && !saved?.undone && <div className="actions"><button type="button" className="btn" ref={undoRef} onClick={undo}>Undo</button></div>}
    </section>
  );
}
