import { useState, type FormEvent } from 'react';
import type { WarmupItem } from '../../types.ts';
import { useAppStore } from '../../store/useAppStore.js';
import { warmupOf } from '../../lib/data.js';
import { isDaySkipped, toggleWarmDay, warmDaysLabel, warmDaysOf, warmKey, warmOnDay, warmShownDone, STRETCH_DAYS } from '../../lib/stretches.js';
import { DAY_NAMES } from '../../shared/dates.js';
import ArmedButton from '../ArmedButton.jsx';
import RemovedNotice from '../RemovedNotice.jsx';

// One item while editing: its name and description change in place (saved when the field is left or Enter is pressed), and the day chips say where it shows.
function EditRow({ w, d, arming, onArming }: { w: WarmupItem; d: number; arming: boolean; onArming: (on: boolean) => void }) {
  const st = useAppStore.getState();
  const on = warmDaysOf(w);
  const save = (field: 'n' | 'rx', el: HTMLInputElement) => { if (!st.updateWarmup(w.id, { [field]: el.value })) el.value = field === 'n' ? w.n : w.rx; }; // an empty name is refused: the field goes back
  const enter = (e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } };
  return (
    <div className={`warmedit${arming ? ' removing' : ''}`}>
      <div className="warmfields">
        <input type="text" id={`warmn-${d}-${w.id}`} aria-label="Warm-up exercise name" maxLength={60} defaultValue={w.n} key={`n-${w.n}`} onBlur={e => save('n', e.currentTarget)} onKeyDown={enter} />
        <input type="text" id={`warmr-${d}-${w.id}`} aria-label="Description (optional)" placeholder="Description (optional)" maxLength={40} defaultValue={w.rx} key={`r-${w.rx}`} onBlur={e => save('rx', e.currentTarget)} onKeyDown={enter} />
      </div>
      <div className="warmdays" role="group" aria-label={`Days for ${w.n}`}>
        <button type="button" className="btn sm" id={`warmevery-${d}-${w.id}`} aria-pressed={!w.days} onClick={() => st.updateWarmup(w.id, { days: undefined })}>Every day</button>
        {Array.from({ length: STRETCH_DAYS }, (_, i) => (
          <button key={i} type="button" className="btn sm warmday" id={`warmday-${d}-${w.id}-${i}`} aria-pressed={on.includes(i)} onClick={() => st.updateWarmup(w.id, { days: toggleWarmDay(w, i) })}>{DAY_NAMES[i].slice(0, 3)}</button>
        ))}
      </div>
      <div className="warmfoot">
        <span className="note">{w.days ? `Shows on ${warmDaysLabel(w)}` : 'Shows on every day'}</span>
        <ArmedButton className={`btn sm ${arming ? 'danger' : 'ghost'}`} id={`warmdel-${d}-${w.id}`} aria-label={`Remove ${w.n} from the warm-up`} label="Remove" armedLabel="Tap again to remove" onArmedChange={onArming} onConfirm={() => { onArming(false); st.removeWarmup(w.id, d); }} />
      </div>
    </div>
  );
}

// The day's warm-up, at the top of each Stretches day: tick the items that are on this day. Edit changes the wording and the days of every item (the list is shared by every program), adds and removes them.
export default function WarmUp({ d }: { d: number }) {
  const cfg = useAppStore(s => s.cfg);
  const week = useAppStore(s => s.strWeek);
  const st = useAppStore.getState();
  const [editing, setEditing] = useState(false);
  const [arming, setArming] = useState<string | null>(null); // the item whose Remove was pressed once
  const [name, setName] = useState(''); const [rx, setRx] = useState('');
  const all = warmupOf(cfg);
  const items = all.filter(x => warmOnDay(x, d));
  const skipped = isDaySkipped(week, d); // a skipped day shows its warm-up done and locked; nothing is stored, so Undo skip brings the old ticks back
  const add = (e: FormEvent) => { e.preventDefault(); if (st.addWarmup(name, rx)) { setName(''); setRx(''); } };
  return (
    <div className="warm">
      <div className="warmhead">
        <span className="tag">Warm-up</span>
        {skipped && items.length > 0 && !editing && <span className="warmskip">Skipped with the day</span>}
        <button type="button" className="btn sm ghost" id={`warmedit-${d}`} aria-pressed={editing} onClick={() => setEditing(v => !v)}>{editing ? 'Done' : 'Edit'}</button>
      </div>
      <RemovedNotice scope={`warmup:${d}`} />
      {!editing && items.length === 0 && <p className="note">{all.length ? `Nothing on ${DAY_NAMES[d]}. Use Edit to change the days.` : 'No warm-up yet. Use Edit to add one.'}</p>}
      {!editing && items.map(x => (
        <div key={x.id} className={`warmrow${skipped ? ' skipd' : ''}`}>
          <label>
            <input type="checkbox" className="chk" id={`warm-${d}-${x.id}`} checked={warmShownDone(week, d, x.id)} disabled={skipped} onChange={e => st.setStretchDone(d, warmKey(x.id), e.target.checked)} />
            <span className="rmname">{x.n}</span> {x.rx && <span className="rx">· {x.rx}</span>}
          </label>
        </div>
      ))}
      {editing && all.map(x => <EditRow key={x.id} w={x} d={d} arming={arming === x.id} onArming={a => setArming(a ? x.id : null)} />)}
      {editing && (
        <form className="warmadd" onSubmit={add}>
          <input type="text" id={`warmname-${d}`} aria-label="Warm-up exercise name" placeholder="Exercise" maxLength={60} value={name} onChange={e => setName(e.target.value)} />
          <input type="text" id={`warmrx-${d}`} aria-label="Description (optional)" placeholder="Description (optional)" maxLength={40} value={rx} onChange={e => setRx(e.target.value)} />
          <button type="submit" className="btn sm" id={`warmadd-${d}`} disabled={!name.trim()}>Add</button>
          <span className="note">New items show on every day</span>
        </form>
      )}
    </div>
  );
}
