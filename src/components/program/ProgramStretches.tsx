import { useEffect, useRef, useState } from 'react';
import type { Stretch, StretchPhase } from '../../types.ts';
import { useAppStore } from '../../store/useAppStore.js';
import { canMoveStretch, movePhaseLabel, otherPhase, programDayName, programStretches, SHARED_NOTE, stepsToShownNeighbour, type StretchGroup } from '../../lib/programStretches.js';
import { OCCASIONAL, stretchDaysLabel, WARM_GROUP } from '../../lib/stretches.js';
import Icon from '../Icon.jsx';
import RemovedNotice from '../RemovedNotice.jsx';
import { useWide } from './useWide.js';
import './ProgramStretches.css';

const howLabel = (s: Stretch) => stretchDaysLabel(s) ?? (s.tier === 'secondary' ? OCCASIONAL : 'Every day');

// The Stretches section of a Program day: the stretches of that weekday, Pre-workout then Post-workout, editable here. One shared list for every program.
// Rows are always editable here; a rows-editable prop for the merged Board is left for that step.
function StretchRowEdit({ s, items, dayNo, onMoved }: { s: Stretch; items: Stretch[]; dayNo: number; onMoved: (id: string) => void }) {
  const st = useAppStore.getState();
  const move = movePhaseLabel(s);
  return (
    <li className="pstr-row">
      <div className="pstr-main">
        <b className="pstr-name">{s.n}</b>
        <span className="pstr-how">{howLabel(s)}</span>
      </div>
      <div className="pstr-btns">
        <button type="button" className="btn sm" id={`pstr-edit-${s.id}`} aria-label={`Edit ${s.n}`} onClick={() => { if (!st.blocked()) st.openModal({ type: 'stretch', id: s.id }); }}>Edit</button>
        <button type="button" className="btn sm ghost pstr-phase" id={`pstr-phase-${s.id}`} aria-label={`${move}: ${s.n}`} onClick={() => { const was = useAppStore.getState().stretches; st.setStretchPhase(s.id, otherPhase(s)); if (useAppStore.getState().stretches !== was) onMoved(s.id); }}>{move}</button>
        <button type="button" className="btn sm ghost pstr-ico" id={`pstr-up-${s.id}`} aria-label={`Move ${s.n} up`} aria-disabled={!canMoveStretch(items, s.id, -1, dayNo)} onClick={() => { for (let n = stepsToShownNeighbour(items, s.id, -1, dayNo); n > 0; n--) st.moveStretch(s.id, -1); }}><Icon name="chevron-up" /></button>
        <button type="button" className="btn sm ghost pstr-ico" id={`pstr-down-${s.id}`} aria-label={`Move ${s.n} down`} aria-disabled={!canMoveStretch(items, s.id, 1, dayNo)} onClick={() => { for (let n = stepsToShownNeighbour(items, s.id, 1, dayNo); n > 0; n--) st.moveStretch(s.id, 1); }}><Icon name="chevron-down" /></button>
      </div>
    </li>
  );
}

function Groups({ groups, items, dayNo, pill, onMoved }: { groups: StretchGroup[]; items: Stretch[]; dayNo: number; pill?: string; onMoved: (id: string) => void }) {
  return (
    <>
      {groups.map(g => (
        <div key={g.name} className={`pstr-group${g.name === WARM_GROUP ? ' warm' : ''}`} role="group" aria-label={pill ? `${g.name}, ${pill}` : g.name}>
          <div className="pstr-gname"><span className="tag">{g.name}</span>{pill && <span className="pstr-pill">{pill}</span>}</div>
          <ul className="pstr-list">{g.items.map(i => <StretchRowEdit key={i.id} s={i} items={items} dayNo={dayNo} onMoved={onMoved} />)}</ul>
        </div>
      ))}
    </>
  );
}

export default function ProgramStretches({ dayNo }: { dayNo: number }) {
  const items = useAppStore(s => s.stretches);
  const wide = useWide();
  const dayName = programDayName(dayNo);
  const sections = programStretches(items, dayNo);
  const [open, setOpen] = useState<Record<string, boolean>>({}); // the phone's Occasional fold, per section; closed on each visit
  // Moving a stretch to the other phase takes its row to the other section, so focus goes to its button there.
  const focusId = useRef<string | null>(null);
  useEffect(() => { if (focusId.current) { document.getElementById(`pstr-phase-${focusId.current}`)?.focus(); focusId.current = null; } }, [items]);
  const onMoved = (id: string) => { focusId.current = id; };
  const add = (phase: StretchPhase) => { const st = useAppStore.getState(); if (!st.blocked()) st.openModal({ type: 'stretch', phase }); };
  return (
    <section className="panel edpanel pstr" aria-labelledby="pstr-title">
      <h2 id="pstr-title">Stretches · {dayName}</h2>
      <p className="note">{SHARED_NOTE}</p>
      <RemovedNotice scope="stretches" />
      {!items.length && <p className="note">No stretches yet. Use + New stretch.</p>}
      {sections.map(sec => (
        <div key={sec.phase} className="pstr-sec" role="group" aria-labelledby={`pstr-h-${sec.phase}`}>
          <div className="pstr-head">
            <h3 id={`pstr-h-${sec.phase}`}>{sec.head}</h3>
            <button type="button" className="btn sm" id={`pstr-add-${sec.phase}`} aria-label={`New stretch, ${sec.head.toLowerCase()}`} onClick={() => add(sec.phase)}>+ New stretch</button>
          </div>
          {sec.empty && <p className="note pstr-empty">{sec.empty}</p>}
          <Groups dayNo={dayNo} groups={sec.groups} items={items} onMoved={onMoved} />
          {sec.occasional.length > 0 && (wide
            ? <Groups dayNo={dayNo} groups={sec.occasional} items={items} pill={OCCASIONAL} onMoved={onMoved} />
            : (
              <>
                <button type="button" className="pstr-fold" id={`pstr-fold-${sec.phase}`} aria-expanded={!!open[sec.phase]} aria-controls={`pstr-occ-${sec.phase}`} onClick={() => setOpen(o => ({ ...o, [sec.phase]: !o[sec.phase] }))}>
                  <span className="tag">{OCCASIONAL}</span>
                  <span className="pstr-foldn"><Icon name={open[sec.phase] ? 'chevron-up' : 'chevron-down'} /></span>
                </button>
                <div className="pstr-occ" id={`pstr-occ-${sec.phase}`} hidden={!open[sec.phase]}>{open[sec.phase] && <Groups dayNo={dayNo} groups={sec.occasional} items={items} onMoved={onMoved} />}</div>
              </>
            ))}
        </div>
      ))}
    </section>
  );
}
