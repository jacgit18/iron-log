import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { showAssistantButton } from '../../lib/assistantButton.js';
import { KNOWN_KEY } from '../../lib/gate.js';
import { LS } from '../../lib/storage.js';
import { HOLD_MS, IDLE, stepHold, type HoldState } from '../../lib/holdGesture.js';
import { useAssistantChat } from '../../store/assistantChat.js';
import { useAssistantHold } from '../../store/assistantHold.js';
import { useSuspended } from '../../sync/suspendedState.js';
import { useAppStore } from '../../store/useAppStore.js';
import Icon from '../Icon.jsx';
import './AssistantButton.css';

/** The round assistant button (brief ai-assistant-floating-button, ADR 179, 180): one entry point on every screen but Settings for a signed-in account, hidden while a sheet is open. It opens the chat as a sheet or
 *  side panel over the screen (the `assistant` Modal type), so the screen behind keeps its place and its address. While drawn it sets body.asst, which moves the Rest timer pill and the New program
 *  pill 52px left (TimerBar.css), the way body.timing is set; a sheet hides only the button. The button is not drawn while the sheet is up, so it takes focus back the moment it is drawn again. */
const openChat = (tab: string) => {
  useAssistantChat.getState().setFrom(tab);
  useAssistantChat.getState().setReturnFocus(true);
  useAppStore.getState().openModal({ type: 'assistant' });
};

/** Press and hold (brief ai-assistant-voice-dictation, ADR 181): the pure state machine in lib/holdGesture.ts decides; this wires pointer events to it. The chat opens at the hold and the button is then
 *  not drawn, so the release is read by window listeners set up here (they outlive the button), and the click or text-select or context menu a long press may bring is swallowed. */
function trackHold(e: ReactPointerEvent<HTMLButtonElement>, tab: string, swallowClick: () => void, clearIgnore: () => void) {
  const target = e.currentTarget;
  let state: HoldState = stepHold(IDLE, { type: 'down', x: e.clientX, y: e.clientY, at: performance.now(), id: e.pointerId }).state;
  try { target.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
  const apply = (r: ReturnType<typeof stepHold>) => {
    state = r.state;
    if (r.effect === 'ignore-click') { slid = true; swallowClick(); }
    if (r.effect === 'hold') {
      held = true;
      swallowClick();
      useAssistantHold.getState().set(true);
      openChat(tab);
    }
    if (r.effect === 'release') useAssistantHold.getState().set(false);
  };
  let held = false;
  let slid = false; // a slide is over only at the lift: the click that follows it must be ignored then, however long the slide lasted
  const timer = window.setTimeout(() => apply(stepHold(state, { type: 'tick', at: performance.now() })), HOLD_MS); // `stepHold` allows a few ms of early timer
  const quiet = (ev: Event) => ev.preventDefault(); // no context menu or text select while the finger is down
  const done = (ev: PointerEvent) => {
    if (ev.pointerId !== e.pointerId) return;
    window.clearTimeout(timer);
    if (slid) swallowClick();
    apply(stepHold(state, { type: ev.type === 'pointerup' ? 'up' : 'cancel', id: e.pointerId }));
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', done);
    window.removeEventListener('pointercancel', done);
    if (held) { // the release can land on the scrim that has taken the button's place: that click is not a tap on anything
      // only a click on the scrim (or the gone button's place) is eaten: a quick tap on something in the sheet, such as the mic, still works
      const eat = (ev: Event) => { const t = ev.target as Element | null; if (t?.classList?.contains('scrim') || t?.id === 'asstbtn') { ev.stopPropagation(); ev.preventDefault(); } };
      window.addEventListener('click', eat, true);
      window.setTimeout(() => window.removeEventListener('click', eat, true), 400);
    }
    window.setTimeout(clearIgnore, 100); // the click that follows a release comes at once; one that never comes must not leave a later keyboard press ignored
    // the menu that a long press raises can arrive just after the release
    window.setTimeout(() => { window.removeEventListener('contextmenu', quiet); window.removeEventListener('selectstart', quiet); }, 400);
  };
  const move = (ev: PointerEvent) => apply(stepHold(state, { type: 'move', x: ev.clientX, y: ev.clientY, id: ev.pointerId }));
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', done);
  window.addEventListener('pointercancel', done);
  window.addEventListener('contextmenu', quiet);
  window.addEventListener('selectstart', quiet);
}

export default function AssistantButton() {
  // A signed-in session has been seen and not signed out (lib/gate.ts). An expired one pauses sync for auth, and a suspended account is refused by the server: the chat could only fail then, so no button.
  const expired = useAppStore(s => s.sync?.state === 'paused' && s.sync.pausedBecause === 'auth');
  const suspended = useSuspended();
  const on = LS.get(KNOWN_KEY) === true && !expired && !suspended;
  const tab = useAppStore(s => s.tab);
  const sheetOpen = useAppStore(s => s.modal !== null);
  const shown = showAssistantButton({ on, tab, sheetOpen });
  const placed = showAssistantButton({ on, tab, sheetOpen: false }); // body.asst follows this, not `shown`: the pills keep their place while a sheet hides only the button
  useEffect(() => {
    document.body.classList.toggle('asst', placed);
    return () => document.body.classList.remove('asst');
  }, [placed]);
  useEffect(() => {
    if (!shown || !useAssistantChat.getState().returnFocus) return;
    useAssistantChat.getState().setReturnFocus(false);
    document.getElementById('asstbtn')?.focus({ preventScroll: true });
  }, [shown]);
  const ignoreClick = useRef(false); // set by a hold or a slide: the click that follows it is not a tap
  useEffect(() => { if (shown) ignoreClick.current = false; }, [shown]); // drawn again after a hold: a fresh start
  const swallowClick = () => { ignoreClick.current = true; }; // cleared by the click it swallows or by the next press, never by a clock: a slow slide still ends in an ignored click
  if (!shown) return null;
  return (
    <button type="button" id="asstbtn" className="asstbtn" aria-label="Open the assistant"
      onPointerDown={e => { if (e.isPrimary && (e.pointerType !== 'mouse' || e.button === 0)) { ignoreClick.current = false; trackHold(e, tab, swallowClick, () => { ignoreClick.current = false; }); } }}
      onClick={() => {
        if (ignoreClick.current) { ignoreClick.current = false; return; }
        openChat(tab);
      }}><Icon name="spark" /></button>
  );
}
