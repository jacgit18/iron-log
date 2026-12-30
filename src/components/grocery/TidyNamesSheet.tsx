import { useEffect, useMemo, useRef, useState } from 'react';
import { setLeaveGuard } from '../../lib/backNav.js';
import { shouldAskOnBack } from '../../lib/receiptDraft.js';
import { addFine, planTidy, readFine, renamedText, saveNamesText, untidyItems } from '../../lib/tidyNames.js';
import { useAppStore } from '../../store/useAppStore.js';
import Sheet from '../Sheet.js';
import ReceiptLeave from './ReceiptLeave.js';
import { setTidyFine, useTidyFine } from './useTidyFine.js';
import './TidyNames.css';

// The Tidy names sheet (brief receipt-tidy-names, owner picked row layout A from a preview): one row per item that still carries its receipt wording, a name field (selected on
// focus), the receipt text small under it and Looks fine. Save names renames every changed row at once (store action tidyGroceryNames); a refused row says why and the rest save.
// Back, a tap outside or Escape with typed names asks first, with the receipt sheet's prompt. Rules in lib/tidyNames.ts.
export default function TidyNamesSheet() {
  const modal = useAppStore(s => s.modal);
  const closeModal = useAppStore(s => s.closeModal);
  const items = useAppStore(s => s.grocery.items);
  const fine = useTidyFine();
  const live = useMemo(() => untidyItems(items, fine), [items, fine]);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState('');
  const [asking, setAsking] = useState(false);
  const [first] = useState(() => untidyItems(useAppStore.getState().grocery.items, readFine()).map(u => u.item.id)); // the rows as they first showed
  const [handled, setHandled] = useState<readonly string[]>([]); // renamed or marked Looks fine here
  const liveIds = new Set(live.map(u => u.item.id));
  const dirty = (id: string) => typed[id] !== undefined && typed[id]!.replace(/\s+/g, ' ').trim() !== (items.find(i => i.id === id)?.n ?? '');
  const inputs = live.filter(u => dirty(u.item.id)).map(u => ({ id: u.item.id, typed: typed[u.item.id]! }));
  const edited = inputs.length > 0;
  const plan = planTidy(items, inputs, fine);
  const guard = useRef({ edited, asking });
  useEffect(() => { guard.current = { edited, asking }; });
  useEffect(() => setLeaveGuard({ holds: () => useAppStore.getState().modal?.type === 'tidynames' && shouldAskOnBack(guard.current.edited, guard.current.asking), ask: () => setAsking(true), cancel: () => { if (!guard.current.asking) return false; setAsking(false); return true; } }), []);
  const wasAsking = useRef(false);
  useEffect(() => { if (wasAsking.current && !asking) document.querySelector<HTMLElement>('.tnsheet')?.focus(); wasAsking.current = asking; }, [asking]);
  const empty = !!modal && !live.length && !asking;
  useEffect(() => { if (empty && !status) closeModal(); }, [empty, status, closeModal]); // every row is done (Looks fine, or renamed elsewhere): nothing left to show
  if (!modal) return null;
  const save = () => {
    const st = useAppStore.getState();
    if (st.blocked() || !plan.renames.length) return;
    const out = st.tidyGroceryNames(plan.renames.map(r => ({ id: r.id, n: r.to })));
    const bad: Record<string, string> = {};
    for (const r of [...plan.refused, ...out.refused]) bad[r.id] = r.reason;
    setErrors(bad);
    setHandled(h => [...h, ...out.done]);
    setTyped(t => Object.fromEntries(Object.entries(t).filter(([id]) => bad[id] !== undefined)));
    if (!Object.keys(bad).length) { closeModal(); return; }
    setStatus(`Renamed ${renamedText(out.done.length)}. ${Object.keys(bad).length === 1 ? '1 name' : `${Object.keys(bad).length} names`} could not be saved.`);
  };
  const looksFine = (id: string) => {
    setTidyFine(addFine(fine, id));
    setHandled(h => [...h, id]);
    setTyped(t => { const { [id]: _gone, ...rest } = t; return rest; });
    setErrors(e => { const { [id]: _gone, ...rest } = e; return rest; });
  };
  const refusedHere = new Map([...plan.refused.map(r => [r.id, r.reason] as const), ...Object.entries(errors)]);
  const changedElsewhere = first.filter(id => !liveIds.has(id) && !handled.includes(id)); // gone, or no longer carrying the wording, because of another device
  return (
    <Sheet className="tnsheet">
      <div className="tntop">
        <h2 className="cond">Tidy names</h2>
        <button type="button" className="btn sm ghost tnclose" id="tn-close" onClick={() => (edited ? setAsking(true) : closeModal())}>Close</button>
      </div>
      <p className="note">These items came from a receipt and still have its wording. Fix the ones you want, then save.</p>
      <ul className="tnlist">
        {live.map(u => {
          const id = u.item.id, name = typed[id] ?? u.item.n, err = errors[id] ?? (dirty(id) ? refusedHere.get(id) : undefined);
          return (
            <li key={id} className="tnrow2" data-item={id}>
              <input id={`tn-${id}`} className="tninput" type="text" maxLength={80} value={name} aria-label={`Name for ${u.item.n}`} aria-invalid={err ? true : undefined} aria-describedby={err ? `tn-${id}-e` : undefined}
                onFocus={e => e.currentTarget.select()} onChange={e => { setTyped(t => ({ ...t, [id]: e.target.value })); setErrors(x => { const { [id]: _gone, ...rest } = x; return rest; }); setStatus(''); }} />
              <small className="tnfrom">From the receipt: {u.text}</small>
              {err && <small className="tnerr" id={`tn-${id}-e`} role="alert">{err}</small>}
              <button type="button" className="btn sm ghost tnfine" aria-label={`Looks fine: ${u.item.n}`} onClick={() => looksFine(id)}>Looks fine</button>
            </li>
          );
        })}
      </ul>
      {changedElsewhere.length > 0 && <p className="note" role="status">{changedElsewhere.length === 1 ? '1 item was renamed or removed somewhere else and is left alone.' : `${changedElsewhere.length} items were renamed or removed somewhere else and are left alone.`}</p>}
      {status && <p className="note" role="status">{status}</p>}
      {asking
        ? <ReceiptLeave title="Leave Tidy names?" body="Your typed names are not saved yet. Discard erases them." onKeep={() => setAsking(false)} onDiscard={closeModal} />
        : (
          <div className="tnfoot">
            <button type="button" className="btn primary tnsave" id="tn-save" disabled={!plan.renames.length} onClick={save}>{saveNamesText(plan.renames.length)}</button>
          </div>
        )}
    </Sheet>
  );
}
