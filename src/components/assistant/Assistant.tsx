import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { ask, getStatus, type ChatMessage, type DraftEvent, type Status } from '../../lib/assistantClient.js';
import { takeOpened } from '../../lib/assistantOpened.js';
import { askExtra, backTarget, blocksOf, chatFocus, checkingText, countShown, countsAsDraft, fieldHeight, MESSAGES, ORIGIN_KEY, readChips, resetText, dropRevising, revisingAfter, SUGGESTIONS, type Inline } from '../../lib/assistantView.js';
import { namesOf } from '../../lib/draftProgram.js';
import { DRAFT_LIMITS } from '../../shared/programDraft.js';
import Icon from '../Icon.jsx';
import DraftCard from './DraftCard.js';
import { useOnline } from '../settings/useOnline.js';
import { useAppStore } from '../../store/useAppStore.js';
import { navigate } from '../useRoute.js';
import './Assistant.css';

// The assistant page (brief ai-assistant, ADR 162, #/assistant): a chat about your own program, log and exercise library. Admin-only (features.ts `assistant`).
// Nothing is saved: the conversation is this page's state and goes when the page is left or New conversation is pressed.
interface Turn extends ChatMessage { read?: string[]; draft?: { event: DraftEvent; names: Record<string, string>; gone?: boolean } }

const inline = (parts: Inline[]) => parts.map((p, i) => (p.bold ? <b key={i}>{p.text}</b> : <span key={i}>{p.text}</span>));

function Reply({ text }: { text: string }) {
  return (
    <>
      {blocksOf(text).map((b, i) => (b.kind === 'ul'
        ? <ul key={i}>{b.items.map((it, j) => <li key={j}>{inline(it)}</li>)}</ul>
        : <p key={i}>{b.lines.map((l, j) => <span key={j}>{j > 0 && <br />}{inline(l)}</span>)}</p>))}
    </>
  );
}

export default function Assistant() {
  const [status, setStatus] = useState<Status | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState<string | null>(null); // the question being answered; it joins the conversation only when the answer arrives
  const [tools, setTools] = useState<string[]>([]);
  const [problem, setProblem] = useState('');
  const [capSec, setCapSec] = useState<number | null>(null);
  const [draftsMade, setDraftsMade] = useState(0);
  const [revising, setRevising] = useState<number | null>(null); // the turn whose card the next typed message changes; set only by that card's Change button
  const online = useOnline();
  const head = useRef<HTMLHeadingElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const abort = useRef<AbortController | null>(null);
  const seen = useRef<string[]>([]); // catalog exercise ids the search tool found in this conversation; sent back so a later draft may use them (the server re-reads each)
  useEffect(() => { let live = true; void getStatus().then(s => { if (live) setStatus(s); }); return () => { live = false; abort.current?.abort(); }; }, []);
  const ready = status !== null;
  useEffect(() => { if (ready) head.current?.focus({ preventScroll: true }); }, [ready]);

  const max = status?.ok ? status.maxQuestion : 1000;
  const maxMessages = status?.ok ? status.maxMessages : 20;
  const on = status?.ok === true && status.on;
  const capped = capSec !== null || (status?.ok === true && status.capped);
  const full = turns.length + 1 >= maxMessages; // the next question and its answer would pass the limit
  const blocked = pending !== null || !on || capped || full || !online;
  const left = max - draft.length;
  // The box grows with what is typed, up to four rows (a run-time height, so it is set on the element). The border counts with the padding (the box is border-box, `scrollHeight` has no border),
  // and it is measured again when the box's width changes (a rotated phone, a resized window), since the lines wrap differently.
  useLayoutEffect(() => {
    const el = field.current; if (!el) return;
    const fit = () => {
      const cs = getComputedStyle(el); const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
      el.style.height = 'auto'; el.style.height = `${fieldHeight(el.scrollHeight + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth), parseFloat(cs.lineHeight) || 22, padY)}px`;
    };
    fit();
    let width = el.clientWidth;
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => { if (el.clientWidth !== width) { width = el.clientWidth; fit(); } });
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [draft]);

  /** The card goes back with `revise: true` only when the person tapped Change this draft on it and then sends. The request form, the suggestion buttons and a plain typed question never send a card, so they always make a fresh draft or a plain question. */
  const send = async (text: string) => {
    const q = text.trim();
    if (!q || blocked) return;
    setProblem(''); setTools([]); setPending(q); setDraft('');
    const ctrl = new AbortController(); abort.current = ctrl;
    // The card being changed goes back with its request so the assistant can change it ("make Day 3 shorter"); the server checks it again.
    const target = revising !== null ? turns[revising]?.draft : undefined;
    const shownEvent = target && !target.gone ? target.event : undefined;
    const r = await ask([...turns.map(({ role, content }) => ({ role, content })), { role: 'user', content: q }], name => setTools(t => [...t, name]), ctrl.signal, { ...askExtra(shownEvent, draftsMade, seen.current), onFound: ids => { if (ctrl.signal.aborted) return; seen.current = [...new Set([...seen.current, ...ids])].slice(-DRAFT_LIMITS.catalogIds); } });
    const aborted = ctrl.signal.aborted;
    if (aborted) return; // New conversation cut this request off: nothing it returns counts, and it must not clear a Change tapped since
    setRevising(was => revisingAfter(was, { ok: r.ok, aborted }));
    if (countsAsDraft({ ok: r.ok, hasDraft: r.ok && !!r.draft, aborted })) setDraftsMade(n => n + 1);
    setPending(null);
    if (r.ok) { setTurns(t => [...t, { role: 'user', content: q }, { role: 'assistant', content: r.text, read: readChips(r.tools), ...(r.draft ? { draft: { event: r.draft, names: namesOf(r.draft.draft, useAppStore.getState().cfg) } } : {}) }]); return; }
    setDraft(q); // the question stays in the box to send again (usually not counted: see `counted`)
    if (r.reason === 'cap') { setCapSec(r.retryAfterSec ?? 0); return; }
    setProblem(r.counted ? MESSAGES.unavailableCounted : r.reason === 'offline' ? MESSAGES.offline : r.reason === 'long' ? MESSAGES.long : r.reason === 'off' ? MESSAGES.off : MESSAGES.unavailable);
    field.current?.focus();
  };
  // Back returns to the screen the chip was on (the browser's own Back, once for each opening; the tab change rewrites history.state, so its route flag cannot say). From a reload or a typed address nothing is below: it goes to the screen the chip was pressed on, else the Board.
  const back = () => {
    if (takeOpened()) { history.back(); return; }
    const to = backTarget(sessionStorage.getItem(ORIGIN_KEY));
    if (to !== 'board') navigate(to, 'replace');
    useAppStore.getState().setTab(to);
  };
  const focusChat = () => { const box = field.current; (chatFocus(!!box && !box.disabled) === 'box' ? box : head.current)?.focus(); };
  const openForm = () => useAppStore.getState().openModal({ type: 'draftform', send: (text: string) => void send(text) });
  const onSubmit = (e: FormEvent) => { e.preventDefault(); void send(draft); };
  const restart = () => { abort.current?.abort(); seen.current = []; setRevising(null); setDraftsMade(0); setTurns([]); setPending(null); setProblem(''); setTools([]); setCapSec(null); field.current?.focus(); };

  const who = (t: string) => <span className="vh">{t}</span>;
  return (
    <div className="asst">
      <header className="asst-top">
        <button type="button" className="asst-icon" aria-label="Back" onClick={back}><Icon name="chevron-left" /></button>
        <h2 id="asst-h" ref={head} tabIndex={-1}>Assistant</h2>
        {(turns.length > 0 || pending !== null) && <button type="button" className="asst-new" onClick={restart}><Icon name="plus" /> New conversation</button>}
      </header>
      <section className="asst-body" aria-labelledby="asst-h">
        {status === null && <p role="status">Loading…</p>}
        {status && !status.ok && <p className="notice" role="alert">{status.reason === 'offline' ? MESSAGES.offline : MESSAGES.unavailable}</p>}
        {status?.ok && !status.on && <p className="notice" role="status">{status.why === 'off' ? MESSAGES.off : MESSAGES.unavailable}</p>}
        {capped && <p className="notice" role="status">Today’s limit is used up. It comes back {resetText(capSec ?? (status?.ok ? status.retryAfterSec : null))}. You can still read this conversation.</p>}
        {on && turns.length === 0 && pending === null && (
          <div className="asst-empty">
            <span className="asst-avatar asst-avatar-lg" aria-hidden="true"><Icon name="spark" /></span>
            <h3>What do you want to know about your training?</h3>
            <p>It reads your program, training log and exercise library. It can also draft a new program for you to check.</p>
            <div className="asst-sugg">
              <span className="asst-sugg-h">Try one of these</span>
              {SUGGESTIONS.map(s => <button type="button" key={s} className="asst-sugg-btn" disabled={blocked} onClick={() => void send(s)}>{s}</button>)}
              <button type="button" className="asst-sugg-btn" disabled={blocked || draftsMade >= DRAFT_LIMITS.perConversation} onClick={openForm}><Icon name="spark" /> Draft a program</button>
            </div>
          </div>
        )}
        <div className="asst-log" role="log" aria-label="Conversation" aria-live="polite">
          {turns.map((t, i) => (
            <div key={i} className={`asst-msg ${t.role}`}>
              {t.role === 'user' ? <><p>{who('You: ')}{t.content}</p></> : (
                <>
                  <span className="asst-avatar" aria-hidden="true"><Icon name="spark" /></span>
                  <div className="asst-reply">
                    {who('Assistant: ')}
                    <Reply text={t.content} />
                    {t.draft && !t.draft.gone && <DraftCard event={t.draft.event} names={t.draft.names} onSaved={() => setRevising(r => dropRevising(r, i))} onChange={blocked ? undefined : () => { setRevising(i); field.current?.focus(); }} onDiscard={() => { setRevising(r => dropRevising(r, i)); setTurns(all => all.map((x, j) => (j === i ? { ...x, draft: { ...x.draft!, gone: true } } : x))); focusChat(); }} />}
                    {t.read && t.read.length > 0 && <div className="asst-read"><span>Read</span>{t.read.map(r => <span key={r} className="pill">{r}</span>)}</div>}
                  </div>
                </>
              )}
            </div>
          ))}
          {pending !== null && (
            <>
              <div className="asst-msg user"><p>{who('You: ')}{pending}</p></div>
              <p className="asst-busy" role="status">{checkingText(tools)}</p>
            </>
          )}
        </div>
        {problem && <p className="notice" role="alert">{problem}</p>}
        {full && <p className="note">{MESSAGES.long}</p>}
        <form className="asst-form" onSubmit={onSubmit}>
          {revising !== null && turns[revising]?.draft && !turns[revising]!.draft!.gone && <p className="note" role="status">Changing “{turns[revising]!.draft!.event.draft.title}”: say what to change. <button type="button" className="btn sm" onClick={() => setRevising(null)}>Cancel</button></p>}
          <div className="asst-field">
            <label htmlFor="asst-q" className="vh">Your question</label>
            <textarea id="asst-q" ref={field} rows={1} maxLength={max} value={draft} disabled={!on || capped || full || !online} readOnly={pending !== null} aria-describedby="asst-count"
              placeholder={online ? 'Ask about your program or your log' : 'The assistant needs a connection'}
              onChange={e => setDraft(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void send(draft); } }} />
            <button type="submit" className="asst-send" aria-label="Send" disabled={blocked || !draft.trim()}><Icon name="arrow-up" /></button>
          </div>
          <span id="asst-count" className={countShown(left) ? 'asst-count' : 'vh'}>{left} characters left</span>
        </form>
        <p className="asst-fine">Your questions and the data each answer needs are sent to Anthropic; your name and email are not.</p>
        <details className="asst-more">
          <summary>What else it can do and send</summary>
          <p>It can draft a program using your library, the exercise catalog and a few new exercises it proposes; you may save or discard it, and it changes nothing by itself. Save adds the catalog and new exercises to your library. A draft request sends your library’s exercise names, the words it searches the catalog for and the answers you give. It is not medical advice.</p>
        </details>
      </section>
    </div>
  );
}
