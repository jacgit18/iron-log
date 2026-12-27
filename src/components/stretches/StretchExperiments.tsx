import { useState } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { hasFilter, matchesQuery } from '../../lib/experimentFilter.js';
import { stretchIdeaChips, stretchIdeaDays, stretchIdeaStatus } from '../../lib/ideaKinds.js';
import IdeaCard from '../board/IdeaCard.jsx';
import ExperimentSearch from '../ExperimentSearch.jsx';
import RemovedNotice from '../RemovedNotice.jsx';
import '../board/Experiments.css';

// The Stretches tab of Ideas to try: stretches to test, drawn with the exercise idea card. Add opens the weekday sheet; ⋯ has Edit, To my stretches and Delete.
export default function StretchExperiments() {
  const items = useAppStore(x => x.stretchExps);
  const added = useAppStore(x => x.strWeek.extra);
  const s = useAppStore.getState();
  const [q, setQ] = useState('');
  if (q && !hasFilter(items.length)) setQ(''); // the search hides on a short list: forget its text, so it does not come back filled in
  const shown = hasFilter(items.length) ? items.filter(e => matchesQuery(q, e.n, e.note)) : items; // the search shows only on a long list
  return (
    <>
      <RemovedNotice scope="stretchexps" />
      {hasFilter(items.length) && <ExperimentSearch id="sexp-q" q={q} onQ={setQ} shown={shown.length} total={items.length} what="stretches" />}
      {!items.length ? <p className="note">Stretches you saw somewhere and want to test. Keep them here, then add them to a day.</p> : !shown.length ? <p className="note">No stretch matches. Clear the search.</p> : (
        <ul className="explist">
          {shown.map(e => (
            <IdeaCard key={e.id} id={e.id} name={e.n} status={stretchIdeaStatus(stretchIdeaDays(added, e.n))} muscles={stretchIdeaChips(e)} note={e.note} url={e.url || undefined}
              onAdd={() => s.openModal({ type: 'stretchideaadd', id: e.id })} onEdit={() => s.openModal({ type: 'stretchexp', id: e.id })} onDelete={() => s.deleteStretchExp(e.id)}
              extra={{ label: 'To my stretches', ariaLabel: `Add ${e.n} to my stretches`, onClick: () => s.openModal({ type: 'stretch', fromExp: e.id }) }} />
          ))}
        </ul>
      )}
    </>
  );
}
