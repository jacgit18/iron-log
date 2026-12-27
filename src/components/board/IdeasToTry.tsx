import { useState, type DragEvent } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { IDEA_KINDS, IDEA_TAB_KEY, ideaTabLabel, readIdeaKind, type IdeaKind } from '../../lib/ideaKinds.js';
import { hasFilter } from '../../lib/experimentFilter.js';
import { LS } from '../../lib/storage.js';
import Experiments, { NO_FILTERS, type ExerciseFilters } from './Experiments.jsx';
import RemovedNotice from '../RemovedNotice.jsx';
import StretchExperiments from '../stretches/StretchExperiments.jsx';
import '../Pill.css';
import './IdeasToTry.css';

// The one Ideas to try section at the bottom of the Board: a heading, + Add idea, a switch between Exercises and Stretches, then the list of that kind.
// The two lists stay two documents; the tab last used is remembered on this device.
export default function IdeasToTry({ onDragStart, onDragEnd }: { onDragStart: (e: DragEvent, id: string) => void; onDragEnd: () => void }) {
  const nEx = useAppStore(s => s.experiments.length);
  const nSt = useAppStore(s => s.stretchExps.length);
  const [kind, setKind] = useState<IdeaKind>(() => readIdeaKind(LS.get(IDEA_TAB_KEY)));
  const [filters, setFilters] = useState<ExerciseFilters>(NO_FILTERS); // kept here so a tab switch does not clear them
  const [sq, setSq] = useState('');
  // The filters hide on a short list: forget them here (this component's own state), so they do not come back set when the list grows again.
  if (!hasFilter(nEx) && (filters.q || filters.status || filters.muscle)) setFilters(NO_FILTERS);
  if (!hasFilter(nSt) && sq) setSq('');
  const pick = (k: IdeaKind) => { setKind(k); LS.set(IDEA_TAB_KEY, k); };
  const count = (k: IdeaKind) => (k === 'stretches' ? nSt : nEx);
  return (
    <section className="experiments ideas" aria-labelledby="exp-h">
      <div className="exphead">
        <h2 id="exp-h" className="cond" tabIndex={-1}>Ideas to try</h2>
        <button type="button" className="btn sm" id="ideas-add" onClick={() => useAppStore.getState().openModal({ type: kind === 'stretches' ? 'stretchexp' : 'experiment' })}>+ Add idea</button>
      </div>
      <div className="ideakinds" role="group" aria-label="Kind of idea">
        {IDEA_KINDS.map(k => <button key={k} type="button" className="pillbtn ideakind" id={`ideas-tab-${k}`} aria-pressed={kind === k} onClick={() => pick(k)}>{ideaTabLabel(k, count(k))}</button>)}
      </div>
      <RemovedNotice scope="experiments" />
      <RemovedNotice scope="stretchexps" />
      {kind === 'stretches' ? <StretchExperiments q={sq} onQ={setSq} /> : <Experiments onDragStart={onDragStart} onDragEnd={onDragEnd} filters={filters} onFilters={setFilters} />}
    </section>
  );
}
