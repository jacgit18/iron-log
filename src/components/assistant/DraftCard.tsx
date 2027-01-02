import { useEffect, useMemo, useRef, useState } from 'react';
import { useAssistantChat, type SavedDraft } from '../../store/assistantChat.js';
import { addLine, addedNames, cardDays, type CardDay, changeView, draftIssue, SOURCE_PILL, sourcesText, undoLine } from '../../lib/draftProgram.js';
import type { DraftEvent } from '../../lib/assistantClient.js';
import { changeText, type DraftChange } from '../../lib/draftChange.js';
import { leaveSheet } from '../../lib/backNav.js';
import { MESSAGES } from '../../lib/assistantView.js';
import { exIdsInUse } from '../../lib/exerciseLibrary.js';
import { useAppStore } from '../../store/useAppStore.js';
import Icon from '../Icon.jsx';
import { navigate } from '../useRoute.js';
import './DraftCard.css';

// The draft program card in the chat (brief ai-assistant-phase-2, ADR 163). Nothing is written until Save; Save adds a NEW saved program and nothing else.
// The saved state and the rows the card showed at Save live on the turn in the chat store (so closing and reopening the sheet keeps them), not here. Days fold open (the first is open). The model's own weight guess is shown labelled and never saved; a saved weight is the person's last logged one.
export default function DraftCard({ event, names, saved = null, frozen, revision, openDays, onOpenDays, onChange, onDiscard, onSaved }: { event: DraftEvent; names: Record<string, string>; saved?: SavedDraft | null; frozen?: CardDay[]; /** What this revision changed against the draft it replaced (counts only). */ revision?: DraftChange; openDays?: number[]; onOpenDays?: (days: number[]) => void; onChange?: () => void; onDiscard: () => void; onSaved?: (saved: SavedDraft, shown: CardDay[]) => void }) {
  const cfg = useAppStore(s => s.cfg);
  const logs = useAppStore(s => s.logs);
  const programs = useAppStore(s => s.programs);
  const [localOpen, setLocalOpen] = useState<number[]>([0]);
  const open = new Set(openDays ?? localOpen); // the chat store keeps it, so reopening the sheet shows the days as they were left
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (saved) heading.current?.focus({ preventScroll: true }); }, [saved]); // the Save button is gone: focus goes to the card heading
  const [problem, setProblem] = useState('');
  const live = useMemo(() => cardDays(event.draft, cfg, logs), [event.draft, cfg, logs]);
  const days = saved && frozen ? frozen : live; // after Save the rows would resolve to library exercises: the card keeps what it showed
  const change = useMemo(() => changeView(event.request, event.draft, cfg, programs), [event.request, event.draft, cfg, programs]); // a draft made from Program A or B: what differs from it, read against the program as it is now
  const none = !!change?.ok && change.lines.length === 0;
  const issue = saved ? null : (change && !change.ok ? change.issue : null) ?? draftIssue(event.draft, cfg, names, exIdsInUse(useAppStore.getState(), cfg)); // the same check Save makes, with the exercises your programs and log use
  const adds = useMemo(() => addedNames(days), [days]);
  const count = days.reduce((n, d) => n + d.rows.length, 0);
  const toggle = (i: number) => { const n = new Set(open); if (n.has(i)) n.delete(i); else n.add(i); const next = [...n].sort((a, b) => a - b); setLocalOpen(next); onOpenDays?.(next); };
  const save = () => {
    const fail = useAppStore.getState().createProgramFromDraft(event.draft, names, change?.ok ? change.base : undefined);
    if (fail) { setProblem(fail); return; }
    const made = useAppStore.getState().library.at(-1);
    setProblem(''); if (made) onSaved?.({ id: made.id, name: made.name, added: adds.length }, live); // a saved card cannot be changed, so its Change tap ends
  };
  // From another tab the sheet closes and the tab changes in one store update, so the sheet's history entry becomes Program's (backNav.ts); Back then returns to the screen the sheet was opened over.
  // Already on Program, closing the sheet steps Back instead, which restores the address from before it (#/program/a) and would open A over the draft: the editor is pointed at the draft once that Back has landed.
  const edit = () => {
    const st = useAppStore.getState();
    const show = () => { if (saved) { st.setEdProg('L:' + saved.id); st.setEdDay(1); } navigate('program', 'replace'); };
    useAssistantChat.getState().setReturnFocus(false);
    if (st.tab === 'program') { leaveSheet(window.history, window, show, st.closeModal); return; }
    useAppStore.setState({ modal: null, tab: 'program' }); show();
  };
  return (
    <section className="draftcard" aria-label={`Draft program: ${event.draft.title}`}>
      <h3 className="draftcard-h" ref={heading} tabIndex={-1}>{event.draft.title}</h3>
      <p className="note">{days.length} days, {count} exercises, from {sourcesText(days)}.</p>
      {revision && <p className="note draftcard-change">{changeText(revision)}</p>}
      {change?.ok && (
        <div className="draftcard-changes">
          <h4 className="draftcard-chh">{change.lines.length === 0 ? 'No changes' : `${change.lines.length} change${change.lines.length === 1 ? '' : 's'} to ${change.label}`}</h4>
          {change.lines.length === 0 ? <p className="note">This draft is the same as {change.label}.</p> : <ul>{change.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>}
          <p className="note">{change.label} stays as it is: Save adds a new program. Compared with {change.label} as it is now.</p>
        </div>
      )}
      {event.note && <p className="note draftcard-left">{event.note}</p>}
      {days.map((d, i) => (
        <div key={i} className="draftcard-day">
          <button type="button" className="draftcard-dayh" aria-expanded={open.has(i)} onClick={() => toggle(i)}>
            <span>Day {i + 1}: {d.title}</span><span className="note">{d.rows.length} exercises</span><Icon name={open.has(i) ? 'chevron-up' : 'chevron-down'} />
          </button>
          {open.has(i) && (
            <ul className="draftcard-rows">
              {d.rows.map(r => (
                <li key={r.id}>
                  <span className="draftcard-name">{r.name}</span>
                  <span className="draftcard-rx">{r.rx}</span>
                  <span className={`draftcard-pill draftcard-pill-${r.source}`}>{SOURCE_PILL[r.source]}</span>
                  {r.lastLb !== null ? <span className="note">last {r.lastLb} lb (from your log)</span>
                    : r.suggestedLb !== null ? <span className="note">suggested {r.suggestedLb} lb, not saved</span> : null}
                  {r.detail && <span className="note draftcard-detail">{r.source === 'new' ? 'Proposed: ' : 'Catalog: '}{r.detail}.</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
      {/* The status region is in the page before its text, so a screen reader announces the text when it arrives. */}
      <div role="status" className="draftcard-saved">{saved && <p>Saved as “{saved.name}”.{saved.added ? ` ${saved.added} exercise${saved.added === 1 ? ' was' : 's were'} added to your library.` : ''} It is in your program library.</p>}{saved && saved.added > 0 && <p className="note">{undoLine(saved.added)}</p>}</div>
      {saved ? (
        <div className="draftcard-actions">
          <button type="button" className="btn" onClick={edit}>Open in the editor</button>
        </div>
      ) : (
        <>
          <p className="note">{MESSAGES.draftNotSaved}</p>
          {adds.length > 0 && <p className="note">{addLine(adds)}</p>}
          {(issue || problem) && <p className="notice" role="alert">{issue || problem}</p>}
          <div className="draftcard-actions">
            <button type="button" className="btn primary" disabled={!!issue || none} onClick={save}>{change ? 'Save as new program' : 'Save as a new program'}</button>
            {onChange && <button type="button" className="btn" onClick={onChange}>Change this draft</button>}
            <button type="button" className="btn" onClick={onDiscard}>Discard</button>
          </div>
        </>
      )}
    </section>
  );
}
