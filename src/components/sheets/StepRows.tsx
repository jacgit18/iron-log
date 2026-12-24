import Icon from '../Icon.jsx';
import { MAX_STEPS, MAX_STEP_LEN, addRow, changeRow, moveRow, removeRow, type StepRow } from '../../shared/stretchSteps.js';
import './StepRows.css';

/** The stretch editor's progression steps: a row per step (name, optional video link, move up, move down, remove) and "+ Add step" (ADR 154, amended). The rows are the sheet's state; saving turns them into steps. */
export default function StepRows({ rows, onChange }: { rows: StepRow[]; onChange: (rows: StepRow[]) => void }) {
  return (
    <fieldset className="steprows" aria-describedby="stretch-steps-hint">
      <legend>Progression steps (optional)</legend>
      {rows.map((r, i) => (
        <div className="steprow" key={r.key} role="group" aria-label={`Step ${i + 1}`}>
          <span className="stepnum" aria-hidden="true">{i + 1}</span>
          <input className="stepname" maxLength={MAX_STEP_LEN} value={r.n} placeholder="Step name" aria-label={`Step ${i + 1} name`} onChange={e => onChange(changeRow(rows, i, { n: e.target.value }))} />
          <input className="steplink" type="url" value={r.url} placeholder="Video link (optional)" aria-label={`Step ${i + 1} video link`} onChange={e => onChange(changeRow(rows, i, { url: e.target.value }))} />
          <span className="stepctl">
            <button type="button" className="btn sm ghost" aria-label={`Move step ${i + 1} up`} aria-disabled={i === 0} onClick={() => onChange(moveRow(rows, i, -1))}><Icon name="arrow-up" /></button>
            <button type="button" className="btn sm ghost" aria-label={`Move step ${i + 1} down`} aria-disabled={i === rows.length - 1} onClick={() => onChange(moveRow(rows, i, 1))}><Icon name="arrow-down" /></button>
            <button type="button" className="btn sm ghost" aria-label={`Remove step ${i + 1}`} onClick={() => onChange(removeRow(rows, i))}><Icon name="close" /></button>
          </span>
        </div>
      ))}
      <button type="button" className="btn sm ghost stepadd" id="stretch-step-add" aria-disabled={rows.length >= MAX_STEPS} onClick={() => onChange(addRow(rows))}><Icon name="plus" /> Add step</button>
    </fieldset>
  );
}
