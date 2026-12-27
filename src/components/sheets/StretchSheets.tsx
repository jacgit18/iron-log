import type { CatalogItem, Stretch, StretchPhase } from '../../types.ts';
import { useEffect, useRef, useState } from 'react';
import { HOW_OFTEN, NEW_PHASE, PHASE_FIELD, SHORT_DAY_NAMES, catalogStretchGroup, groupChoices, howOften, howToFields, orderPosition, phaseOf, pickDaysError, shownPhase, stretchMoveTarget, type HowOften } from '../../lib/stretches.js';
import { MAX_STEPS, MAX_STEP_LEN } from '../../shared/stretchSteps.js';
import { StepRowsFields, useStepRows } from '../StepRows.jsx';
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

// Add or edit a stretch: name, video link, note, the group it sits in, and how often it shows on the board (every day, occasional, or picked days).
// `group`: the group a new stretch starts in (the Warm-up card's Add button).
// `phase`: the phase a new stretch starts with (the Add button of a Warm-up card in Post-workout), Dynamic when not given.
// `days`: weekdays a new stretch starts on (the Board's + Add menu): How often starts at Pick days with them ticked.
// `fromExp`: opened from an Ideas to try card (Stretches tab), filled with that card's name, group, link and note; saving moves it off that list.
// Adding, the name is the item picker (ADR 036): picking one of yours opens it, picking a catalog stretch is saved with its catalog id.
export function StretchSheet({ id, fromExp, group, phase, days }: { id?: string | null; fromExp?: string | null; group?: string | null; phase?: StretchPhase; days?: number[] }) {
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
  const [d, setD] = useState<{ id?: string; n: string; url: string; note: string; group: string; phase?: StretchPhase; how: HowOften; days: number[]; cat?: CatalogItem | null }>(() => ({ id: cur ? cur.id : undefined, n: cur ? cur.n : exp ? exp.n : '', url: cur ? cur.url || '' : exp?.url || '', note: cur ? cur.note || '' : exp?.note || '', group: cur ? cur.group : exp?.group || group || 'Standing', phase: cur ? cur.phase : phase ?? NEW_PHASE, how: cur ? howOften(cur) : days?.length ? 'days' : 'every', days: cur?.days ?? days ?? [] }));
  // The steps are rows, one per step (shared with the exercise forms, `StepRows`).
  const sr = useStepRows('stretch-steprows', (cur ?? exp)?.steps, (cur ?? exp)?.step);
  const shown = shownPhase(d.phase, d.group); // an old stretch has none stored: the field shows what its group reads as, and it is saved only once the person presses a button
  const held = d.cat && pickerKey(d.cat.name) === pickerKey(d.n) ? d.cat : null;
  const [err, setErr] = useState('');
  const up = (patch: Partial<typeof d>) => setD(x => ({ ...x, ...patch }));
  const groups = groupChoices(items.map(i => i.group)); // Warm-up is always offered, in one spelling: it is the group a warm-up item goes in
  return (
    <Sheet>
      <h2 className="cond">{cur ? (cur.catalogId ? cur.n : 'Edit stretch') : exp ? `Add ${exp.n} to my stretches` : 'New stretch'}</h2>
      <form id="stretch-form" noValidate onSubmit={e => { e.preventDefault(); const bad = pickDaysError(d.how, d.days) || sr.saveErr(); if (bad) { setErr(bad); return; } const m = s.saveStretch({ id: d.id, n: d.n, url: d.url, note: d.note, group: d.group, phase: d.phase, ...howToFields(d.how, d.days), ...(exp ? { fromExp: exp.id } : {}), ...sr.value(), cat: held }); if (m) setErr(m); }}>
        {cur?.catalogId
          ? <p className="note">From the catalog: its name stays; everything else here is yours.</p>
          : cur
            ? <label className="field">Name<input id="stretch-name" maxLength={80} value={d.n} placeholder="e.g. 90/90 Hip Switch" onChange={e => up({ n: e.target.value })} /></label>
            : <ItemPicker id="stretch-name" label="Name" kind="stretch" value={d.n} maxLength={80} placeholder="Type to search or add, e.g. 90/90 Hip Switch"
                mine={mineOf(items, syncing)} catalogMeta={c => catalogStretchGroup(c)} createLabel={n => `Create “${n}” as a new stretch`}
                onText={n => up({ n })}
                onPick={c => {
                  if (c.kind === 'mine') s.openModal({ type: 'stretch', id: c.id }); // already yours: open it instead of making a second
                  else if (c.kind === 'catalog') up({ cat: c.item, n: c.item.name, group: group || catalogStretchGroup(c.item) });
                  else up({ cat: null });
                }} />}
        {held && <p className="note">From the catalog. It will be added to your stretches when you save.</p>}
        <label className="field">Video link (optional)<input type="url" value={d.url} placeholder="https://" onChange={e => up({ url: e.target.value })} /></label>
        <label className="field">Group
          <input list="stretch-groups" maxLength={40} value={d.group} onChange={e => up({ group: e.target.value })} />
          <datalist id="stretch-groups">{groups.map(g => <option key={g} value={g} />)}</datalist>
        </label>
        <fieldset className="field phasefield" id="stretch-phase">
          <legend>Phase</legend>
          <div className="phasebtns">
            {PHASE_FIELD.map(([k, l]) => <button type="button" key={k} className={`btn sm${shown === k ? ' primary' : ''}`} aria-pressed={shown === k} onClick={() => up({ phase: k })}>{l}</button>)}
          </div>
        </fieldset>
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
        <StepRowsFields id="stretch-steprows" noteId="stretch-steps" state={sr} hint={<>Easiest first: 2 to {MAX_STEPS} steps, up to {MAX_STEP_LEN} characters for a name. Each step can have its own video link. The board then shows “Step 1 of N” with Back and Next, and a play button for a step that has a link. Remove every step for none; a row with nothing in it is ignored.</>} />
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
