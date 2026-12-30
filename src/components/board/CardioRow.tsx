import { useAppStore } from '../../store/useAppStore.js';
import type { CardioRowData } from '../../lib/cardioBoard.js';
import { cardioTickAction } from '../../lib/cardioBoard.js';
import { cardioSwipeEffect } from '../../lib/swipe.js';
import { useSwipeCard } from './useSwipeCard.js';
import './CardioRow.css';

// A cardio exercise as one thin tracked row above the stretch groups (brief cardio-logging, ADR 182): a 44 px tap area with a 24 px box, the name and one line of what is planned or was logged.
// One tap on the box logs the planned minutes through the same tick the cards use (or unticks); with no minutes in the target the tick opens the Log sheet instead of logging a guess.
// The name and line open the Log sheet to log with time, effort, distance and heart rate, or to correct what was logged. The row is not counted in the day or the week.
// Skip (brief cardio-skip, ADR 186): a swipe left or the Skip button skips the row's card for this week through the cards' own `skipCard` (same Undo notice, same `Skipped` mark in history).
// A skipped row stays in its section, struck through, with an Undo button that takes the skip back in place; a swipe either way on it does the same.
export default function CardioRow({ row }: { row: CardioRowData }) {
  const { slotId, idx, name, done, line, skipped } = row;
  const tick = () => {
    const st = useAppStore.getState(); if (st.blocked()) return;
    const s = st.slotById(slotId); if (!s) return;
    const action = cardioTickAction(st.cfg, st.week, s, idx);
    if (action === 'sheet') st.openModal({ type: 'log', slotId, idx });
    else st.checkItem(slotId, idx, action === 'log');
  };
  const open = () => useAppStore.getState().openModal({ type: 'log', slotId, idx });
  const focusSoon = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus()); // the pressed button goes away: keep the keyboard place
  const skip = () => {
    const st = useAppStore.getState(); const n = st.skipNote;
    if (skipped && n && n.slotId === slotId && n.week === st.weekKey()) st.undoSkip(); // the notice still holds the ticks the skip cleared: put them back with the skip
    else st.skipCard(slotId); focusSoon(skipped ? `cardio-skip-${slotId}-${idx}` : `cardio-unskip-${slotId}-${idx}`); }; // skips an open row, takes a skipped one back
  // Left skips an open row; on a done row a swipe unticks it (a stray swipe never skips a finished row, as on a card); on a skipped row either way takes the skip back.
  const sw = useSwipeCard({
    state: skipped ? 'skipped' : done ? 'done' : 'open', canDone: false, allow: '.cardiorow-main', // the name button fills the row: a swipe may start on it, a tap still opens the Log sheet
    act: a => { if (cardioSwipeEffect(a, skipped) === 'skip') skip(); else useAppStore.getState().checkItem(slotId, idx, false); },
  });
  if (skipped) {
    return (
      <div className={`cardiorow skipped${sw.className}`} data-done="false" data-skipped="true" data-testid="cardio-row" {...sw.data} style={sw.style} {...sw.props}>
        <span className="cardiorow-gap" aria-hidden="true" />
        <div className="cardiorow-main cardiorow-static">
          <span className="cardiorow-name">{name}</span>
          <span className="cardiorow-line">{line}</span>
        </div>
        <button type="button" className="cardiorow-btn" id={`cardio-unskip-${slotId}-${idx}`} aria-label={`Undo skip for ${name}`} onClick={skip}>Undo</button>
      </div>
    );
  }
  return (
    <div className={`cardiorow${sw.className}`} data-done={done} data-testid="cardio-row" {...sw.data} style={sw.style} {...sw.props}>
      <input type="checkbox" className="chk" id={`cardio-${slotId}-${idx}`} checked={done} onChange={tick}
        aria-label={done ? `${name} logged. Tap to undo` : `Log ${name} with the planned values`} />
      <button type="button" className="cardiorow-main" id={`cardio-open-${slotId}-${idx}`} onClick={open} aria-label={`${name}, ${line}. ${done ? 'Edit' : 'Log with details'}`}>
        <span className="cardiorow-name">{name}</span>
        <span className="cardiorow-line">{line}</span>
      </button>
      <button type="button" className="cardiorow-btn" id={`cardio-skip-${slotId}-${idx}`} aria-label={`Skip ${name} this week`} onClick={skip}>Skip</button>
    </div>
  );
}
