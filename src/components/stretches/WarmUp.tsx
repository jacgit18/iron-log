import { useAppStore } from '../../store/useAppStore.js';
import { warmupOf } from '../../lib/data.js';
import { warmGroup } from '../../lib/stretches.js';
import { DAY_NAMES } from '../../shared/dates.js';
import RemovedNotice from '../RemovedNotice.jsx';
import { Row } from './StretchRow.jsx';

// The day's warm-up at the top of each Stretches day, drawn as a group card like the stretch groups: tick an item, tap its name to edit it (a small sheet: name, description, the days it shows on, Remove),
// Add for a new one, and the count ticks the whole warm-up. The list is shared by every program. A skipped day shows its items done and locked (nothing is stored; Undo skip brings the old ticks back).
export default function WarmUp({ d }: { d: number }) {
  const cfg = useAppStore(s => s.cfg);
  const week = useAppStore(s => s.strWeek);
  const st = useAppStore.getState();
  const all = warmupOf(cfg);
  const g = warmGroup(all, week, d);
  return (
    <>
      <RemovedNotice scope={`warmup:${d}`} />
      <article className={`card warmgrp${g.all ? ' done' : ''}`} aria-label="Warm-up">
        <div className="row1 grphead">
          <span className="tag">Warm-up</span>
          {g.skipped && g.total > 0 && <span className="warmskip">Skipped with the day</span>}
          <button type="button" className="btn sm ghost warmaddbtn" id={`warmadd-${d}`} onClick={() => st.openModal({ type: 'warmup', day: d })}>Add</button>
          {g.total > 0 && (
            <button type="button" className="btn sm ghost grpall" id={`swarm-${d}`} aria-pressed={g.all} disabled={g.skipped} aria-label={`${g.done}/${g.total} of Warm-up done`} aria-describedby={`swarmh-${d}`} onClick={() => st.setStretchesDone(d, g.rows.map(r => r.key), !g.all)}>
              <span className="count" aria-hidden="true">{g.done}/{g.total}</span>
            </button>
          )}
          <span className="vh" id={`swarmh-${d}`}>Press to tick or clear the whole warm-up</span>
        </div>
        {g.total === 0 && <p className="note">{all.length ? `Nothing on ${DAY_NAMES[d]}. Tap a warm-up name to change its days.` : 'No warm-up yet. Use Add to add one.'}</p>}
        {g.rows.map(r => <Row key={r.id} d={d} s={st} id={r.key} n={r.n} note={r.note} shownDone={r.done} locked={g.skipped} onEdit={() => st.openModal({ type: 'warmup', id: r.id, day: d })} />)}
      </article>
    </>
  );
}
