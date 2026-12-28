import { useState, type FormEvent } from 'react';
import { DRAFT_FORM, draftMessage, equipmentChoices } from '../../lib/assistantView.js';
import { eqName } from '../../lib/equipment.js';
import { progName } from '../../lib/logic.js';
import { useAssistantChat } from '../../store/assistantChat.js';
import { useAppStore } from '../../store/useAppStore.js';
import Sheet from '../Sheet.jsx';
import './DraftForm.css';

// The "Draft a program" request form (brief ai-assistant-phase-2): a sheet that writes one ordinary chat message, so typing a request and using the form are one code path.
// It opens as the `draftform` modal in place of the assistant sheet (one modal at a time) and puts the assistant sheet back when it is sent or cancelled; the question goes through the chat store, so
// it does not depend on the sheet that opened the form. Back, Escape and the scrim close it for good (the conversation stays in memory).
export default function DraftForm() {
  const cfg = useAppStore(s => s.cfg);
  const back = () => useAppStore.getState().openModal({ type: 'assistant' }); // a swap, never close then open (that would add and take back a history step)
  const choices = equipmentChoices(cfg, id => eqName(cfg, id));
  const [start, setStart] = useState<'' | 'A' | 'B'>('');
  const base = start || undefined; // Program A or B: the assistant changes a copy of it (the server reads the program itself)
  const [goal, setGoal] = useState('');
  const [days, setDays] = useState(4);
  const [minutes, setMinutes] = useState(60);
  const [eq, setEq] = useState<string[]>([]);
  const [avoid, setAvoid] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = draftMessage({ goal, days, minutes, equipment: eq, equipmentNames: eq.map(id => eqName(cfg, id)).filter(Boolean), avoid, ...(base ? { base } : {}) });
    back();
    void useAssistantChat.getState().send(text, base ? { base } : undefined);
  };
  const tick = (id: string) => setEq(l => (l.includes(id) ? l.filter(x => x !== id) : [...l, id]));
  return (
    <Sheet as="form" onSubmit={submit} className="draftform">
      <h2 className="cond">Draft a program</h2>
      <p className="note">{base ? `It reads ${progName(cfg, base)} and shows a changed copy with what differs. Save adds the copy as a new program; ${progName(cfg, base)} stays as it is.` : 'It builds the draft from your library, the exercise catalog and a few new exercises it proposes; Save adds those to your library.'} Nothing is saved until you tap Save on the draft. Cost: {DRAFT_FORM.cost}.</p>
      <label htmlFor="df-start">Start from</label>
      <select id="df-start" value={start} onChange={e => setStart(e.target.value as '' | 'A' | 'B')}>
        {DRAFT_FORM.startFrom.map(o => <option key={o.id} value={o.id}>{o.id ? progName(cfg, o.id) : o.label}</option>)}
      </select>
      <label htmlFor="df-goal">{base ? 'What should change?' : 'Goal'}</label>
      <input id="df-goal" type="text" maxLength={base ? DRAFT_FORM.changeMax : DRAFT_FORM.goalMax} value={goal} placeholder={base ? 'For example swap the barbell bench for dumbbell press' : 'For example build muscle'} onChange={e => setGoal(e.target.value)} />
      {!base && <>
      <div className="draftform-row">
        <div>
          <label htmlFor="df-days">Days a week</label>
          <select id="df-days" value={days} onChange={e => setDays(Number(e.target.value))}>{DRAFT_FORM.days.map(d => <option key={d} value={d}>{d}</option>)}</select>
        </div>
        <div>
          <label htmlFor="df-min">Session length</label>
          <select id="df-min" value={minutes} onChange={e => setMinutes(Number(e.target.value))}>{DRAFT_FORM.minutes.map(m => <option key={m} value={m}>{m} minutes</option>)}</select>
        </div>
      </div>
      <fieldset className="draftform-eq">
        <legend>Equipment you have (none ticked: all of it)</legend>
        {choices.map(c => <label key={c.id} className="draftform-tick"><input type="checkbox" checked={eq.includes(c.id)} onChange={() => tick(c.id)} /> {c.name}</label>)}
      </fieldset>
      </>}
      <label htmlFor="df-avoid">Things to avoid (optional)</label>
      <textarea id="df-avoid" rows={2} maxLength={DRAFT_FORM.avoidMax} value={avoid} aria-describedby="df-count" placeholder="For example overhead pressing" onChange={e => setAvoid(e.target.value)} />
      <span id="df-count" className="note">{DRAFT_FORM.avoidMax - avoid.length} characters left</span>
      <p className="note">{DRAFT_FORM.sent}</p>
      <div className="actions">
        <button type="button" className="btn" onClick={back}>Cancel</button>
        <button type="submit" className="btn primary" disabled={!!base && !goal.trim()}>Draft it</button>
      </div>
    </Sheet>
  );
}
