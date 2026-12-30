import './ReceiptAddAll.css';

// Add all unmatched lines (brief receipt-add-all-unmatched): the button above the receipt's lines and the status line a press leaves, with its Undo. Nothing is written by it:
// the sheet stages the items and Apply creates them. The rules are pure (lib/receiptAddAll.ts); this only draws them.
export default function ReceiptAddAll({ show, status, onAdd, onUndo }: { show: boolean; status: { text: string; undoable: boolean } | null; onAdd: () => void; onUndo: () => void }) {
  if (!show && !status) return null;
  return (
    <div className="rcaddall">
      {show && <button type="button" className="btn sm" id="rc-add-all" onClick={onAdd}>Add all unmatched lines</button>}
      {status && (
        <p className="note rcaddallnote" id="rc-add-all-note" role="status">
          {status.text}
          {status.undoable && <button type="button" className="rclink" id="rc-add-all-undo" aria-label="Undo adding all unmatched lines" onClick={onUndo}>Undo</button>}
        </p>
      )}
    </div>
  );
}
