import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { staysPinned, tallestScreen, type Screen } from '../lib/pinCard.js';
import { tabAfterKey, type DayTab } from '../lib/weekDayTabs.js';
import './WeekDayCard.css';

// The phone's week and day control as one card (brief week-day-joined-tabs): the week row on top (children), the day tabs under it (`afterClick` runs after a tap, not after a key, so keyboard moves do not scroll the page), the selected day underlined, the whole card pinned while the page scrolls. The Board, Stretches and Nutrition each pass their own week row and tabs; what a tab says and which keys move between them is lib/weekDayTabs.ts. Board and Stretches keep their own week bar on a wide screen; Nutrition draws this card on every screen from 700 px (brief week-day-joined-tabs): up to 1439 px with the day tabs (the days on screen come shaded, `shaded` on the tab), from 1440 px without tabs (`tabs` empty, the seven columns are the day control), and on a wide screen `footer` holds the add-food toolbar under a hairline. The Board's phone card (brief board-card-filters-weight) adds `header` (the filter row above the week row, scrolls away while the rest stays pinned), `under` (Body weight, under the day tabs) and `caption` (one line between the week row and the day tabs: the Board's Program mode menu). A card with a header stops being pinned when its pinned part is over half the screen (`wdc-free`, lib/pinCard.ts).
export default function WeekDayCard({ children, tabs, selected, onPick, idPrefix, controls, afterClick, footer, header, under, caption }: {
  children: ReactNode; tabs: DayTab[]; selected: string; onPick: (id: string) => void; idPrefix: string; controls?: (id: string) => string; afterClick?: () => void; footer?: ReactNode; header?: ReactNode; under?: ReactNode; caption?: ReactNode;
}) {
  const at = tabs.findIndex(t => t.id === selected);
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => { // a card with a footer publishes its height, for the scroll offset under it (NutritionBoard.css)
    const el = card.current; if (!footer || !el) return;
    const set = () => document.documentElement.style.setProperty('--wdc-h', `${Math.round(el.getBoundingClientRect().height)}px`);
    set(); const ro = new ResizeObserver(set); ro.observe(el);
    return () => { ro.disconnect(); document.documentElement.style.removeProperty('--wdc-h'); };
  }, [!footer]); // eslint-disable-line react-hooks/exhaustive-deps
  const head = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { // a card with a header (the Board's phone filter row) scrolls that row away and pins the rest: it publishes the header's height as the pin offset (--wdc-hh, on the card) and the pinned part's height for the scroll offset (--wdc-pin, on the page); measured before paint so the row is never pinned for a frame
    const el = card.current, h = head.current; if (!header || !el || !h) return;
    const root = document.documentElement;
    let seen: Screen | null = null;
    const set = () => {
      const hh = Math.round(h.getBoundingClientRect().height);
      el.style.setProperty('--wdc-hh', `${hh}px`);
      const pinned = Math.round(el.getBoundingClientRect().height) - hh; // the same whether or not the card is pinned, so freeing it cannot flip it back
      seen = tallestScreen(seen, { w: window.innerWidth, h: window.innerHeight });
      const free = !staysPinned(pinned, seen.h); // large text or a short screen: the whole card scrolls with the page (lib/pinCard.ts)
      el.classList.toggle('wdc-free', free);
      root.style.setProperty('--wdc-pin', free ? '0px' : `${pinned}px`);
    };
    set(); const ro = new ResizeObserver(set); ro.observe(h); ro.observe(el); window.addEventListener('resize', set);
    return () => { ro.disconnect(); window.removeEventListener('resize', set); el.classList.remove('wdc-free'); el.style.removeProperty('--wdc-hh'); root.style.removeProperty('--wdc-pin'); };
  }, [!header]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`wdc${header ? ' wdc-hasHead' : ''}`} ref={card}>
      {header && <div className="wdc-head" ref={head}>{header}</div>}
      <div className="weekbar wdc-week">{children}</div>
      {caption && <div className="wdc-caption">{caption}</div>}
      {tabs.length > 0 && <div className="wdc-tabs" role="tablist" aria-label="Day" onKeyDown={e => {
        const n = tabAfterKey(e.key, Math.max(at, 0), tabs.length); if (n == null) return;
        e.preventDefault(); const els = e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]'); onPick(tabs[n]!.id); els[n]?.focus({ preventScroll: true }); // by position: the tab ids can change with the week
      }}>
        {tabs.map(t => (
          <button type="button" role="tab" key={t.id} id={`${idPrefix}${t.id}`} aria-selected={t.id === selected} aria-controls={controls?.(t.id)} tabIndex={t.id === selected ? 0 : -1}
            className={`${t.done ? 'full' : ''}${t.today ? ' today' : ''}${t.swapped ? ' swapped' : ''}${t.shaded ? ' shaded' : ''}`.trim()} aria-label={t.label} onClick={() => { onPick(t.id); afterClick?.(); }}>
            <b aria-hidden="true">{t.head}</b>{' '}<span aria-hidden="true">{t.sub}</span>
          </button>
        ))}
      </div>}
      {footer && <div className="wdc-foot">{footer}</div>}
      {under && <div className="wdc-under">{under}</div>}
    </div>
  );
}
