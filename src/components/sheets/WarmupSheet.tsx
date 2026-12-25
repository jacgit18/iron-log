import { useState } from 'react';
import { HOW_OFTEN, SHORT_DAY_NAMES, pickDaysError, warmChoiceOf, warmDaysFromChoice, type HowOften } from '../../lib/stretches.js';
import { warmupOf } from '../../lib/data.js';
import { useAppStore } from '../../store/useAppStore.js';
import Sheet from '../Sheet.jsx';
import ArmedButton from '../ArmedButton.jsx';
import './StretchSheets.css';

const WARM_HOW = HOW_OFTEN.filter(([k]) => k !== 'sometimes'); // a warm-up item is every day or on picked days

// Add or edit one warm-up item (the list is shared by every program): name, a short description, and the days it shows on. Remove has its Undo on the day it was opened from.
export function WarmupSheet({ id, day }: { id?: string | null; day?: number | null }) {
  const s = useAppStore.getState();
  const items = useAppStore(x => warmupOf(x.cfg));
  const cur = id ? items.find(x => x.id === id) : undefined;
  const [d, setD] = useState(() => ({ n: cur?.n ?? '', rx: cur?.rx ?? '', ...warmChoiceOf(cur) }));
  const [err, setErr] = useState('');
  const up = (patch: Partial<typeof d>) => setD(x => ({ ...x, ...patch }));
  const save = () => {
    if (id && !cur) { s.closeModal(); return; } // the item was removed elsewhere while this sheet was open: do not add it back as a new one
    if (!d.n.trim()) { setErr('Enter a name.'); return; }
    const bad = pickDaysError(d.how, d.days); if (bad) { setErr(bad); return; }
    const days = warmDaysFromChoice(d.how, d.days);
    if (cur) s.updateWarmup(cur.id, { n: d.n, rx: d.rx, days }); else s.addWarmup(d.n, d.rx, days);
    s.closeModal();
  };
  return (
    <Sheet>
      <h2 className="cond">{cur ? 'Edit warm-up' : 'Add warm-up'}</h2>
      <form id="warmup-form" noValidate onSubmit={e => { e.preventDefault(); save(); }}>
        <label className="field">Name<input id="warmup-name" maxLength={60} value={d.n} placeholder="e.g. Arm circles" onChange={e => up({ n: e.target.value })} /></label>
        <label className="field">Description (optional)<input id="warmup-rx" maxLength={40} value={d.rx} placeholder="e.g. 10 each way" onChange={e => up({ rx: e.target.value })} /></label>
        <label className="field">How often
          <select id="warmup-how" value={d.how} onChange={e => up({ how: e.target.value as HowOften })}>{WARM_HOW.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </label>
        {d.how === 'days' && (
          <fieldset className="field pickdays" id="warmup-pickdays">
            <legend>Days</legend>
            <div className="pdchips">
              {SHORT_DAY_NAMES.map((n, i) => (
                <button type="button" key={n} className={`btn sm${d.days.includes(i) ? ' primary' : ''}`} aria-pressed={d.days.includes(i)} onClick={() => up({ days: d.days.includes(i) ? d.days.filter(x => x !== i) : [...d.days, i].sort((a, b) => a - b) })}>{n}</button>
              ))}
            </div>
          </fieldset>
        )}
        <p className="note">The warm-up list is the same in every program.</p>
        {err && <p className="note err" role="alert">{err}</p>}
      </form>
      <div className="actions">
        {cur && <ArmedButton className="btn danger" id="warmup-remove" aria-label={`Remove ${cur.n} from the warm-up`} label="Remove" armedLabel="Tap again to remove" onConfirm={() => { s.removeWarmup(cur.id, day ?? undefined); s.closeModal(); }} />}
        <button type="button" className="btn" onClick={s.closeModal}>Cancel</button>
        <button type="submit" form="warmup-form" className="btn primary">Save</button>
      </div>
    </Sheet>
  );
}
