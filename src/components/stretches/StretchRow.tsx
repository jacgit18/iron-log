import type { Stretch } from '../../types.ts';
import type { AppState } from '../../store/types.ts';
import type { ReactNode } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { isStretchDone } from '../../lib/stretches.js';
import WatchLink from '../WatchLink.jsx';
import StepMarker from './StepMarker.jsx';

export function Link({ n, url, size = 'compact' }: { n: string; url?: string; size?: 'compact' | 'icon' }) {
  return url ? <WatchLink url={url} name={n} size={size} /> : null;
}

export function Row({ d, s, id, n, url, note, extra, removing, steps, onEdit, shownDone, locked }: { d: number; s: AppState; id: string; n: string; url?: string; note?: string; extra?: ReactNode; removing?: boolean; steps?: Pick<Stretch, 'steps' | 'step'>; onEdit?: () => void; /** The tick is shown as this instead of what is stored (a skipped day's warm-up). */ shownDone?: boolean; /** The tick cannot be changed. */ locked?: boolean }) {
  const week = useAppStore(x => x.strWeek);
  const done = shownDone ?? isStretchDone(week, d, id);
  return (
    <div className={`ex strrow${done ? ' idone' : ''}${removing ? ' removing' : ''}${locked ? ' skipd' : ''}`}>
      {removing && <span className="rmtag">Will be removed · tap Remove again</span>}
      <div className="exname">
        <input type="checkbox" className="chk" id={`schk-${d}-${id}`} checked={done} disabled={locked} aria-label={`Mark ${n} done`} onChange={e => s.setStretchDone(d, id, e.target.checked)} />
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
