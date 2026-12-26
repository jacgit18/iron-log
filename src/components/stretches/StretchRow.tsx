import type { Stretch } from '../../types.ts';
import type { AppState } from '../../store/types.ts';
import type { ReactNode } from 'react';
import WatchLink from '../WatchLink.jsx';
import StepMarker from './StepMarker.jsx';

export function Link({ n, url, size = 'compact' }: { n: string; url?: string; size?: 'compact' | 'icon' }) {
  return url ? <WatchLink url={url} name={n} size={size} /> : null;
}

// A reference row: the name (a button that opens the edit form), its note, the step marker when it has steps, and the play link. Nothing to tick.
export function Row({ d, s, id, n, url, note, extra, removing, steps, onEdit }: { d: number; s: AppState; id: string; n: string; url?: string; note?: string; extra?: ReactNode; removing?: boolean; steps?: Pick<Stretch, 'steps' | 'step'>; onEdit?: () => void}) {
  return (
    <div className={`ex strrow${removing ? ' removing' : ''}`}>
      {removing && <span className="rmtag">Will be removed · tap Remove again</span>}
      <div className="exname">
        {onEdit
          ? <button type="button" className="exh rmname strname" id={`sedit-${d}-${id}`} aria-label={`Edit ${n}`} onClick={onEdit}>{n}</button>
          : <span className="exh rmname">{n}</span>}
        <Link n={n} url={url} size="icon" />
        {extra}
      </div>
      {note && <div className="note">{note}</div>}
      {steps?.steps && <StepMarker item={{ id, n, ...steps }} d={d} onMove={dir => s.moveStretchStep(id, dir)} />}
    </div>
  );
}
