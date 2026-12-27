import { useRef, useState } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { addItems, addPayload } from '../../lib/stretchAdd.js';
import Icon from '../Icon.jsx';
import { useDismiss } from '../useDismiss.js';
import './AddMenu.css';

// The + Add menu in the Board's week card (brief merged-board, part 3): one button, a disclosure of plain buttons closed again by a choice, Escape or a tap outside.
// Each item opens the stretch form already set to its phase and Pick days with `weekday` ticked (lib/stretchAdd.ts). The sheet is the same one the section-end Add stretch rows open, so it has no address of its own.
export default function AddMenu({ weekday }: { weekday: number }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useDismiss(open, box, () => setOpen(false), { returnFocus: () => box.current?.querySelector('button')?.focus() });
  return (
    <div className="addmenu" ref={box}>
      <button type="button" className="btn addmenu-btn" id="board-add" aria-expanded={open} aria-controls={open ? 'board-add-list' : undefined} onClick={() => setOpen(!open)}><Icon name="plus" />Add</button>
      {open && (
        <ul className="addmenu-list" id="board-add-list">
          {addItems(weekday).map(it => (
            <li key={it.key}><button type="button" id={`board-add-${it.key}`} onClick={() => { setOpen(false); const s = useAppStore.getState(); if (!s.blocked()) s.openModal(addPayload(it)); }}>{it.label}</button></li>
          ))}
        </ul>
      )}
    </div>
  );
}
