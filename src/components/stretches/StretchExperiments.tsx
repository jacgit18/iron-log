import { useState } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { DAY_NAMES } from '../../shared/dates.js';
import { STRETCH_DAYS } from '../../lib/stretches.js';
import { hasFilter, matchesQuery } from '../../lib/experimentFilter.js';
import ExperimentCard from '../ExperimentCard.jsx';
import ExperimentSearch from '../ExperimentSearch.jsx';
import RemovedNotice from '../RemovedNotice.jsx';
import { Link } from './StretchRow.jsx';

const DAYS7 = Array.from({ length: STRETCH_DAYS }, (_, i) => i);

export default function StretchExperiments({ day }: { day: number }) {
  const items = useAppStore(x => x.stretchExps);
  const added = useAppStore(x => x.strWeek.extra);
  const s = useAppStore.getState();
  const [pick, setPick] = useState<Record<string, number>>({});
  const [q, setQ] = useState('');
  if (q && !hasFilter(items.length)) setQ(''); // the search hides on a short list: forget its text, so it does not come back filled in
  const shown = hasFilter(items.length) ? items.filter(e => matchesQuery(q, e.n, e.note)) : items; // the search shows only on a long list
  return (
    <section className="experiments" aria-labelledby="sexp-h">
      <div className="exphead">
        <h2 id="sexp-h" className="cond" tabIndex={-1}>Stretches to try</h2>
        <button type="button" className="btn sm" id="sexp-add" onClick={() => s.openModal({ type: 'stretchexp' })}>+ Add stretch</button>
      </div>
      <RemovedNotice scope="stretchexps" />
      {hasFilter(items.length) && <ExperimentSearch id="sexp-q" q={q} onQ={setQ} shown={shown.length} total={items.length} what="stretches" />}
      {!items.length ? <p className="note">Stretches you saw somewhere and want to test. Keep them here, then add them to a day.</p> : !shown.length ? <p className="note">No stretch matches. Clear the search.</p> : (
        <ul className="explist">
          {shown.map(e => {
            const to = pick[e.id] ?? day;
            const on = [...new Set(added.filter(x => x.n === e.n).map(x => x.day))].sort((a, b) => a - b); // the days of this week it is already on
            return (
              <ExperimentCard key={e.id} id={e.id} prefix="sexp" name={e.n} tag={e.fromLibrary ? `${e.group ? `${e.group} · ` : ''}moved from Library only` : e.group} note={e.note}
                detail={<>{on.length > 0 && <div className="note onday">On {on.map(d => DAY_NAMES[d]).join(', ')} this week</div>}<Link n={e.n} url={e.url} size="icon" /></>}
                days={DAYS7.map(d => ({ value: d, label: DAY_NAMES[d] }))} to={to} onTo={d => setPick(p => ({ ...p, [e.id]: d }))} onAdd={() => s.addStretchToDay(e.id, to)}
                extra={<button type="button" className="btn sm ghost" aria-label={`Add ${e.n} to my stretches`} onClick={() => s.openModal({ type: 'stretch', fromExp: e.id })}>To my stretches</button>}
                onEdit={() => s.openModal({ type: 'stretchexp', id: e.id })} onDelete={() => s.deleteStretchExp(e.id)} />
            );
          })}
        </ul>
      )}
    </section>
  );
}
