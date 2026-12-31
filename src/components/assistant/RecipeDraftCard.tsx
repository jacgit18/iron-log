import { useState } from 'react';
import { canPrice, numbersLine, priceLine, type Price } from '../../lib/recipeDraftState.js';
import type { RecipeDraftEvent } from '../../shared/recipeDraft.js';
import { useAppStore } from '../../store/useAppStore.js';
import './RecipeDraftCard.css';

// The recipe draft card in the chat (brief recipe-draft, ADR 205, card A): a name, how many it serves, the ingredient lines, the steps folded away and the numbers per serving. The numbers are never the assistant's:
// the chat store sends the lines through Fill nutrition (USDA rows) once, automatically, and the card shows what came back, marked Estimated. A failed or capped fill leaves a card without numbers that still saves.
// Nothing is written until you tap Save to Recipes (one custom recipe, the usual Removed with Undo in Recipes undoes it); Discard writes nothing.
export interface RecipeCardTurn { event: RecipeDraftEvent; saved?: boolean; tried?: boolean; price?: Price }
export default function RecipeDraftCard({ turn, onSaved, onDiscard, onPrice }: { turn: RecipeCardTurn; onSaved: () => void; onDiscard: () => void; onPrice: () => void }) {
  const { event, price, saved } = turn;
  const [problem, setProblem] = useState('');
  const [withNumbers, setWithNumbers] = useState<boolean | null>(null);
  const save = () => {
    const err = useAppStore.getState().addRecipeDraft(event, price);
    if (err) { setProblem(err); return; }
    setProblem('');
    setWithNumbers(price?.s === 'done');
    onSaved();
  };
  const line = priceLine(price, turn.tried === true);
  return (
    <section className="rdcard" aria-label="Recipe draft">
      <div className="rdcard-top">
        <h3 className="rdcard-h">{event.name}</h3>
        <span className="pill">{saved ? 'Saved' : 'Not saved yet'}</span>
      </div>
      <p className="note">Serves {event.servings}{event.minutes ? ` · ${event.minutes} min` : ''}. A draft the assistant wrote, not from a website or a book: check it before you cook.</p>
      <ul className="rdcard-ing" aria-label="Ingredients">
        {event.lines.map((l, i) => <li key={i}>{l}</li>)}
      </ul>
      {event.extra > 0 && <p className="note">{event.extra} more ingredient{event.extra === 1 ? ' was' : 's were'} left out: a recipe here holds 20.</p>}
      {event.steps.length > 0 && (
        <details className="rdcard-steps">
          <summary>Steps ({event.steps.length})</summary>
          <ol>{event.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
        </details>
      )}
      <div className="rdcard-nums" role="status">
        {price?.s === 'done' && <p className="rdcard-big">{numbersLine(price.filled)}</p>}
        {line && <p className="note">{line}</p>}
      </div>
      {canPrice(price, turn.tried === true) && !saved && <button type="button" className="btn sm" onClick={onPrice}>Work out the numbers</button>}
      {problem && <p className="note rdcard-err" role="alert">{problem}</p>}
      {saved
        ? <p className="note" role="status">Saved to Recipes{withNumbers === false || (withNumbers === null && price?.s !== 'done') ? ', without numbers' : ''}. You can change it there.</p>
        : (
          <div className="actions">
            <button type="button" className="btn primary" onClick={save}>Save to Recipes</button>
            <button type="button" className="btn" onClick={onDiscard}>Discard</button>
          </div>
        )}
    </section>
  );
}
