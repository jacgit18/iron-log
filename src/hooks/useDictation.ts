import { useCallback, useEffect, useRef, useState } from 'react';
import { BUZZ_MS, DICTATION_MESSAGES, guardWanted, heardText, listenTimers, liveText, mergeDictation, problemOf, typedSince, type DictationProblem, type Phrase, type StopReason } from '../lib/dictation.js';

// Dictation into the assistant's question box (brief ai-assistant-voice-dictation, ADR 181). This is the only file that touches the browser's speech recognition, so a server engine could replace it
// without touching the button or the box. The audio goes to the browser's speech service (Google for Chrome, Apple for Safari); this app never receives or stores it. Nothing is ever sent: the words
// land in the question box and the person presses Send.

/** The browser's recogniser, or null where there is none (Firefox). */
export function engineOf(w: SpeechWindow = window as unknown as SpeechWindow): SpeechRecognitionCtor | null {
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

let startsThisSession = 0; // how many times listening has been started since the app opened
let brokenForSession = false; // the first start threw (an installed iPhone app may do this): the mic stays hidden until the app is reloaded

export interface DictationOptions {
  /** The question box's text right now, read when listening starts and before every write. */
  getText(): string;
  setText(text: string): void;
  /** The box's maximum length. */
  max(): number;
  /** Whether the chat can take a question now (online, not capped, not full, not waiting for an answer). */
  enabled(): boolean;
  /** The screen the chat sits over; a change ends listening. */
  screen: string;
}

export interface Dictation {
  supported: boolean;
  listening: boolean;
  /** Whether the current session was started by holding the floating button (it ends on the release; the label says so). */
  byHold: boolean;
  /** A plain sentence about what went wrong, or null. */
  problem: string | null;
  /** What the screen-reader live region says. */
  announce: string;
  start(by: 'hold' | 'tap'): void;
  stop(reason: StopReason): void;
}

interface Session { rec: SpeechRecognitionLike; base: string; last: string; heard: boolean; stopped: boolean; dead: boolean }

export function useDictation(opts: DictationOptions): Dictation {
  const Engine = engineOf();
  const [broken, setBroken] = useState(brokenForSession);
  const [listening, setListening] = useState(false);
  const [byHold, setByHold] = useState(false);
  const [problem, setProblem] = useState<DictationProblem | null>(null);
  const [stoppedNote, setStoppedNote] = useState(false);
  const live = useRef<Session | null>(null);
  const o = useRef(opts);
  useEffect(() => { o.current = opts; });
  const timers = useRef<ReturnType<typeof listenTimers> | null>(null);

  const finish = useCallback((s: Session, note: boolean) => {
    if (live.current !== s) return;
    live.current = null;
    timers.current?.stop();
    setListening(false);
    if (note) setStoppedNote(true);
  }, []);

  const stop = useCallback((reason: StopReason) => {
    const s = live.current;
    if (!s) return;
    s.stopped = true;
    const hard = reason === 'closed' || reason === 'error' || reason === 'typed' || reason === 'screen' || reason === 'hidden';
    if (hard) s.dead = true; // a late result must not write into a box that has moved on
    try { if (hard) s.rec.abort(); else s.rec.stop(); } catch { /* already ended */ }
    finish(s, reason !== 'closed');
  }, [finish]);

  const start = useCallback((by: 'hold' | 'tap') => {
    if (live.current || !Engine) { if (!Engine) setProblem('unsupported'); return; }
    if (brokenForSession) { setProblem('unsupported'); return; }
    if (!o.current.enabled()) { setProblem('disabled'); return; }
    setProblem(null); setStoppedNote(false);
    const rec = new Engine();
    rec.lang = navigator.language || 'en-US';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    const base = o.current.getText();
    const s: Session = { rec, base, last: base, heard: false, stopped: false, dead: false };
    timers.current = listenTimers(
      () => stop('timeout'),
      () => { if (!s.heard) setProblem('nothing'); stop('silence'); },
      () => { setProblem('noStart'); stop('error'); }, // the microphone never opened (and no permission prompt was open)
    );
    const firstStart = startsThisSession++ === 0;
    // The clocks start when the microphone is actually open, not at `start()`: the first time, the browser's permission prompt can stay up longer than 8 s, and that wait is not silence.
    let clocks = false;
    const begin = () => { if (clocks || s.stopped || live.current !== s) return; clocks = true; timers.current?.start(); };
    rec.onaudiostart = begin; // the microphone is open (after any permission prompt)
    rec.onspeechstart = () => { begin(); timers.current?.heard(); };
    rec.onresult = e => {
      if (s.dead || (live.current !== s && !s.stopped)) return;
      begin(); // a browser that never fires `audiostart` still gets its clocks from the first result
      const phrases: Phrase[] = [];
      for (let i = 0; i < e.results.length; i++) { const r = e.results[i]; if (r && r[0]) phrases.push({ text: r[0].transcript, final: r.isFinal }); }
      const heard = heardText(phrases);
      if (heard) { s.heard = true; timers.current?.heard(); }
      // The person typed since the last write: their text wins and dictation ends.
      if (typedSince(o.current.getText(), s.last)) { if (live.current === s) stop('typed'); return; } // a late result of an older session must not stop a newer one
      const merged = mergeDictation(s.base, heard, o.current.max());
      if (merged.text !== s.last) { o.current.setText(merged.text); s.last = merged.text; }
      if (merged.truncated) { setProblem('full'); stop('ended'); }
    };
    rec.onerror = e => {
      if (s.dead) return;
      const p = problemOf(e.error);
      if (p) setProblem(p);
      // The very first start failing with service-not-allowed is how an installed iPhone app says it cannot do this at all: hide the mic for the session, keep the message. Later refusals can be fixed in settings.
      if (e.error === 'service-not-allowed' && firstStart && !s.heard) { brokenForSession = true; setBroken(true); }
      finish(s, false);
    };
    rec.onend = () => { if (live.current === s) finish(s, true); };
    try { rec.start(); } catch {
      brokenForSession = true; setBroken(true); setProblem('unsupported');
      return;
    }
    live.current = s;
    // The start guard (15 s) runs only when no permission prompt can be open: with the state `prompt` the person may take as long as they like, and the recogniser's own error or audio start ends the wait.
    const armGuard = () => { if (!clocks && !s.stopped && live.current === s) timers.current?.wait(); };
    const perm = navigator.permissions?.query ? navigator.permissions.query({ name: 'microphone' as PermissionName }) : null;
    if (perm) perm.then(r => { if (guardWanted(r.state)) armGuard(); }, armGuard); else armGuard();
    setListening(true); setByHold(by === 'hold');
    try { navigator.vibrate?.(BUZZ_MS); } catch { /* not allowed here */ }
  }, [Engine, stop, finish]);

  // Listening ends when the page is hidden, when the screen behind the chat changes, and when the chat closes.
  useEffect(() => {
    if (!listening) return;
    const hide = () => { if (document.visibilityState === 'hidden') stop('hidden'); };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, [listening, stop]);
  const screen = opts.screen;
  useEffect(() => () => { void screen; stop('screen'); }, [screen, stop]);
  useEffect(() => () => stop('closed'), [stop]);

  const supported = Engine !== null && !broken;
  return {
    supported,
    listening,
    byHold,
    problem: problem === null ? null : DICTATION_MESSAGES[problem],
    announce: liveText(listening, stoppedNote),
    start,
    stop,
  };
}
