import { useAppStore } from '../../store/useAppStore.js';
import type { CardioRowData } from '../../lib/cardioBoard.js';
import { cardioTickAction } from '../../lib/cardioBoard.js';
import './CardioRow.css';

// A cardio exercise as one thin tracked row above the stretch groups (brief cardio-logging, ADR 182): a 44 px tap area with a 24 px box, the name and one line of what is planned or was logged.
// One tap on the box logs the planned minutes through the same tick the cards use (or unticks); with no minutes in the target the tick opens the Log sheet instead of logging a guess.
// The name and line open the Log sheet to log with time, effort, distance and heart rate, or to correct what was logged. The row is not counted in the day or the week.
export default function CardioRow({ row }: { row: CardioRowData }) {
  const { slotId, idx, name, done, line } = row;
  const tick = () => {
    const st = useAppStore.getState(); if (st.blocked()) return;
    const s = st.slotById(slotId); if (!s) return;
    const action = cardioTickAction(st.cfg, st.week, s, idx);
    if (action === 'sheet') st.openModal({ type: 'log', slotId, idx });
    else st.checkItem(slotId, idx, action === 'log');
  };
  const open = () => useAppStore.getState().openModal({ type: 'log', slotId, idx });
  return (
    <div className="cardiorow" data-done={done} data-testid="cardio-row">
      <input type="checkbox" className="chk" id={`cardio-${slotId}-${idx}`} checked={done} onChange={tick}
        aria-label={done ? `${name} logged. Tap to undo` : `Log ${name} with the planned values`} />
      <button type="button" className="cardiorow-main" id={`cardio-open-${slotId}-${idx}`} onClick={open} aria-label={`${name}, ${line}. ${done ? 'Edit' : 'Log with details'}`}>
        <span className="cardiorow-name">{name}</span>
        <span className="cardiorow-line">{line}</span>
      </button>
    </div>
  );
}
