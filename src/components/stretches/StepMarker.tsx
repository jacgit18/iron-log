import { useState } from 'react';
import { stepInfo } from '../../shared/stretchSteps.js';
import type { Stretch } from '../../types.ts';
import Icon from '../Icon.jsx';
import WatchLink from '../WatchLink.jsx';
import './StepMarker.css';

/** The progression marker under a stretch that has steps (layout A): "Step n of N", the current step's name with its play button and round Back and Next, a segmented track, and All steps. The day's tick box is the row's own and is unaffected. */
export default function StepMarker({ item, d, onMove }: { item: Pick<Stretch, 'id' | 'n' | 'steps' | 'step'>; d: number; onMove: (dir: number) => void }) {
  const info = stepInfo(item);
  const [all, setAll] = useState(false);
  const [live, setLive] = useState(false); // the same step shows on every day, so only the column being used announces a change (not up to seven at once)
  if (!info) return null;
  const listId = `sstep-list-${d}-${item.id}`;
  return (
    <div className="stepmark" data-step={info.step} onFocus={() => setLive(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setLive(false); }}>
      <span className="stepcap" id={`sstep-${d}-${item.id}`} {...(live ? { role: 'status' } : {})}>Step {info.step} of {info.total}<span className="vh"> · {info.name}</span></span>
      <div className="stepline">
        <span className="stepname">{info.name}</span>
        <div className="stepctl">
          {info.url && <WatchLink url={info.url} name={`step ${info.step}, ${info.name}`} size="icon" />}
          <button type="button" className="stepnav" id={`sstepback-${d}-${item.id}`} aria-disabled={info.first} aria-label={`Back one step, ${item.n}`} onClick={() => { if (!info.first) onMove(-1); }}><Icon name="chevron-left" /></button>
          <button type="button" className="stepnav" id={`sstepnext-${d}-${item.id}`} aria-disabled={info.last} aria-label={`Next step, ${item.n}`} onClick={() => { if (!info.last) onMove(1); }}><Icon name="chevron-right" /></button>
        </div>
      </div>
      <div className="steptrack" aria-hidden="true">{info.steps.map((_, i) => <i key={i} className={i + 1 < info.step ? 'dn' : i + 1 === info.step ? 'cur' : undefined} />)}</div>
      <button type="button" className="stepall" id={`sstepall-${d}-${item.id}`} aria-expanded={all} {...(all ? { 'aria-controls': listId } : {})} aria-label={`All steps, ${item.n}`} onClick={() => setAll(a => !a)}>All steps<Icon name={all ? 'chevron-up' : 'chevron-down'} /></button>
      {all && (
        <ol className="steplist" id={listId} aria-label={`Steps of ${item.n}`}>
          {info.steps.map((s, i) => <li key={i} className={i + 1 < info.step ? 'dn' : i + 1 === info.step ? 'cur' : undefined} aria-current={i + 1 === info.step ? 'step' : undefined}><span className="stepnum" aria-hidden="true">{i + 1 < info.step ? <Icon name="check" /> : i + 1}</span><span className="steptx">{i + 1 < info.step && <span className="vh">Done: </span>}{s.n}</span>{s.url && <WatchLink url={s.url} name={`step ${i + 1}, ${s.n}`} size="icon" />}</li>)}
        </ol>
      )}
    </div>
  );
}
