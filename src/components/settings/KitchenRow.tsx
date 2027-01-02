import { useState } from 'react';
import { addRow, canAdd, draftOf, followStored, kitchenOf, removeRow, renameRow, setNote, toggleMode, type KitchenDraft } from '../../lib/kitchenEdit.js';
import { normDietCfg } from '../../shared/diet.js';
import { KITCHEN_MODES, MAX_APPLIANCE_NAME, MAX_KITCHEN_NOTE } from '../../shared/kitchen.js';
import { useAppStore } from '../../store/useAppStore.js';
import CommitInput from '../CommitInput.js';
import '../Pill.css';
import './KitchenRow.css';

// Settings, App group: the appliances and notes the assistant uses when asked how to cook something (brief assistant-my-kitchen). Stored in `cfg.diet.kitchen`, part of the settings
// document: it syncs, is exported and goes with Erase settings. Only this panel writes it; the assistant saves nothing.
export default function KitchenRow() {
  const stored = useAppStore(s => s.cfg.diet?.kitchen);
  const [held, setHeld] = useState(() => draftOf(stored));
  const draft = followStored(held, stored); // a change from another device, an import or an erase replaces the draft
  if (draft !== held) setHeld(draft);
  // Nothing above a control may appear or go when a field is left, or the tap that left the field misses the control that moved.
  /** Shows the edit and saves the cleaned result; an appliance with no name yet stays on screen only. */
  const edit = (next: KitchenDraft) => {
    setHeld(next);
    const kitchen = kitchenOf(next);
    if (JSON.stringify(kitchen) === JSON.stringify(kitchenOf(draft))) return;
    useAppStore.getState().mutateCfg(c => {
      const diet = { ...c.diet };
      if (kitchen) diet.kitchen = kitchen; else delete diet.kitchen;
      const clean = normDietCfg(diet);
      if (clean) c.diet = clean; else delete c.diet;
    });
  };
  return (
    <section className="panel" aria-labelledby="kt-h">
      <h3 id="kt-h">My kitchen</h3>
      <p>The assistant uses this when you ask how to cook something, so you need not say it each time. What you type in the chat wins. It is sent to the assistant with every question you ask it.</p>
      {draft.rows.map((row, i) => (
        <div className="kt-app" key={row.id} role="group" aria-label={`Appliance ${i + 1}`}>
          <label className="kt-field" htmlFor={`kt-n-${row.id}`}>Appliance name
            <CommitInput id={`kt-n-${row.id}`} type="text" maxLength={MAX_APPLIANCE_NAME} autoComplete="off" placeholder="Name it to save it" value={row.n} onCommit={v => edit(renameRow(draft, row.id, v))} />
          </label>
          <div className="kt-modes" role="group" aria-label={`Modes of appliance ${i + 1}`}>
            {KITCHEN_MODES.map(mode => <button type="button" className="pillbtn" key={mode} aria-pressed={row.m.includes(mode)} onClick={() => edit(toggleMode(draft, row.id, mode))}>{mode}</button>)}
          </div>
          <button type="button" className="btn sm kt-btn" aria-label={`Remove appliance ${i + 1}`} onClick={() => edit(removeRow(draft, row.id))}>Remove appliance</button>
        </div>
      ))}
      <div className="actions"><button type="button" className="btn sm kt-btn" disabled={!canAdd(draft)} onClick={() => edit(addRow(draft))}>Add appliance</button></div>
      <label className="kt-field" htmlFor="kt-note">Anything else (optional)
        <CommitInput key={draft.gen} id="kt-note" type="text" maxLength={MAX_KITCHEN_NOTE} autoComplete="off" placeholder="Pans, tools, anything else" value={draft.note} onCommit={v => edit(setNote(draft, v))} />
      </label>
    </section>
  );
}
