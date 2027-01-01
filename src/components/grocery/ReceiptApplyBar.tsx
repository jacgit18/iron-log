import { applyLabel, applySummary, needsConfirm } from '../../lib/receiptApplyLabel.js';
import type { Plan } from '../../lib/groceryReceipt.js';
import ArmedButton from '../ArmedButton.js';

type Props = { plan: Plan; newCount: number; unfiled?: string; disabled: boolean; onApply: () => void; keep?: { checked: boolean; onChange: (v: boolean) => void }; onSave?: () => void; saveError?: string };

// The sticky bottom bar of the receipt sheet (brief receipt-apply-footer): the optional photo checkbox, a summary line and one wide Apply. Cancel is Close in the sheet's header,
// so only Save for later (brief receipt-drafts-list, owner picked A from a preview) sits beside Apply. When the lines and tax do not match the receipt total, or tax or discounts have no store to go to, Apply is armed: the first tap asks, the second applies (like Skip all).
export default function ReceiptApplyBar({ plan, newCount, unfiled = '', disabled, onApply, keep, onSave, saveError }: Props) {
  const mismatch = needsConfirm(plan.check);
  const ask = mismatch || (!!unfiled && plan.items > 0);
  return (
    <div className="rcfoot">
      {keep && (
        <label className="rckeep" htmlFor="rc-keep">
          <input id="rc-keep" type="checkbox" checked={keep.checked} onChange={e => keep.onChange(e.target.checked)} />
          <span>Keep a copy of this photo<small>Saved under Receipts. Only you can see it, and you can delete it any time.</small></span>
        </label>
      )}
      <p className={`note rcsum${ask ? ' rcsumbad' : ''}`}>{applySummary(plan, newCount, mismatch, unfiled)}</p>
      <div className="rcbtns">
        {ask
          ? <ArmedButton className="btn primary rcapply" id="rc-apply" disabled={disabled} label="Apply anyway" armedLabel="Tap again to apply anyway" onConfirm={onApply} />
          : <button type="button" className="btn primary rcapply" id="rc-apply" disabled={disabled} onClick={onApply}>{applyLabel(plan)}</button>}
        {onSave && <button type="button" className="btn rcsave" id="rc-save-later" onClick={onSave}>Save for later</button>}
      </div>
      {saveError && <p className="note rcwarn rcsaveerr" id="rc-save-error" role="alert">{saveError}</p>}
    </div>
  );
}
