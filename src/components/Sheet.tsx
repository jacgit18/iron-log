import { useEffect, useId, useLayoutEffect, useRef, type ElementType, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { useAppStore } from '../store/useAppStore.js';
import { input } from '../hooks/useFocusKeeper.js';
import { closeOrAsk } from '../lib/backNav.js';
import { isTouchScreen, revealField } from '../lib/revealField.js';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

// Modal dialog sheet over a scrim. The page behind is inert while it's open, Tab stays inside, and
// closing returns focus to the control that opened it. Clicking the scrim closes it only when the
// press also started on the scrim, so a text selection dragged out of the sheet doesn't close it.
type Props = { as?: ElementType; className?: string; children?: ReactNode; onSubmit?: (e: FormEvent<HTMLFormElement>) => void; noValidate?: boolean; [attr: string]: unknown };
export default function Sheet({ as: Tag = 'div', className = '', children, ...rest }: Props) {
  const closeModal = useAppStore(s => s.closeModal);
  const downOnScrim = useRef(false);
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const opener = document.activeElement; const openerId = opener && opener.id;
    const bg = [...document.querySelectorAll('.wrap, .timer-region, .skip')];
    bg.forEach(el => { (el as HTMLElement).inert = true; });
    const el = ref.current!;
    const h = el.querySelector('h2');
    if (h) { h.id = h.id || titleId; el.setAttribute('aria-labelledby', h.id); }
    return () => {
      bg.forEach(el => { (el as HTMLElement).inert = false; });
      const back = (opener && opener.isConnected ? opener : (openerId && document.getElementById(openerId))) as HTMLElement | null | false | '';
      if (back) back.focus({ preventScroll: !input.keyboard });
      // The opener can be removed in the same commit (Delete, or a move to another group): then its row names where focus goes, tried once the page has settled.
      const tries = (opener instanceof HTMLElement ? opener.dataset.returnTo ?? '' : '').split(' ').filter(Boolean);
      if (tries.length) setTimeout(() => {
        if (document.activeElement && document.activeElement !== document.body) return;
        for (const id of tries) {
          const to = document.getElementById(id);
          if (to) { if (!to.matches('a[href],button,input,select,textarea,[tabindex]')) to.tabIndex = -1; to.focus({ preventScroll: !input.keyboard }); break; }
        }
      }, 0);
    };
  }, [titleId]);

  // Forms start on their first field (or the one they focus themselves). Other sheets start on the
  // dialog itself, so reading begins at the top and focus never lands on a destructive button.
  useEffect(() => {
    const el = ref.current!;
    if (el.contains(document.activeElement)) return;
    const first = Tag === 'form' && el.querySelector<HTMLElement>(FOCUSABLE);
    (first || el).focus();
  }, [Tag]);

  // The on-screen keyboard covers the lower part of the sheet. On a touch screen, when a field takes focus, wait for
  // the keyboard to finish opening, then bring the field into view if it is not (a mouse or keyboard user never
  // has a keyboard in the way, so nothing moves for them).
  useEffect(() => {
    const el = ref.current!;
    let t = 0;
    const onFocusIn = (e: FocusEvent) => {
      const f = e.target as HTMLElement;
      if (!isTouchScreen() || !f.matches?.('input:not([type=checkbox]):not([type=radio]), textarea, select')) return;
      window.clearTimeout(t);
      t = window.setTimeout(() => revealField(el, f), 300);
    };
    el.addEventListener('focusin', onFocusIn);
    return () => { window.clearTimeout(t); el.removeEventListener('focusin', onFocusIn); };
  }, []);

  const trap = (e: KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const f = [...ref.current!.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => el.offsetParent !== null || el === document.activeElement);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  return (
    <div
      className="scrim"
      onPointerDown={e => { downOnScrim.current = e.target === e.currentTarget; }}
      onClick={e => { if (e.target === e.currentTarget && downOnScrim.current) closeOrAsk(closeModal); }}
    >
      {Tag === 'form' ? (
        <div ref={ref} role="dialog" aria-modal="true" tabIndex={-1} className={`sheet ${className}`.trim()} onKeyDown={trap}>
          <form className="sheetform" onSubmit={rest.onSubmit} noValidate={rest.noValidate}>{children}</form>
        </div>
      ) : (
        <Tag ref={ref} role="dialog" aria-modal="true" tabIndex={-1} className={`sheet ${className}`.trim()} onKeyDown={trap} {...rest}>{children}</Tag>
      )}
    </div>
  );
}
