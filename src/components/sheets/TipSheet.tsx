import type { CatalogItem } from '../../types.ts';
import { useState, type FormEvent } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { useExIdsInUse } from '../../hooks/useExIdsInUse.js';
import { exInfo, findExId, EQUIPMENT } from '../../lib/data.js';
import { muscleList } from '../../lib/exerciseLibrary.js';
import { exerciseOptions } from '../../lib/exerciseOptions.js';
import { pickerKey, type PickerChoice } from '../../lib/picker.js';
import { TIP_BODY_MAX, TIP_TAG_OPTIONS, TIP_TITLE_MAX, tipExercise } from '../../lib/tips.js';
import Sheet from '../Sheet.jsx';
import ItemPicker from '../ItemPicker.jsx';
import '../program/TipsLibrary.css';

const catalogMeta = (c: CatalogItem) => [c.data.eq ? EQUIPMENT[c.data.eq] : '', c.data.muscles?.p?.length ? muscleList(c.data.muscles.p) : ''].filter(Boolean).join(' · ');

// New or edit one tip: title, text, tag, an exercise from the library or the catalog (a catalog pick joins the library on save, as the goal sheet does) and pin. `id` is '' for a new tip.
export default function TipSheet({ id }: { id: string }) {
  const cfg = useAppStore(s => s.cfg); const inUse = useExIdsInUse(cfg);
  const tip = useAppStore(s => (id ? (s.cfg.tipList || []).find(x => x.id === id) : undefined));
  const [d, setD] = useState(() => ({ t: tip?.t || '', body: tip?.body || '', tag: tip?.tag || '', pin: !!tip?.pin }));
  const startEx = tip ? tipExercise(cfg, tip) : '';
  const [name, setName] = useState(startEx ? exInfo(cfg, startEx).n : '');
  const [pick, setPick] = useState<PickerChoice | null>(startEx ? { kind: 'mine', id: startEx } : null);
  const [err, setErr] = useState(''); const [sure, setSure] = useState(false);
  const st = useAppStore.getState();
  if (id && !tip) return null;
  const onText = (v: string) => { setName(v); if (pick && pick.kind !== 'create' && pickerKey(v) !== pickerKey(pick.kind === 'catalog' ? pick.item.name : exInfo(cfg, pick.id).n)) setPick(null); };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!d.t.trim()) { setErr('Type a title for the tip.'); return; } // both checks run before a catalog pick joins the library
    if (!d.body.trim()) { setErr('Type the text of the tip.'); return; }
    let ex = '';
    if (name.trim()) {
      if (pick?.kind === 'catalog') {
        const m = st.addCatalogExercise(pick.item); if (m && m !== 'Already in your library.') { setErr(m); return; }
        ex = pick.item.id;
      } else ex = (pick?.kind === 'mine' ? pick.id : '') || findExId(cfg, name) || '';
      if (!ex) { setErr('Pick an exercise from the list, or clear the field.'); return; }
    }
    const msg = st.saveTip({ id, ...d, ex });
    if (msg) setErr(msg);
  };
  return (
    <Sheet className="tipsheet">
      <h2 className="cond">{id ? 'Edit tip' : 'New tip'}</h2>
      <form id="tip-form" noValidate onSubmit={submit}>
        <label className="field">Title<input maxLength={TIP_TITLE_MAX} value={d.t} placeholder="e.g. Eight breaths a rep" onChange={e => setD({ ...d, t: e.target.value })} /></label>
        <label className="field">Tip<textarea rows={5} maxLength={TIP_BODY_MAX} value={d.body} placeholder="The text. Links open." onChange={e => setD({ ...d, body: e.target.value })} /></label>
        <label className="field">Tag (optional)
          <select value={d.tag} onChange={e => setD({ ...d, tag: e.target.value })}>
            <option value="">No tag</option>
            {TIP_TAG_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
        <ItemPicker id="tippick" label="Exercise (optional)" kind="exercise" value={name} mine={exerciseOptions(cfg, inUse)} catalogMeta={catalogMeta}
          placeholder="Type to search, e.g. Pull-up" onText={onText} onPick={c => { setPick(c); }} />
        {pick?.kind === 'catalog' && <p className="note">From the catalog. It will be added to your exercise library when you save.</p>}
        <label className="tipsheet-pin"><input type="checkbox" checked={d.pin} onChange={e => setD({ ...d, pin: e.target.checked })} /> Pin to the top</label>
        {err && <p className="note err" role="alert">{err}</p>}
      </form>
      <div className="actions">
        {id && <button type="button" className={`btn${sure ? ' danger' : ''}`} onClick={() => { if (sure) { st.closeModal(); st.deleteTip(id); } else setSure(true); }}>{sure ? 'Tap again to delete' : 'Delete'}</button>}
        <button type="button" className="btn" onClick={st.closeModal}>Cancel</button>
        <button type="submit" form="tip-form" className="btn primary">Save</button>
      </div>
    </Sheet>
  );
}
