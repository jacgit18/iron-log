import { useState } from 'react';
import { stepInfo, stepLabel } from '../../shared/stretchSteps.js';
import type { Stretch } from '../../types.ts';
import WatchLink from '../WatchLink.jsx';
import './StepMarker.css';

/** The progression marker under a stretch that has steps: "Step n of N · name", a thin bar, Back and Next, and All steps. The day's tick box is the row's own and is unaffected. */
export default function StepMarker({ item, d, onMove }: { item: Pick<Stretch, 'id' | 'n' | 'steps' | 'step'>; d: number; onMove: (dir: number) => void }) {
  const info = stepInfo(item);
  const [all, setAll] = useState(false);
  const [live, setLive] = useState(false); // the same step shows on every day, so only the column being used announces a change (not up to seven at once)
  if (!info) return null;
  const listId = `sstep-list-${d}-${item.id}`;
  return (
    <div className="stepmark" data-step={info.step} onFocus={() => setLive(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setLive(false); }}>
      <div className="stepline">
        <span className="steppill" id={`sstep-${d}-${item.id}`} {...(live ? { role: 'status' } : {})}>{stepLabel(info)}</span>
        {info.url && <WatchLink url={info.url} name={`step ${info.step}, ${info.name}`} size="icon" />}
        <button type="button" className="btn sm ghost" id={`sstepback-${d}-${item.id}`} aria-disabled={info.first} aria-label={`Back one step, ${item.n}`} onClick={() => { if (!info.first) onMove(-1); }}>Back</button>
        <button type="button" className="btn sm" id={`sstepnext-${d}-${item.id}`} aria-disabled={info.last} aria-label={`Next step, ${item.n}`} onClick={() => { if (!info.last) onMove(1); }}>Next</button>
      </div>
      <div className="stepbar" aria-hidden="true"><i style={{ width: `${info.pct}%` }} /></div>
      <button type="button" className="btn sm ghost stepall" id={`sstepall-${d}-${item.id}`} aria-expanded={all} {...(all ? { 'aria-controls': listId } : {})} aria-label={`All steps, ${item.n}`} onClick={() => setAll(a => !a)}>All steps</button>
      {all && (
        <ol className="steplist" id={listId} aria-label={`Steps of ${item.n}`}>
          {info.steps.map((s, i) => <li key={i} className={i + 1 === info.step ? 'cur' : undefined} aria-current={i + 1 === info.step ? 'step' : undefined}><span>{s.n}</span>{s.url && <WatchLink url={s.url} name={`step ${i + 1}, ${s.n}`} size="icon" />}</li>)}
        </ol>
      )}
    </div>
  );
}
