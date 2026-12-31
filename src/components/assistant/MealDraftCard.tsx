import { useMemo, useState } from 'react';
import type { MealDraftEvent } from '../../shared/mealDraft.js';
import { mealCardRows, mealDraftSeed } from '../../lib/mealDraftSeed.js';
import { useAppStore } from '../../store/useAppStore.js';
import './MealDraftCard.css';

// The meal draft card in the chat (brief meal-assistant-draft, ADR 196). It lists the saved foods the assistant picked and their amounts, with no calories: the numbers appear only in Combine foods,
// which the app adds up from the saved foods. Nothing is logged by this card; Review opens Combine foods filled in, and Log there is the only thing that writes.
export default function MealDraftCard({ event, onDiscard }: { event: MealDraftEvent; onDiscard: () => void }) {
  const recipes = useAppStore(s => s.recipes);
  const [problem, setProblem] = useState('');
  const { rows, unusable } = useMemo(() => mealCardRows(event, recipes), [event, recipes]);
  const review = () => {
    const seed = mealDraftSeed(event, recipes);
    if (!seed.lines.length) { setProblem('None of these foods can be added now. Check that they are still saved and have calories and protein.'); return; }
    setProblem('');
    useAppStore.getState().openModal({ type: 'nbplate', ...(event.day ? { day: event.day } : {}), ...(event.slot ? { meal: event.slot } : {}), draftSeed: { lines: seed.lines, name: event.name ?? '', left: seed.left } });
  };
  return (
    <section className="mealcard" aria-label="Meal draft">
      <h3 className="mealcard-h">Meal draft{event.name ? `: ${event.name}` : ''}</h3>
      {rows.length > 0 && (
        <ul className="mealcard-rows" aria-label="Foods in this draft">
          {rows.map(r => <li key={r.id}><span>{r.name}</span><span className="mealcard-amt">{r.amount}</span></li>)}
        </ul>
      )}
      {unusable.length > 0 && <p className="note">Can’t be added now: {unusable.join(', ')}.</p>}
      {event.notSaved.length > 0 && <p className="note">Not saved yet: {event.notSaved.join(', ')}. Add {event.notSaved.length === 1 ? 'it' : 'them'} in Foods, then ask again.</p>}
      <p className="note">Combine foods adds up the calories. Nothing is logged until you tap Log there.</p>
      {problem && <p className="note" role="alert">{problem}</p>}
      <div className="actions">
        <button type="button" className="btn primary" onClick={review}>Review in Combine foods</button>
        <button type="button" className="btn" onClick={onDiscard}>Discard</button>
      </div>
    </section>
  );
}
