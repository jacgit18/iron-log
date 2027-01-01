import { useEffect, useRef } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { useToday } from '../../store/useToday.js';
import { weekStartOf, ymd, fmtShort } from '../../shared/dates.js';
import { bwSorted, fmtLb } from '../../lib/body.js';
import './BodyWeightRow.css';

// The Board asks for this week's weigh-in. Once it is saved the row is gone (Board.tsx decides, lib/body.ts showBodyRow): the notice offers Undo,
// and Progress is where a saved one is deleted. The typed number is in the store, so it survives the row moving at 700px and comes back on Undo.
export default function BodyWeightRow() {
  const body = useAppStore(s => s.body);
  const weekStart = useAppStore(s => s.weekStart);
  const saveBodyWeight = useAppStore(s => s.saveBodyWeight);
  const setBwDraft = useAppStore(s => s.setBwDraft);
  const clearBwFocus = useAppStore(s => s.clearBwFocus);
  const draft = useAppStore(s => s.bwDraft);
  const today = useToday(s => s.today);
  const input = useRef<HTMLInputElement>(null);

  const wk = ymd(weekStart);
  const mine = draft.wk === wk; // it starts empty again in another week
  const value = mine ? draft.value : '';
  const focus = mine && !!draft.focus;
  useEffect(() => { if (focus) { input.current?.focus(); clearBwFocus(); } }, [focus, clearBwFocus]);
  const prevList = bwSorted(body).filter(e => e.wk < wk); const prev = prevList[prevList.length - 1] || null;
  // The week part is dropped on phones (the week bar above already says which week it is).
  const sub = wk === ymd(weekStartOf(today)) ? ' this week' : `, week of ${fmtShort(weekStart)}`;

  return (
    <form className="bwrow" noValidate onSubmit={e => { e.preventDefault(); saveBodyWeight(value); }}>
      <label className="bwl" htmlFor="bw-in">Body weight<span className="bwsub">{sub}</span></label>
      <span className="bwin">
        <input ref={input} id="bw-in" type="number" inputMode="decimal" step="any" min="0" value={value}
          onChange={e => setBwDraft(e.target.value)} placeholder={prev ? fmtLb(prev.w) : 'lb'} aria-label={`Body weight${sub} in pounds`} /> lb
      </span>
      <button type="submit" className="btn sm primary">Save</button>
    </form>
  );
}
