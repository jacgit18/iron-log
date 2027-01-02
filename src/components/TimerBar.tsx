import { useEffect, useRef } from 'react';
import { liftAboveTimerBar } from '../lib/assistantButton.js';
import { useTimerStore, mmss } from '../store/useTimerStore.js';
import { useAppStore } from '../store/useAppStore.js';
import Icon from './Icon.js';
import './TimerBar.css';

export default function TimerBar() {
  const t = useTimerStore();
  const tab = useAppStore(s => s.tab);
  useEffect(() => { document.body.classList.toggle('timing', !!t.mode); }, [t.mode]);
  // The bar's measured height goes to --timerbar-h so the round assistant button floats above the bar (AssistantButton.css); no bar, no variable.
  const barRef = useRef<HTMLDivElement>(null);
  const barUp = !!t.mode;
  useEffect(() => {
    const root = document.documentElement.style;
    const el = barRef.current;
    if (!barUp || !el) { root.removeProperty('--timerbar-h'); return; }
    const publish = () => root.setProperty('--timerbar-h', `${liftAboveTimerBar(el.getBoundingClientRect().height)}px`);
    publish();
    if (typeof ResizeObserver === 'undefined') return () => root.removeProperty('--timerbar-h');
    const ro = new ResizeObserver(publish);
    ro.observe(el);
    return () => { ro.disconnect(); root.removeProperty('--timerbar-h'); };
  }, [barUp]);

  if (!t.mode) {
    if (tab !== 'board') return null;
    return <button type="button" className="fab" aria-label="Rest timer" title="Rest timer" onClick={t.startRest}><Icon name="timer" /></button>;
  }
  const r = t.remaining();
  const label = t.mode === 'hold' && t.sets ? `Hold ${t.set}/${t.sets} · ${t.exName}` : t.label;
  return (
    <div className="timerbar" ref={barRef} role="timer" aria-live="off" data-mode={t.mode === 'hold' ? 'hold' : 'rest'}>
      <div className="tb-bar"><i style={{ width: `${Math.max(0, Math.min(100, (1 - r / t.dur) * 100))}%` }} /></div>
      <div className="tb-row">
        <div className="tb-main">
          <span className="tb-label" aria-live="polite">{label}</span>
          <span className="tb-time">{mmss(r)}</span>
        </div>
        <div className="tb-btns">
          <button type="button" className="btn sm" aria-label="15 seconds less" onClick={() => t.nudge(-15)}>−15</button>
          <button type="button" className="btn sm" aria-label="15 seconds more" onClick={() => t.nudge(15)}>+15</button>
          <button type="button" className="btn sm" onClick={t.togglePause}>{t.paused != null ? 'Resume' : 'Pause'}</button>
          <button type="button" className="btn sm" onClick={t.stop}>Stop</button>
        </div>
      </div>
    </div>
  );
}
