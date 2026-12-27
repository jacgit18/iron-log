import type { StretchPhase } from '../../types.ts';
import type { ReactNode } from 'react';
import { OCCASIONAL } from '../../lib/stretches.js';
import { groupCount } from '../../lib/groupFold.js';
import Icon from '../Icon.jsx';
import './Stretches.css';

// Occasional on a phone: one closed fold row ("Occasional 3") that opens the groups; its label is the row, so the cards inside carry no pill. `count` is how many stretches it holds.
export default function OccasionalFold({ d, phase, count, open, onToggle, children }: { d: number; phase: StretchPhase; count: number; open: boolean; onToggle: () => void; children: ReactNode }) {
  const n = groupCount(count);
  return (
    <>
      <button type="button" className="occfold" id={`socc-btn-${phase}-${d}`} aria-expanded={open} aria-controls={`socc-${phase}-${d}`} onClick={onToggle}>
        <span className="tag">{OCCASIONAL}</span>{' '}
        <span className="occn">{n.count}<span className="vh">{n.word}</span><Icon name={open ? 'chevron-up' : 'chevron-down'} /></span>
      </button>
      <div className="occlist" id={`socc-${phase}-${d}`} hidden={!open}>{open && children}</div>
    </>
  );
}
