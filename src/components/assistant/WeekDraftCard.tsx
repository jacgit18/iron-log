import { useMemo, useState } from 'react';
import type { AddedItem } from '../../lib/weekDraftApply.js';
import { skipText, weekCardDays } from '../../lib/weekDraftCard.js';
import type { WeekDraftEvent } from '../../shared/weekDraft.js';
import { useAppStore } from '../../store/useAppStore.js';
import './WeekDraftCard.css';

// The week draft card in the chat (brief assistant-week-draft, ADR 203, layout A). It lists the days with the saved recipes the assistant picked and what each day adds up to, worked out here from your own recipes
// and plan. Nothing is written until you tap Add to plan; that is the only write, it adds every item or none, and Undo takes out exactly what it added (until the sheet is closed).
export default function WeekDraftCard({ event, done, onDiscard, onAdded }: { event: WeekDraftEvent; done: boolean; onDiscard: () => void; onAdded: () => void }) {
  const recipes = useAppStore(s => s.recipes);
  const plan = useAppStore(s => s.cfg.diet?.plan);
  const [problem, setProblem] = useState('');
  const [added, setAdded] = useState<{ items: AddedItem[]; skipped: string[] } | null>(null);
  const [undone, setUndone] = useState(false);
  const days = useMemo(() => weekCardDays(event, recipes, plan ?? {}), [event, recipes, plan]);
  const add = () => {
    const r = useAppStore.getState().addWeekDraft(event.items);
    if (r.error) { setProblem(r.error); return; }
    setProblem('');
    setAdded({ items: r.added, skipped: r.skipped.map(skipText) });
    onAdded();
  };
  const undo = () => { useAppStore.getState().undoWeekDraft(added?.items ?? []); setUndone(true); };
  const finished = done || added !== null;
  return (
    <section className="weekcard" aria-label="Week draft">
      <h3 className="weekcard-h">Week draft{event.name ? `: ${event.name}` : ''}</h3>
      <p className="note">{finished ? (undone ? 'Taken out of your plan again.' : 'Added to your plan.') : 'Nothing is added until you tap Add to plan.'}</p>
      <ul className="weekcard-days" aria-label="Days in this draft">
        {days.map(d => (
          <li key={d.day} className="weekcard-day">
            <div className="weekcard-dh"><b>{d.label}</b><span>{d.totals}</span></div>
            <ul className="weekcard-rows">
              {d.rows.map(r => <li key={r.slot}><span><span className="weekcard-slot">{r.slot}</span>{r.name}</span><span className="weekcard-amt">{r.portion}</span></li>)}
            </ul>
          </li>
        ))}
      </ul>
      {event.skipped.length > 0 && (
        <div className="weekcard-skips">
          <p className="note"><b>Skipped</b></p>
          {event.skipped.map((s, i) => <p key={i} className="note">{skipText(s)}</p>)}
        </div>
      )}
      {event.notSaved.length > 0 && <p className="note">Not saved yet: {event.notSaved.join(', ')}. Add {event.notSaved.length === 1 ? 'it' : 'them'} in Foods, then ask again.</p>}
      {problem && <p className="note weekcard-err" role="alert">{problem}</p>}
      {added && !undone && (
        <p className="note" role="status">Added {added.items.length} to your plan.{added.skipped.length > 0 ? ` Left out now: ${added.skipped.join('; ')}.` : ''} <button type="button" className="btn sm" onClick={undo}>Undo</button></p>
      )}
      {!finished && (
        <div className="actions">
          <button type="button" className="btn primary" onClick={add}>Add to plan</button>
          <button type="button" className="btn" onClick={onDiscard}>Discard</button>
        </div>
      )}
    </section>
  );
}
