import { useState } from 'react';
import { highestLoggedHrMax } from '../../lib/cardio.js';
import { maxHrFromText, maxHrNote, withMaxHr } from '../../lib/maxHrEdit.js';
import { useAppStore } from '../../store/useAppStore.js';
import './MaxHrRow.css';

// Settings, App group: your max heart rate for cardio zones (brief cardio-zones, ADR 198). Stored in `cfg.hrZones.maxHr`, part of the settings document (syncs, backs up, goes with delete-my-data).
// With none typed, the highest logged max heart rate is used and the line says so. Zones are computed from it, never stored.
export default function MaxHrRow() {
  const typed = useAppStore(s => s.cfg.hrZones?.maxHr);
  const logs = useAppStore(s => s.logs);
  const [text, setText] = useState(typed !== undefined ? String(typed) : '');
  const [seen, setSeen] = useState(typed);
  if (typed !== seen) { // the saved max changed from outside this box (a synced change from another device): follow it unless the box already says that
    setSeen(typed);
    const cur = maxHrFromText(text);
    if (!((cur.kind === 'save' && cur.value === typed) || (cur.kind === 'clear' && typed === undefined))) setText(typed !== undefined ? String(typed) : '');
  }
  const r = maxHrFromText(text);
  const save = (v: number | null) => { useAppStore.getState().mutateCfg(c => { const next = withMaxHr(c.hrZones, v); if (next) c.hrZones = next; else delete c.hrZones; }); };
  const msg = r.kind === 'error' ? r.error : maxHrNote(typed, highestLoggedHrMax(logs));
  return (
    <section className="panel" aria-labelledby="mh-h">
      <h3 id="mh-h">Max heart rate</h3>
      <p>Used to show the bpm band of a Zone target on cardio (for example Zone 2) and whether a session stayed in it. Zones are estimates for training, not medical advice.</p>
      <div className="mh-fields">
        <label className="mh-box" htmlFor="mh-max">Max heart rate (bpm)
          <input id="mh-max" type="text" inputMode="numeric" maxLength={3} autoComplete="off" value={text} aria-describedby="mh-msg" aria-invalid={r.kind === 'error' ? true : undefined}
            onChange={e => { setText(e.target.value); const n = maxHrFromText(e.target.value); if (n.kind === 'save') save(n.value); else if (n.kind === 'clear') save(null); }} />
        </label>
        <p className="note" id="mh-msg" role={r.kind === 'error' ? 'alert' : undefined}>{msg}</p>
        <div className="actions"><button type="button" className="btn sm" id="mh-clear" disabled={typed === undefined && text === ''} onClick={() => { setText(''); save(null); }}>Clear</button></div>
      </div>
    </section>
  );
}
