import type { Stretch, StretchPhase, StretchTier } from '../../types.ts';
import { useAppStore } from '../../store/useAppStore.js';
import { tierLabel } from '../../lib/stretches.js';
import { groupCount, groupDomId } from '../../lib/groupFold.js';
import Icon from '../Icon.jsx';
import { Row } from './StretchRow.jsx';
import './Stretches.css';

// One stretch group as a reference list: a header button (chevron, name, how many stretches) that folds the rows, then the rows. Nothing to tick (brief stretch-reference-list).
// The Warm-up group is an ordinary group here (ADR 165 keeps it first of its day; there is no Add button of its own, + New stretch has the Group field).
export default function GroupCard({ d, name, items, tier, phase, pill, closed, onToggle }: { d: number; name: string; items: Stretch[]; tier: StretchTier; phase: StretchPhase; pill?: string; closed: boolean; onToggle: () => void }) {
  const s = useAppStore.getState();
  const n = groupCount(items.length);
  const id = `sgrp-${d}-${tier}-${phase}-${groupDomId(name)}`;
  return (
    <article className="card" aria-label={`${name}, ${tierLabel(tier)}`}>
      <button type="button" className="grphead" id={id} aria-expanded={!closed} aria-controls={`${id}-rows`} onClick={onToggle}>
        <Icon name={closed ? 'chevron-right' : 'chevron-down'} />
        <span className="tag">{name}</span>
        {pill && <span className="occpill">{pill}</span>}
        <span className="grpn">{n.count}<span className="vh">{n.word}</span></span>
      </button>
      <div className="grprows" id={`${id}-rows`} hidden={closed}>
        {!closed && items.map((i) => <Row key={i.id} d={d} s={s} id={i.id} n={i.n} url={i.url} note={i.note} steps={i} editable returnTo={`${id} sphase-${phase}-${d} col-${d + 1}`} />)}
      </div>
    </article>
  );
}
