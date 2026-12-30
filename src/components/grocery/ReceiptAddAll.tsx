import './ReceiptAddAll.css';

// Add all unmatched lines (brief receipt-add-all-unmatched), with Tick all and Untick all beside it (brief receipt-bulk-ticks-close-guard): the buttons above the receipt's lines and the status line a press leaves, with its Undo. Nothing is written by it:
// the sheet stages the items and Apply creates them. The rules are pure (lib/receiptAddAll.ts); this only draws them.
export default function ReceiptAddAll({ show, status, onAdd, onUndo, ticks }: { show: boolean; status: { text: string; undoable: boolean } | null; onAdd: () => void; onUndo: () => void; ticks?: { show: boolean; onTick: (include: boolean) => void } }) {
  if (!show && !status && !ticks?.show) return null;
  return (
    <div className="rcaddall">
      {(show || ticks?.show) && (
        <div className="rcaddallbtns">
          {show && <button type="button" className="btn sm" id="rc-add-all" onClick={onAdd}>Add all unmatched lines</button>}
          {ticks?.show && <button type="button" className="btn sm ghost" id="rc-tick-all" onClick={() => ticks.onTick(true)}>Tick all</button>}
          {ticks?.show && <button type="button" className="btn sm ghost" id="rc-untick-all" onClick={() => ticks.onTick(false)}>Untick all</button>}
        </div>
      )}
      {status && (
        <p className="note rcaddallnote" id="rc-add-all-note" role="status">
          {status.text}
          {status.undoable && <button type="button" className="rclink" id="rc-add-all-undo" aria-label="Undo adding all unmatched lines" onClick={onUndo}>Undo</button>}
        </p>
      )}
    </div>
  );
}
