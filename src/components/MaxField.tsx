import type { ReactNode } from 'react';
import { MAX_ERR, parseMax } from '../lib/machineMax.js';
import './MaxField.css';

// The heaviest weight one machine goes to, for one exercise (brief machine-max-weight). Empty means no limit. Sits under Weight step.
export default function MaxField({ value, onChange, children }: { value: string; onChange: (text: string) => void; children?: ReactNode }) {
  const p = parseMax(value);
  return (
    <div className="field maxfield">
      <label htmlFor="f-max">Machine max (lb)</label>
      <input id="f-max" type="text" inputMode="decimal" autoComplete="off" value={value} placeholder="No limit" onChange={e => onChange(e.target.value)} />
      {!p.ok && <span className="note err" role="alert">{MAX_ERR}</span>}
      {children}
    </div>
  );
}

// Shown under the sets when a weight typed there is above the max: the log still saves, and one tap raises the max to that weight.
export function AboveMax({ max, weight, onRaise }: { max: number; weight: number; onRaise: () => void }) {
  return (
    <div className="abovemax" role="status">
      <span>Above your machine max ({max} lb). It still saves.</span>
      <button type="button" className="btn sm" id="raise-max" onClick={onRaise}>Raise max to {weight} lb</button>
    </div>
  );
}
