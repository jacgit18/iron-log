import type { CatalogItem, Stretch } from '../../types.ts';
import { useEffect, useRef, useState } from 'react';
import { HOW_OFTEN, SHORT_DAY_NAMES, catalogStretchGroup, howOften, howToFields, orderPosition, pickDaysError, stretchMoveTarget, type HowOften } from '../../lib/stretches.js';
import { MAX_STEPS, MAX_STEP_LEN, blankRow, clampStep, moveRow, rowsError, rowsToSteps, numberAfterRemoving, splitPastedLink, stepAfterEdit, stepsToRows, type StepRow } from '../../shared/stretchSteps.js';
import { pickerKey, type MineOption } from '../../lib/picker.js';
import ItemPicker from '../ItemPicker.jsx';
import { useAppStore } from '../../store/useAppStore.js';
import Sheet from '../Sheet.jsx';
import ArmedButton from '../ArmedButton.jsx';
import Icon from '../Icon.jsx';
import './StretchSheets.css';

// Your stretches as the picker lists them; badged Library or Custom only when syncing, as the library is (ADR 027).
const mineOf = (items: Stretch[], syncing: boolean): MineOption[] =>
  items.map(i => ({ id: i.id, name: i.n, meta: i.group, ...(i.catalogId ? { catalogId: i.catalogId } : {}), ...(syncing ? { badge: i.catalogId ? 'Library' : 'Custom' } : {}) }));

// Add or edit a stretch: name, video link, note, the group it sits in, and how often it shows on the board (every day, once in a while, or picked days).
// `fromExp`: opened from a Stretches to try card, filled with that card's name, group, link and note; saving moves it off that list.
// Adding, the name is the item picker (ADR 036): picking one of yours opens it, picking a catalog stretch is saved with its catalog id.
export function StretchSheet({ id, fromExp }: { id?: string | null; fromExp?: string | null }) {
  const s = useAppStore.getState();
  const items = useAppStore(x => x.stretches);
  const syncing = useAppStore(x => x.sync !== null);
  const cur = id ? items.find(x => x.id === id) : null;
  const exp = useAppStore.getState().stretchExps.find(x => x.id === fromExp);
  // Order: Up and Down move the saved stretch among the ones it sits with on the board, at once (no need to Save). Focus goes to the other button when the one used reaches its end.
  const canUp = cur ? stretchMoveTarget(items, cur.id, -1) >= 0 : false;
  const canDown = cur ? stretchMoveTarget(items, cur.id, 1) >= 0 : false;
  const orderRef = useRef<HTMLDivElement>(null);
  const orderMoved = useRef<number | null>(null); // the direction of a move just made, until the list shows it
  const [said, setSaid] = useState('');
  useEffect(() => { // once the list shows the move: say where the stretch went, and if the button used went disabled at an end, focus the other one. The flag is cleared here, so a later sync never pulls focus.
    const dir = orderMoved.current; if (dir === null || !cur) return; orderMoved.current = null;
    const at = orderPosition(items, cur.id); // null when the place differs from day to day: then say only that it moved
    setSaid(`${cur.n} moved ${dir < 0 ? 'up' : 'down'}${at ? `, position ${at.pos} of ${at.total}` : ''}`);
    const root = orderRef.current; const on = document.activeElement as HTMLButtonElement | null;
    if (root && on && root.contains(on) && !on.disabled) return; // still on a working button
    (root?.querySelector('[data-f]:not(:disabled)') as HTMLElement | null)?.focus();
  }, [items]); // eslint-disable-line react-hooks/exhaustive-deps
  const order = (dir: number) => { if (cur && stretchMoveTarget(items, cur.id, dir) >= 0) { orderMoved.current = dir; s.moveStretch(cur.id, dir); } };
  const [d, setD] = useState<{ id?: string; n: string; url: string; note: string; group: string; how: HowOften; days: number[]; cat?: CatalogItem | null }>(() => ({ id: cur ? cur.id : undefined, n: cur ? cur.n : exp ? exp.n : '', url: cur ? cur.url || '' : exp?.url || '', note: cur ? cur.note || '' : exp?.note || '', group: cur ? cur.group : exp?.group || 'Standing', how: cur ? howOften(cur) : 'every', days: cur?.days ?? [] }));
  // The steps are rows, one per step. Each row has a key that survives moves and removals, so the current step follows its row (brief stretch-step-rows).
  const [rows, setRows] = useState<StepRow[]>(() => stepsToRows((cur ?? exp)?.steps));
  const [curKey, setCurKey] = useState<number | null>(() => (rows.length ? rows[clampStep((cur ?? exp)?.step, rows.length) - 1].key : null));
  const [curNum, setCurNum] = useState(() => clampStep((cur ?? exp)?.step, Math.max(rows.length, 1)));
  const focusReq = useRef<{ key: number | null; f: string } | null>(null);
  useEffect(() => { // after a move, add or remove the focus stays on what you used (or its neighbour)
    const focus = focusReq.current; focusReq.current = null;
    if (!focus) return;
    const root = document.getElementById('stretch-steprows');
    const order = focus.f === 'up' ? ['up', 'down', 'n'] : focus.f === 'down' ? ['down', 'up', 'n'] : [focus.f, 'n'];
    const find = (f: string) => root?.querySelector(focus.key === null ? '[data-f=add]' : `[data-key="${focus.key}"] [data-f="${f}"]:not(:disabled)`) as HTMLElement | null;
    const el = order.map(find).find(Boolean) ?? root?.querySelector('[data-f=add]') as HTMLElement | null;
    el?.focus();
  }, [rows]);
  const setRow = (key: number, patch: Partial<StepRow>) => setRows(r => r.map(x => (x.key === key ? { ...x, ...patch } : x)));
  // A link pasted into the name box goes to the link box (the field would cut it at 60 characters); the rest of the text joins the name, uncut, so a name that is too long shows its error.
  const pasteInto = (e: React.ClipboardEvent<HTMLInputElement>, r: StepRow) => {
    const sp = splitPastedLink(e.clipboardData.getData('text'));
    if (!sp) return;
    e.preventDefault();
    setRow(r.key, { url: sp.url, ...(sp.name ? { n: `${r.n} ${sp.name}`.trim() } : {}) });
  };
  const addRow = () => { const key = Math.max(0, ...rows.map(r => r.key)) + 1; if (rows.length >= MAX_STEPS) return; setRows(r => [...r, blankRow(key)]); focusReq.current = { key, f: 'n' }; };
  const move = (i: number, dir: number) => { setRows(r => moveRow(r, i, dir)); focusReq.current = { key: rows[i].key, f: dir < 0 ? 'up' : 'down' }; };
  const remove = (i: number) => { if (rows[i].key === curKey) { setCurKey(null); setCurNum(numberAfterRemoving(rows, i)); } setRows(r => r.filter((_, j) => j !== i)); const next = rows[i + 1] || rows[i - 1]; focusReq.current = { key: next ? next.key : null, f: 'n' }; };
  const held = d.cat && pickerKey(d.cat.name) === pickerKey(d.n) ? d.cat : null;
  const [err, setErr] = useState('');
  const liveErr = rowsError(rows, { count: false }); // a nameless step, a bad link or a link in the name shows as you type
  const up = (patch: Partial<typeof d>) => setD(x => ({ ...x, ...patch }));
  const groups = [...new Set(items.map(i => i.group))];
  return (
    <Sheet>
      <h2 className="cond">{cur ? (cur.catalogId ? cur.n : 'Edit stretch') : exp ? `Add ${exp.n} to my stretches` : 'New stretch'}</h2>
      <form id="stretch-form" noValidate onSubmit={e => { e.preventDefault(); const bad = pickDaysError(d.how, d.days) || rowsError(rows); if (bad) { setErr(bad); return; } const m = s.saveStretch({ id: d.id, n: d.n, url: d.url, note: d.note, group: d.group, ...howToFields(d.how, d.days), ...(exp ? { fromExp: exp.id } : {}), steps: rowsToSteps(rows), step: stepAfterEdit(rows, curKey, curNum), cat: held }); if (m) setErr(m); }}>
        {cur?.catalogId
          ? <p className="note">From the catalog: its name stays; everything else here is yours.</p>
          : cur
            ? <label className="field">Name<input id="stretch-name" maxLength={80} value={d.n} placeholder="e.g. 90/90 Hip Switch" onChange={e => up({ n: e.target.value })} /></label>
            : <ItemPicker id="stretch-name" label="Name" kind="stretch" value={d.n} maxLength={80} placeholder="Type to search or add, e.g. 90/90 Hip Switch"
                mine={mineOf(items, syncing)} catalogMeta={c => catalogStretchGroup(c)} createLabel={n => `Create “${n}” as a new stretch`}
                onText={n => up({ n })}
                onPick={c => {
                  if (c.kind === 'mine') s.openModal({ type: 'stretch', id: c.id }); // already yours: open it instead of making a second
                  else if (c.kind === 'catalog') up({ cat: c.item, n: c.item.name, group: catalogStretchGroup(c.item) });
                  else up({ cat: null });
                }} />}
        {held && <p className="note">From the catalog. It will be added to your stretches when you save.</p>}
        <label className="field">Video link (optional)<input type="url" value={d.url} placeholder="https://" onChange={e => up({ url: e.target.value })} /></label>
        <label className="field">Group
          <input list="stretch-groups" maxLength={40} value={d.group} onChange={e => up({ group: e.target.value })} />
          <datalist id="stretch-groups">{groups.map(g => <option key={g} value={g} />)}</datalist>
        </label>
        <label className="field">How often
          <select id="stretch-how" value={d.how} onChange={e => up({ how: e.target.value as HowOften })}>{HOW_OFTEN.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </label>
        {d.how === 'days' && (
          <fieldset className="field pickdays" id="stretch-pickdays">
            <legend>Days</legend>
            <div className="pdchips">
              {SHORT_DAY_NAMES.map((n, i) => (
                <button type="button" key={n} className={`btn sm${d.days.includes(i) ? ' primary' : ''}`} aria-pressed={d.days.includes(i)} onClick={() => up({ days: d.days.includes(i) ? d.days.filter(x => x !== i) : [...d.days, i].sort((a, b) => a - b) })}>{n}</button>
              ))}
            </div>
          </fieldset>
        )}
        {cur && (
          <div className="field stretchorder" ref={orderRef} role="group" aria-label="Order on the board">
            <span className="lbl">Order on the board</span>
            <button type="button" data-f="up" className="btn ghost stepbtn" disabled={!canUp} aria-label={`Move ${cur.n} up`} onClick={() => order(-1)}><Icon name="arrow-up" /></button>
            <button type="button" data-f="down" className="btn ghost stepbtn" disabled={!canDown} aria-label={`Move ${cur.n} down`} onClick={() => order(1)}><Icon name="arrow-down" /></button>
            <p className="note stretchorder-note">A move is saved at once; Cancel does not undo it.</p>
            <span className="vh" role="status" aria-live="polite">{said}</span>
          </div>
        )}
        <label className="field">Note (optional)<input maxLength={200} value={d.note} placeholder="e.g. Be on the side of your face" onChange={e => up({ note: e.target.value })} /></label>
        <fieldset className="field steprows" id="stretch-steprows" aria-describedby={liveErr ? 'stretch-steps-hint stretch-steps-live' : 'stretch-steps-hint'}>
          <legend>Progression steps (optional)</legend>
          {rows.map((r, i) => (
            <div className="steprow" key={r.key} data-key={r.key}>
              <span className="stepnum" aria-hidden="true">{i + 1}</span>
              <input data-f="n" className="stepname" maxLength={MAX_STEP_LEN} value={r.n} placeholder={`Step ${i + 1} name`} aria-label={`Step ${i + 1} name`} onChange={e => setRow(r.key, { n: e.target.value })} onPaste={e => pasteInto(e, r)} />
              <input data-f="u" className="steplink" type="url" value={r.url} placeholder="Video link (optional)" aria-label={`Step ${i + 1} video link`} onChange={e => setRow(r.key, { url: e.target.value })} />
              <button type="button" data-f="up" className="btn ghost stepbtn" disabled={i === 0} aria-label={`Move step ${i + 1} up`} onClick={() => move(i, -1)}><Icon name="arrow-up" /></button>
              <button type="button" data-f="down" className="btn ghost stepbtn" disabled={i === rows.length - 1} aria-label={`Move step ${i + 1} down`} onClick={() => move(i, 1)}><Icon name="arrow-down" /></button>
              <button type="button" data-f="rm" className="btn ghost stepbtn" aria-label={`Remove step ${i + 1}`} onClick={() => remove(i)}><Icon name="close" /></button>
            </div>
          ))}
          <button type="button" data-f="add" className="btn ghost stepadd" disabled={rows.length >= MAX_STEPS} onClick={addRow}><Icon name="plus" /> Add step</button>
        </fieldset>
        <p className="note" id="stretch-steps-hint">Easiest first: 2 to {MAX_STEPS} steps, up to {MAX_STEP_LEN} characters for a name. Each step can have its own video link. The board then shows “Step 1 of N” with Back and Next, and a play button for a step that has a link. Remove every step for none; a row with nothing in it is ignored.</p>
        {liveErr && <p className="note err" id="stretch-steps-live" role="status">{liveErr}</p>}
        {err && <p className="note err" role="alert">{err}</p>}
      </form>
      <div className="actions">
        {cur && <ArmedButton className="btn danger" label="Delete" armedLabel="Tap again to delete" onConfirm={() => s.deleteStretch(cur.id)} />}
        <button type="button" className="btn" onClick={s.closeModal}>Cancel</button>
        <button type="submit" form="stretch-form" className="btn primary">Save</button>
      </div>
    </Sheet>
  );
}

// Add or edit a stretch on the Experiment list. Adding, the name is the item picker (ADR 036): one already on the list opens it, and a
// catalog stretch gives its name (an experiment is a name to try, so nothing joins your library).
export function StretchExpSheet({ id }: { id?: string | null }) {
  const s = useAppStore.getState();
  const exps = useAppStore(x => x.stretchExps);
  const items = useAppStore(x => x.stretches);
  const cur = id ? exps.find(x => x.id === id) : null;
  const [d, setD] = useState(() => ({ id: cur ? cur.id : undefined, n: cur ? cur.n : '', url: cur ? cur.url || '' : '', note: cur ? cur.note || '' : '', group: cur ? cur.group || '' : '' }));
  const [err, setErr] = useState('');
  const up = (patch: Partial<typeof d>) => setD(x => ({ ...x, ...patch }));
  return (
    <Sheet>
      <h2 className="cond">{cur ? 'Edit idea' : 'Add a stretch to try'}</h2>
      <form id="sexp-form" noValidate onSubmit={e => { e.preventDefault(); const m = s.saveStretchExp(d); if (m) setErr(m); }}>
        {cur
          ? <label className="field">Name<input id="sexp-name" maxLength={80} value={d.n} placeholder="e.g. Cossack Squat" onChange={e => up({ n: e.target.value })} /></label>
          : <ItemPicker id="sexp-name" label="Name" kind="stretch" value={d.n} maxLength={80} placeholder="Type to search or add, e.g. Cossack Squat"
              mine={exps.map(x => ({ id: x.id, name: x.n, ...(x.note ? { meta: x.note } : {}) }))} also={items.map(i => ({ id: i.id, name: i.n }))} catalogMeta={c => catalogStretchGroup(c)}
              createLabel={n => `Try “${n}”`} onText={n => up({ n, group: '' })}
              onPick={c => {
                if (c.kind === 'mine') s.openModal({ type: 'stretchexp', id: c.id });
                else up({ group: c.kind === 'catalog' ? catalogStretchGroup(c.item) : '' }); // a catalog stretch brings its group; a typed name has none
              }} />}
        {d.group && <p className="note">Group: {d.group}</p>}
        <label className="field">Video link (optional)<input type="url" value={d.url} placeholder="https://" onChange={e => up({ url: e.target.value })} /></label>
        <label className="field">Note (optional)<input maxLength={200} value={d.note} placeholder="e.g. Saw it on YouTube" onChange={e => up({ note: e.target.value })} /></label>
        {err && <p className="note err" role="alert">{err}</p>}
      </form>
      <div className="actions">
        <button type="button" className="btn" onClick={s.closeModal}>Cancel</button>
        <button type="submit" form="sexp-form" className="btn primary">Save</button>
      </div>
    </Sheet>
  );
}
