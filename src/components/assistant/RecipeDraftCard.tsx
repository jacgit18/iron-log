import { useState } from 'react';
import { unitWord } from '../../lib/foodUnit.js';
import { proteinToday } from '../../lib/proteinToday.js';
import { canPrice, numbersLine, priceLine, savedLine, suggestUsual, typedUsual } from '../../lib/recipeDraftState.js';
import { ymd } from '../../shared/dates.js';
import { RECIPE_CATEGORY_LABEL } from '../../shared/recipes.js';
import type { RecipeCard } from '../../store/assistantChat.js';
import { useAppStore } from '../../store/useAppStore.js';
import './RecipeDraftCard.css';

// The recipe draft card in the chat (brief recipe-draft, ADR 205, card A): a name, how many it serves, the ingredient lines, the steps folded away and the numbers per serving. The numbers are never the assistant's:
// the chat store sends the lines through Fill nutrition (USDA rows) once, automatically, and the card shows what came back, marked Estimated. A failed or capped fill leaves a card without numbers that still saves.
// Nothing is written until you tap Save to Recipes (one custom recipe, the usual Removed with Undo in Recipes undoes it); Discard writes nothing.
export default function RecipeDraftCard({ turn, onSaved, onDiscard, onPrice, onUsual }: { turn: RecipeCard; onSaved: () => void; onDiscard: () => void; onPrice: () => void; onUsual: (usual: number) => void }) {
  const { event, price, saved } = turn;
  const [problem, setProblem] = useState('');
  const [withNumbers, setWithNumbers] = useState<boolean | null>(null);
  const recipes = useAppStore(s => s.recipes);
  const cfg = useAppStore(s => s.cfg);
  const diet = useAppStore(s => s.diet);
  const body = useAppStore(s => s.body);
  const [typed, setTyped] = useState<string | null>(null); // what is in the box while it is being typed
  const [day] = useState(() => ymd(new Date()));
  const protein = price?.s === 'done' ? price.filled.p : null;
  const today = protein === null ? null : proteinToday({ cfg, entries: diet, recipes, body, today: day });
  const suggested = protein === null ? null : suggestUsual(event, protein, today!.target);
  const usual = turn.usual ?? event.usual ?? suggested;
  const piece = (n: number) => (event.unit ? unitWord(n, event) : n === 1 ? 'serving' : 'servings');
  const save = () => {
    const err = useAppStore.getState().addRecipeDraft(event, price, usual);
    if (err) { setProblem(err); return; }
    setProblem('');
    setWithNumbers(price?.s === 'done');
    onSaved();
  };
  const line = priceLine(price, turn.tried === true, event.unit);
  const missed = price?.s === 'done' || price?.s === 'none' ? price.missed : undefined;
  const savedName = (i: number) => { const id = event.links?.find(k => k.i === i)?.id; return id ? recipes.find(r => r.id === id)?.n : undefined; };
  return (
    <section className="rdcard" aria-label={`Recipe draft: ${event.name}`}>
      <div className="rdcard-top">
        <h3 className="rdcard-h">{event.name}</h3>
        <span className="pill">{saved ? 'Saved' : 'Not saved yet'}</span>
      </div>
      <p className="note"><span className="pill">{RECIPE_CATEGORY_LABEL[event.cat ?? 'other']}</span> {event.unit ? `Makes ${event.servings} ${piece(event.servings)}` : `Serves ${event.servings}`}{event.minutes ? ` · ${event.minutes} min` : ''}. A draft the assistant wrote, not from a website or a book: check it before you cook.</p>
      <ul className="rdcard-ing" aria-label="Ingredients">
        {event.lines.map((l, i) => <li key={i}>{l}{savedName(i) && <span className="note"> · your saved {savedName(i)}</span>}</li>)}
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
        {missed && price?.s === 'done' && <p className="note">Not counted: {missed.join('; ')}.</p>}
        {protein !== null && <p className="note">{protein} g of protein per {piece(1)}.{suggested !== null && today?.target ? ` About a third of your ${today.target} g a day is ${suggested} ${piece(suggested)}.` : ''}{today?.left != null ? (today.left > 0 ? ` ${today.left} g of protein left today.` : ' Today’s protein target is reached.') : ''}</p>}
      </div>
      {!saved && (usual !== null && usual !== undefined || protein !== null) && (
        <label className="rdcard-usual">
          <span>Usual amount ({piece(2)})</span>
          <input inputMode="decimal" value={typed ?? (usual ?? 1)} onChange={e => { setTyped(e.target.value); const n = typedUsual(e.target.value); if (n !== null) onUsual(n); }} onBlur={() => setTyped(null)} />
        </label>
      )}
      {canPrice(price, turn.tried === true) && !saved && <button type="button" className="btn sm" onClick={onPrice}>Work out the numbers</button>}
      {problem && <p className="note rdcard-err" role="alert">{problem}</p>}
      {saved
        ? <p className="note" role="status">{savedLine(withNumbers, price)}</p>
        : (
          <div className="actions">
            <button type="button" className="btn primary" onClick={save} disabled={price?.s === 'pricing'}>Save to Recipes</button>
            <button type="button" className="btn" onClick={onDiscard}>Discard</button>
          </div>
        )}
    </section>
  );
}
