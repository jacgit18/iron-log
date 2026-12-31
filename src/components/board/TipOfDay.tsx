import { useState } from 'react';
import { LS } from '../../lib/storage.js';
import { TIP_HIDE_KEY, pinnedTips, tipHiddenToday, tipOfDay } from '../../lib/tipOfDay.js';
import { tipPreview } from '../../lib/tips.js';
import { ymd } from '../../shared/dates.js';
import { useAppStore } from '../../store/useAppStore.js';
import { useToday } from '../../store/useToday.js';
import { navigate } from '../useRoute.js';
import Icon from '../Icon.jsx';
import './TipOfDay.css';

// Brief board-tip-of-the-day (ADR 200): one pinned tip a day under the week card. The pick is a pure function of the pinned list and
// today's local date (lib/tipOfDay.ts), so nothing is stored but the "hide for today" date on this device. No pinned tip: nothing is drawn.
export default function TipOfDay() {
  const list = useAppStore(s => s.cfg.tipList);
  const today = useToday(s => s.today);
  const [hiddenNow, setHiddenNow] = useState(''); // a refused write (storage full or blocked) still hides it until the page reloads
  const key = ymd(today);
  const tip = tipOfDay(pinnedTips(list), key);
  if (!tip || hiddenNow === key || tipHiddenToday(LS.get(TIP_HIDE_KEY), key)) return null;
  const hide = () => { LS.set(TIP_HIDE_KEY, key); setHiddenNow(key); };
  const seeAll = () => { useAppStore.getState().setTab('program'); navigate('program/tips', 'push'); };
  return (
    <div className="notice tipday" role="region" aria-label="Pinned tip">
      <div className="tipday-main">
        <span className="tipday-label">Pinned tip</span>
        <span className="tipday-line"><b className="tipday-title">{tip.t}</b> <span className="tipday-text">{tipPreview(tip.body)}</span></span>
      </div>
      <button type="button" className="btn sm ghost tipday-btn" onClick={seeAll}>See all</button>
      <button type="button" className="btn sm ghost tipday-btn" aria-label="Hide the pinned tip for today" onClick={hide}><Icon name="close" /></button>
    </div>
  );
}
