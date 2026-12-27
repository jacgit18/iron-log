import { useEffect, useMemo, useRef, useState } from 'react';
import { cardDays, draftIssue } from '../../lib/draftProgram.js';
import type { DraftEvent } from '../../lib/assistantClient.js';
import { MESSAGES } from '../../lib/assistantView.js';
import { useAppStore } from '../../store/useAppStore.js';
import Icon from '../Icon.jsx';
import { navigate } from '../useRoute.js';
import './DraftCard.css';

// The draft program card in the chat (brief ai-assistant-phase-2, ADR 163). Nothing is written until Save; Save adds a NEW saved program and nothing else.
// Days fold open (the first is open). The model's own weight guess is shown labelled and never saved; a saved weight is the person's last logged one.
export default function DraftCard({ event, names, onChange, onDiscard, onSaved }: { event: DraftEvent; names: Record<string, string>; onChange?: () => void; onDiscard: () => void; onSaved?: () => void }) {
  const cfg = useAppStore(s => s.cfg);
  const logs = useAppStore(s => s.logs);
  const [open, setOpen] = useState<Set<number>>(() => new Set([0]));
  const [saved, setSaved] = useState<{ id: string; name: string } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (saved) heading.current?.focus({ preventScroll: true }); }, [saved]); // the Save button is gone: focus goes to the card heading
  const [problem, setProblem] = useState('');
  const days = useMemo(() => cardDays(event.draft, cfg, logs), [event.draft, cfg, logs]);
  const issue = saved ? null : draftIssue(event.draft, cfg, names);
  const count = days.reduce((n, d) => n + d.rows.length, 0);
  const toggle = (i: number) => setOpen(o => { const n = new Set(o); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  const save = () => {
    const fail = useAppStore.getState().createProgramFromDraft(event.draft, names);
    if (fail) { setProblem(fail); return; }
    const made = useAppStore.getState().library.at(-1);
    setProblem(''); setSaved(made ? { id: made.id, name: made.name } : null); onSaved?.(); // a saved card cannot be changed, so its Change tap ends
  };
  const edit = () => { if (saved) { useAppStore.getState().setEdProg('L:' + saved.id); useAppStore.getState().setEdDay(1); } navigate('program', 'push'); useAppStore.getState().setTab('program'); };
  return (
    <section className="draftcard" aria-label={`Draft program: ${event.draft.title}`}>
      <h3 className="draftcard-h" ref={heading} tabIndex={-1}>{event.draft.title}</h3>
      <p className="note">{days.length} days, {count} exercises, from your own library.</p>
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
                  {r.lastLb !== null ? <span className="note">last {r.lastLb} lb (from your log)</span>
                    : r.suggestedLb !== null ? <span className="note">suggested {r.suggestedLb} lb, not saved</span> : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
      {/* The status region is in the page before its text, so a screen reader announces the text when it arrives. */}
      <div role="status" className="draftcard-saved">{saved && <p>Saved as “{saved.name}”. It is in your program library.</p>}</div>
      {saved ? (
        <div className="draftcard-actions">
          <button type="button" className="btn" onClick={edit}>Open in the editor</button>
        </div>
      ) : (
        <>
          <p className="note">{MESSAGES.draftNotSaved}</p>
          {(issue || problem) && <p className="notice" role="alert">{issue || problem}</p>}
          <div className="draftcard-actions">
            <button type="button" className="btn primary" disabled={!!issue} onClick={save}>Save as a new program</button>
            {onChange && <button type="button" className="btn" onClick={onChange}>Change this draft</button>}
            <button type="button" className="btn" onClick={onDiscard}>Discard</button>
          </div>
        </>
      )}
    </section>
  );
}
