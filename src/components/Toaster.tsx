import { useEffect, useRef } from 'react';
import { flag, useAppStore } from '../store/useAppStore.js';
import { ymd } from '../shared/dates.js';
import { stillSaved } from '../lib/body.js';
import Notice, { UNDO_MS } from './Notice.jsx';
import RemovedNotice from './RemovedNotice.jsx';
import './Toaster.css';

/* The one place a message about something you just did appears, on every screen (it floats above the bottom bar and the rest
   timer, so it never pushes the page). Two sources:
     - the Board's notes (uncheck, skip, move heads-up) and its "Removed ..." notice, only while the Board shows;
     - the status line (store.saveFlag: "Saved", "Put back", errors), as an info notice. "Loading…", the routine "Saved" and "Body weight saved"
       (its Undo notice shows it) are announced but not drawn.
   Each note is still cleared by its own store action; this only draws them. Removed notices on other screens stay beside their list. */
const SPOKEN = ['Loading…', 'Saved', 'Body weight saved'];

export default function Toaster({ info }: { info: string }) {
  const tab = useAppStore(s => s.tab);
  const weekStart = useAppStore(s => s.weekStart);
  return (
    <div className="toasts">
      {/* The status line is the live region itself (always in the page, so the screen reader hears a message when it appears; a
          region added together with its text is often missed). It is the top item: the next tap clears it, and removing the top
          item moves nothing below it, so a button being pressed does not slide away from under the finger. The SPOKEN messages are announced
          but not drawn. */}
      <div className="toastinfo" role="status" aria-live="polite" aria-atomic="true" id="live-status">
        {SPOKEN.includes(info) ? <span className="vh">{info}</span> : info && <Notice kind="info" silent actions={[]}>{info}</Notice>}
      </div>
      {tab === 'board' && <BoardNotices />}
      {/* The Program mode radios in Settings can swap the week's program too: its Undo notice (scope board:<week>) shows there, not later on the Board (brief mode-change-notice). */}
      {tab === 'settings' && <RemovedNotice scope={'board:' + ymd(weekStart)} expires />}
    </div>
  );
}

// A saved weigh-in took its row with it, so focus goes to this Undo, once. Not tied to the week on screen: it undoes the week it saved.
let focusedAt = '';
function BodyWeightNotice() {
  const note = useAppStore(s => (s.bwNote && stillSaved(s.body, s.bwNote) ? s.bwNote : null));
  const undoRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (note && note.at !== focusedAt) { focusedAt = note.at; undoRef.current?.focus(); } }, [note]);
  if (!note) return null;
  const st = useAppStore.getState();
  return (
    <Notice kind="undo" silent expire={{ ms: UNDO_MS, onExpire: st.dismissBodyWeight, key: note }} actions={[{ label: 'Undo', name: 'Undo body weight', onClick: st.undoBodyWeight, btnRef: undoRef }, { label: 'Dismiss', onClick: st.dismissBodyWeight, ghost: true }]}>Body weight saved</Notice>
  );
}

// In priority order: the stack shows two (Toaster.css) and the rest wait behind them. Removed leads (it has the focus), then the
// ones that ask for an answer, then the ones that only report.
function BoardNotices() {
  const st = useAppStore.getState();
  const weekStart = useAppStore(s => s.weekStart);
  const week = useAppStore(s => s.week);
  const moveNote = useAppStore(s => s.moveNote);
  const uncheckNote = useAppStore(s => s.uncheckNote);
  const skipNote = useAppStore(s => s.skipNote);
  const wk = ymd(weekStart);
  const showMove = moveNote && moveNote.week === wk;
  const showUncheck = uncheckNote && uncheckNote.week === wk;
  const showSkip = skipNote && skipNote.week === wk && !!(week.skipped || {})[skipNote.key ?? skipNote.slotId]; // gone once the card is back
  // The heads-up comes from the injury prevention switch, so it carries the way to turn it off.
  const turnOff = { label: 'Turn off', title: 'injury prevention', ghost: true, onClick: () => { st.setInjuryPrevention(false); flag('Injury prevention is off. Turn it back on from the Board or in Settings.'); } };
  return (
    <div className="toastlist">
      {/* First, so it is always one of the two that show: the delete button that had focus went with its row, and focus goes to this Undo
          (ADR 023), which a queued (hidden) notice could not take. */}
      <RemovedNotice scope={'board:' + wk} expires />
      <BodyWeightNotice />
      {showMove && (
        <Notice kind="warning" actions={[
          !!moveNote.alt && { label: `Move to Day ${moveNote.alt} instead`, onClick: () => st.moveSlot(moveNote.slot!, moveNote.alt!) },
          { label: 'Undo', title: `move back to Day ${moveNote.fromShown}`, onClick: st.undoMove },
          turnOff,
          { label: 'Dismiss', onClick: st.dismissMove, ghost: true },
        ]}><b>Heads-up:</b> {moveNote.lines.join(' ')}</Notice>
      )}
      {showUncheck && (
        <Notice kind="undo" expire={{ ms: UNDO_MS, onExpire: st.dismissUncheck, key: uncheckNote }} actions={[{ label: 'Undo', onClick: st.undoUncheck }, { label: 'Dismiss', onClick: st.dismissUncheck, ghost: true }]}>{uncheckNote.text}</Notice>
      )}
      {showSkip && (
        <Notice kind="undo" expire={{ ms: UNDO_MS, onExpire: st.dismissSkip, key: skipNote }} actions={[{ label: 'Undo', onClick: st.undoSkip }, { label: 'Dismiss', onClick: st.dismissSkip, ghost: true }]}>{skipNote.text}</Notice>
      )}
    </div>
  );
}
