import { useEffect, useRef, useState, type ClipboardEvent, type ReactNode } from 'react';
import type { StretchStep } from '../types.ts';
import { MAX_STEPS, MAX_STEP_LEN, blankRow, clampStep, moveRow, numberAfterRemoving, rowsError, rowsToSteps, splitPastedLink, stepAfterEdit, stepsToRows, type StepRow } from '../shared/stretchSteps.js';
import Icon from './Icon.jsx';
import './StepRows.css';

// The progression-step rows shared by the stretch form and the exercise forms (briefs stretch-step-rows, exercise-progression-steps):
// state and handlers in `useStepRows`, markup in `StepRowsFields`. Each row has a key that survives moves and removals, so the current step follows its row.
export function useStepRows(domId: string, steps: StretchStep[] | undefined, step: unknown) {
  const [rows, setRows] = useState<StepRow[]>(() => stepsToRows(steps));
  const [curKey, setCurKey] = useState<number | null>(() => (rows.length ? rows[clampStep(step, rows.length) - 1].key : null));
  const [curNum, setCurNum] = useState(() => clampStep(step, Math.max(rows.length, 1)));
  const focusReq = useRef<{ key: number | null; f: string } | null>(null);
  useEffect(() => { // after a move, add or remove the focus stays on what you used (or its neighbour)
    const focus = focusReq.current; focusReq.current = null;
    if (!focus) return;
    const root = document.getElementById(domId);
    const order = focus.f === 'up' ? ['up', 'down', 'n'] : focus.f === 'down' ? ['down', 'up', 'n'] : [focus.f, 'n'];
    const find = (f: string) => root?.querySelector(focus.key === null ? '[data-f=add]' : `[data-key="${focus.key}"] [data-f="${f}"]:not(:disabled)`) as HTMLElement | null;
    const el = order.map(find).find(Boolean) ?? root?.querySelector('[data-f=add]') as HTMLElement | null;
    el?.focus();
  }, [rows]); // eslint-disable-line react-hooks/exhaustive-deps
  const setRow = (key: number, patch: Partial<StepRow>) => setRows(r => r.map(x => (x.key === key ? { ...x, ...patch } : x)));
  // A link pasted into the name box goes to the link box (the field would cut it at 60 characters); the rest of the text joins the name, uncut, so a name that is too long shows its error.
  const pasteInto = (e: ClipboardEvent<HTMLInputElement>, r: StepRow) => {
    const sp = splitPastedLink(e.clipboardData.getData('text'));
    if (!sp) return;
    e.preventDefault();
    setRow(r.key, { url: sp.url, ...(sp.name ? { n: `${r.n} ${sp.name}`.trim() } : {}) });
  };
  const addRow = () => { const key = Math.max(0, ...rows.map(r => r.key)) + 1; if (rows.length >= MAX_STEPS) return; setRows(r => [...r, blankRow(key)]); focusReq.current = { key, f: 'n' }; };
  const move = (i: number, dir: number) => { setRows(r => moveRow(r, i, dir)); focusReq.current = { key: rows[i].key, f: dir < 0 ? 'up' : 'down' }; };
  const remove = (i: number) => { if (rows[i].key === curKey) { setCurKey(null); setCurNum(numberAfterRemoving(rows, i)); } setRows(r => r.filter((_, j) => j !== i)); const next = rows[i + 1] || rows[i - 1]; focusReq.current = { key: next ? next.key : null, f: 'n' }; };
  return {
    rows, setRow, pasteInto, addRow, move, remove,
    /** A nameless step, a bad link or a link in the name, shown as you type. */
    liveErr: rowsError(rows, { count: false }),
    /** Why the rows cannot be saved yet (adds the count rule), or null. */
    saveErr: () => rowsError(rows),
    /** The steps and current step to hand to the store. */
    value: () => ({ steps: rowsToSteps(rows), step: stepAfterEdit(rows, curKey, curNum) }),
  };
}

export type StepRowsState = ReturnType<typeof useStepRows>;

/** The fieldset of rows. `id` is the dom id of the fieldset ; `hint` is the note under the rows. */
export function StepRowsFields({ id, noteId, state, hint, bare }: { id: string; /** Prefix of the hint and live error ids (`<noteId>-hint`, `<noteId>-live`). */ noteId: string; state: StepRowsState; hint: ReactNode; /** Rows only, no legend: the caller provides the heading (the exercise forms' disclosure). */ bare?: boolean }) {
  const { rows, setRow, pasteInto, addRow, move, remove, liveErr } = state;
  return (
    <>
      <fieldset className="field steprows" id={id} aria-describedby={liveErr ? `${noteId}-hint ${noteId}-live` : `${noteId}-hint`}>
        {bare ? null : <legend>Progression steps (optional)</legend>}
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
      <p className="note" id={`${noteId}-hint`}>{hint}</p>
      {liveErr && <p className="note err" id={`${noteId}-live`} role="status">{liveErr}</p>}
    </>
  );
}
