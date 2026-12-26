import type { StretchPhase } from '../../types.ts';
import type { ReactNode } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { occasionalFold, occasionalTally } from '../../lib/stretches.js';
import Icon from '../Icon.jsx';
import './Stretches.css';

// Occasional on a phone: one closed fold row ("Occasional 1/3") that opens the groups; its label is the row, so the cards inside carry no pill.
export default function OccasionalFold({ d, phase, open, onToggle, children }: { d: number; phase: StretchPhase; open: boolean; onToggle: () => void; children: ReactNode }) {
  const items = useAppStore(x => x.stretches);
  const week = useAppStore(x => x.strWeek);
  const f = occasionalFold(occasionalTally(items, week, d, phase));
  return (
    <>
      <button type="button" className="occfold" id={`socc-btn-${phase}-${d}`} aria-expanded={open} aria-controls={`socc-${phase}-${d}`} onClick={onToggle}>
        <span className="tag">{f.text}</span>{' '}
        <span className="occn">{f.count}<span className="vh"> done</span><Icon name={open ? 'chevron-up' : 'chevron-down'} /></span>
      </button>
      <div className="occlist" id={`socc-${phase}-${d}`} hidden={!open}>{open && children}</div>
    </>
  );
}
