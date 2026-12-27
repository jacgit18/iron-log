import { useState } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { DAY_NAMES } from '../../shared/dates.js';
import { DAYS7 } from '../../lib/stretches.js';
import { stretchIdeaDays } from '../../lib/ideaKinds.js';
import Sheet from '../Sheet.jsx';
import '../Pill.css';
import './MoveSheet.css';
import './IdeaAddSheet.css';

// Board > Ideas to try > Stretches > Add: "This week only" (a weekday; adds a one-day row to the week you are viewing) or "Every week",
// which opens the New stretch form filled from the idea, where How often is chosen.
export default function StretchIdeaAddSheet({ id }: { id: string }) {
  const idea = useAppStore(s => s.stretchExps.find(x => x.id === id));
  const added = useAppStore(s => s.strWeek.extra);
  const [mode, setMode] = useState<'week' | 'every'>('week');
  if (!idea) return null;
  const on = stretchIdeaDays(added, idea.n);
  const addDay = (d: number) => { const st = useAppStore.getState(); st.addStretchToDay(id, d); st.closeModal(); };
  return (
    <Sheet>
      <h2 className="cond">Add {idea.n}</h2>
      <div className="iaseg" role="group" aria-label="When to add it">
        <button type="button" className="pillbtn" aria-pressed={mode === 'week'} onClick={() => setMode('week')}>This week only</button>
        <button type="button" className="pillbtn" aria-pressed={mode === 'every'} onClick={() => setMode('every')}>Every week</button>
      </div>
      {mode === 'week' ? (
        <>
          <p className="note iahelp">Adds it to the week you are viewing. Next week it is gone.</p>
          <div className="mvs-label" id="sia-day">Day</div>
          <div className="mvs-chips rowdays" role="group" aria-labelledby="sia-day">
            {DAYS7.map(d => (
              <button key={d} type="button" className={`pillbtn iaday${on.includes(d) ? ' on' : ''}`} aria-label={DAY_NAMES[d]} aria-pressed={on.includes(d)} onClick={() => addDay(d)}>
                <span>{DAY_NAMES[d].slice(0, 3)}</span>{on.includes(d) ? <small>On</small> : null}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="note iahelp">Opens the new stretch form with this idea filled in. You choose how often there.</p>
          <div className="actions">
            <button type="button" className="btn primary" onClick={() => useAppStore.getState().openModal({ type: 'stretch', fromExp: id })}>Continue</button>
          </div>
        </>
      )}
      <div className="actions">
        <button type="button" className="btn" onClick={() => useAppStore.getState().closeModal()}>Close</button>
      </div>
    </Sheet>
  );
}
