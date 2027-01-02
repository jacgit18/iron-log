import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { CONSENT_LABEL } from '../../lib/assistantConsent.js';
import { assistantContext } from '../../lib/assistantContext.js';
import { placeholderFor } from '../../lib/dictation.js';
import { blocksOf, chatFocus, checkingText, countShown, fieldHeight, MESSAGES, resetText, type Inline } from '../../lib/assistantView.js';
import { useDictation } from '../../hooks/useDictation.js';
import { DRAFT_LIMITS } from '../../shared/programDraft.js';
import Icon from '../Icon.jsx';
import DraftCard from './DraftCard.js';
import MealDraftCard from './MealDraftCard.js';
import PriceDraftCard from './PriceDraftCard.js';
import RecipeDraftCard from './RecipeDraftCard.js';
import WeekDraftCard from './WeekDraftCard.js';
import { useOnline } from '../settings/useOnline.js';
import { useAppStore } from '../../store/useAppStore.js';
import { chatBlocked, useAssistantChat, type RecipeAt } from '../../store/assistantChat.js';
import { useAssistantHold } from '../../store/assistantHold.js';
import './Assistant.css';

const AssistantHistory = lazy(() => import('./AssistantHistory.js')); // its own chunk: History is not in the first load

// The assistant chat (brief ai-assistant, ADR 162; a sheet or side panel over the current screen since ADR 180): a chat about your own program, log and exercise library. Everyone signed in.
// The conversation lives in the in-memory chat store (store/assistantChat.ts), so closing and reopening the sheet resumes it; each answer is also saved to History, which syncs with the account (ADR 210).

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

// Sets the question box's height to its text (a run-time height). The border counts with the padding (the box is border-box, `scrollHeight` has no border).
function fitField(el: HTMLTextAreaElement) {
  const cs = getComputedStyle(el); const borderY = parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
  const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + borderY;
  el.style.height = 'auto'; el.style.height = `${fieldHeight(el.scrollHeight + borderY, parseFloat(cs.lineHeight) || 22, padY)}px`;
}

export default function Assistant({ onClose }: { onClose: () => void }) {
  const { status, consent, turns, text: draft, pending, tools, problem, capSec, draftsMade, revising, from } = useAssistantChat();
  const { agree, send, restart, setText, setRevising, saveDraft, discardDraft, discardMeal, discardWeek, weekAdded, discardPrices, pricesSaved, discardRecipe, recipeSaved, setRecipeUsual, priceRecipe, setDraftOpen } = useAssistantChat.getState();
  const online = useOnline();
  const [view, setView] = useState<'chat' | 'history'>('chat'); // History is a view inside this sheet, not a screen: closing the sheet resets it, so opening always shows the chat
  const head = useRef<HTMLHeadingElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { void useAssistantChat.getState().loadStatus(); }, []);
  const ready = status !== null;
  useEffect(() => { if (ready) head.current?.focus({ preventScroll: true }); }, [ready]);

  const ctx = assistantContext(from);
  const max = status?.ok ? status.maxQuestion : 1000;
  const maxMessages = status?.ok ? status.maxMessages : 20;
  const on = status?.ok === true && status.on;
  const capped = capSec !== null || (status?.ok === true && status.capped);
  const full = turns.length + 1 >= maxMessages; // the next question and its answer would pass the limit
  const blocked = chatBlocked({ status, turns, pending, capSec }, online);
  const left = max - draft.length;
  const locked = blocked || !consent; // nothing is sent before the box is ticked (the store refuses it too)
  // Dictation (brief ai-assistant-voice-dictation, ADR 181): the words go into the question box and are never sent. A hold on the floating button starts it (the button is gone once the chat is up, so the
  // hold is read from the store) and the release stops it; the mic button starts and stops it by tap.
  const tab = useAppStore(s => s.tab);
  const holding = useAssistantHold(s => s.holding);
  const heldStart = useRef(false);
  const dictation = useDictation({ getText: () => useAssistantChat.getState().text, setText, max: () => max, enabled: () => on && !blocked && view === 'chat', screen: tab });
  const { start: startDictation, stop: stopDictation } = dictation;
  useEffect(() => {
    if (holding && ready && view === 'chat' && !heldStart.current) { heldStart.current = true; startDictation('hold'); }
    if (!holding && heldStart.current) { heldStart.current = false; stopDictation('release'); }
  }, [holding, ready, view, startDictation, stopDictation]);
  useEffect(() => { if (view === 'history' && dictation.listening) stopDictation('closed'); }, [view, dictation.listening, stopDictation]); // the question box is not on screen in History: listening ends, and nothing it hears lands later
  useEffect(() => { if (blocked && dictation.listening) stopDictation('typed'); }, [blocked, dictation.listening, stopDictation]); // Send (a question on its way) ends listening
  useEffect(() => () => useAssistantHold.getState().set(false), []);
  // The box grows with what is typed, up to four rows (a run-time height, so it is set on the element; see `fitField`).
  useLayoutEffect(() => {
    const el = field.current; if (!el) return;
    fitField(el);
  }, [draft, view]);
  // The width watcher is made once per view, not on each keystroke; it measures again only when the box's width changes (a rotated phone, a resized window).
  useLayoutEffect(() => {
    const el = field.current; if (!el || typeof ResizeObserver === 'undefined') return;
    let width = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      fitField(el);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [view]);

  const focusChat = () => { const box = field.current; (chatFocus(!!box && !box.disabled) === 'box' ? box : head.current)?.focus(); };
  // The form is its own sheet (one modal at a time): it opens in place of this one and sends the question through the store, then brings the chat back (DraftForm.tsx).
  const openForm = () => useAppStore.getState().openModal({ type: 'draftform' });
  const onSubmit = (e: FormEvent) => { e.preventDefault(); void send(draft); };
  const reset = () => { restart(); field.current?.focus(); };

  const showChat = () => { setView('chat'); setTimeout(focusChat, 0); };
  // One box, drawn in the scrolling area (the foot does not grow): with the starter questions, else beside the note at the end. Unticking it withdraws the agreement.
  const consentBox = (
    <div className="asst-consent">
      <label><input type="checkbox" checked={consent} onChange={e => agree(e.target.checked)} /> <span>{CONSENT_LABEL}</span></label>
      <a href="/privacy.html" target="_blank" rel="noopener">Privacy Policy</a>
    </div>
  );
  const emptyChat = on && turns.length === 0 && pending === null;
  const who = (t: string) => <span className="vh">{t}</span>;
  if (view === 'history') {
    return (
      <Suspense fallback={<p role="status" className="asst-hist-loading">Loading…</p>}>
        <AssistantHistory onBack={showChat} onOpened={showChat} onClose={onClose} />
      </Suspense>
    );
  }
  return (
    <div className="asstchat">
      <header className="asst-top">
        <h2 id="asst-h" ref={head} tabIndex={-1}>Assistant</h2>
        <button type="button" className="asst-new asst-hbtn" onClick={() => setView('history')} aria-label="History"><Icon name="history" /><span className="asst-hword">History</span></button>
        {(turns.length > 0 || pending !== null) && <button type="button" className="asst-new asst-hbtn" onClick={reset} aria-label="New conversation"><Icon name="plus" /><span className="asst-hword">New conversation</span></button>}
        <button type="button" className="asst-icon" aria-label="Close the assistant" onClick={onClose}><Icon name="close" /></button>
      </header>
      <p className="asst-context" data-screen={ctx.screen}>{ctx.line}</p>
      <section className="asst-scroll" aria-labelledby="asst-h">
        {status === null && <p role="status">Loading…</p>}
        {status && !status.ok && <p className="notice" role="alert">{status.reason === 'offline' ? MESSAGES.offline : MESSAGES.unavailable}</p>}
        {status?.ok && !status.on && <p className="notice" role="status">{status.why === 'off' ? MESSAGES.off : MESSAGES.unavailable}</p>}
        {capped && <p className="notice" role="status">Today’s limit is used up. It comes back {resetText(capSec ?? (status?.ok ? status.retryAfterSec : null))}. You can still read this conversation.</p>}
        {emptyChat && (
          <div className="asst-empty">
            <span className="asst-avatar asst-avatar-lg" aria-hidden="true"><Icon name="spark" /></span>
            <h3>What do you want to know about your training?</h3>
            <p>It reads your program, training log and exercise library when a question is about you, and answers general fitness and food questions too. It can also draft a new program, or a meal from the foods you saved, for you to check.</p>
            {consentBox}
            <div className="asst-sugg">
              <span className="asst-sugg-h">Try one of these</span>
              {ctx.suggestions.map(s => <button type="button" key={s} className="asst-sugg-btn" disabled={locked} onClick={() => void send(s)}>{s}</button>)}
              <button type="button" className="asst-sugg-btn" disabled={locked || draftsMade >= DRAFT_LIMITS.perConversation} onClick={openForm}><Icon name="spark" /> Draft a program</button>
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
                    {t.draft && !t.draft.gone && <DraftCard event={t.draft.event} names={t.draft.names} saved={t.draft.saved ?? null} frozen={t.draft.frozen} revision={t.draft.change} openDays={t.draft.open} onOpenDays={days => setDraftOpen(i, days)} onSaved={(saved, shown) => saveDraft(i, saved, shown)} onChange={locked ? undefined : () => { setRevising(i); field.current?.focus(); }} onDiscard={() => { discardDraft(i); focusChat(); }} />}
                    {t.meal && !t.meal.gone && <MealDraftCard event={t.meal.event} onDiscard={() => { discardMeal(i); focusChat(); }} />}
                    {t.week && !t.week.gone && <WeekDraftCard event={t.week.event} done={!!t.week.done} onAdded={() => weekAdded(i)} onDiscard={() => { discardWeek(i); focusChat(); }} />}
                    {t.prices && !t.prices.gone && <PriceDraftCard event={t.prices.event} saved={t.prices.saved ?? null} onSaved={saved => pricesSaved(i, saved)} onDiscard={() => { discardPrices(i); focusChat(); }} />}
                    {([t.recipe, t.recipe?.also] as const).map((card, n) => card && !card.gone && <RecipeDraftCard key={n} turn={card} onSaved={() => recipeSaved(i, n as RecipeAt)} onDiscard={() => { discardRecipe(i, n as RecipeAt); focusChat(); }} onPrice={() => void priceRecipe(i, n as RecipeAt)} onUsual={usual => setRecipeUsual(i, n as RecipeAt, usual)} />)}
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
        {on && !emptyChat && consentBox}
        {on && <p className="asst-note">It can draft a program using your library, the exercise catalog and a few new exercises it proposes; you may save or discard it, and it changes nothing by itself. Save adds the catalog and new exercises to your library. A draft request sends your library’s exercise names, the words it searches the catalog for and the answers you give. To draft a meal it looks up the foods you saved that match your words and sends their names, units and usual amounts, never their calories; it logs nothing, you review the meal in Combine foods and tap Log yourself. To plan a week of meals it looks up your saved foods and reads your plan; it shows a card, and nothing is added to your plan unless you tap Add to plan (you can undo it). It can also write a recipe, or a recipe and its sauce, for you to check: it looks up the saved foods you mention, and its ingredient lines are sent to work out the numbers from USDA food data, and nothing is saved unless you tap Save to Recipes. It can also draft estimated prices for groceries you bought that have none, and nothing is saved unless you tap Save prices. It is not medical advice.</p>}
      </section>
      <div className="asst-foot">
        {problem && <p className="notice" role="alert">{problem}</p>}
        {dictation.problem && <p className="notice" role="alert">{dictation.problem}</p>}
        {full && <p className="note">{MESSAGES.long}</p>}
        {on && !consent && draft.trim() !== '' && <p className="note" role="status">Tick the box about Anthropic to send.</p>}
        <form className="asst-form" onSubmit={onSubmit}>
          {revising !== null && turns[revising]?.draft && !turns[revising]!.draft!.gone && <p className="note" role="status">Changing “{turns[revising]!.draft!.event.draft.title}”: say what to change. <button type="button" className="btn sm" onClick={() => setRevising(null)}>Cancel</button></p>}
          {dictation.listening && <p className="asst-listen" aria-hidden="true">Listening… {dictation.byHold ? 'release to stop' : 'tap the mic to stop'}</p>}
          <span className="vh" role="status" aria-live="polite">{dictation.announce}</span>
          <div className="asst-field">
            <label htmlFor="asst-q" className="vh">Your question</label>
            <textarea id="asst-q" ref={field} rows={1} maxLength={max} value={draft} disabled={!on || capped || full || !online} readOnly={pending !== null} aria-describedby="asst-count"
              placeholder={placeholderFor({ online, dictation: dictation.supported })}
              onChange={e => { if (dictation.listening) stopDictation('typed'); setText(e.target.value); }}
              onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void send(draft); } }} />
            {dictation.supported && (
              <button type="button" className="asst-mic" aria-pressed={dictation.listening} aria-label={dictation.listening ? 'Stop dictating' : 'Dictate'}
                onClick={() => (dictation.listening ? stopDictation('tap') : startDictation('tap'))}><Icon name="mic" /></button>
            )}
            <button type="submit" className="asst-send" aria-label="Send" disabled={locked || !draft.trim()}><Icon name="arrow-up" /></button>
          </div>
          <span id="asst-count" className={countShown(left) ? 'asst-count' : 'vh'}>{left} characters left</span>
        </form>
        <p className="asst-fine">Your questions and the data each answer needs are sent to Anthropic; your name and email are not. Anything you type, such as what you ate, is sent too. For a nutrition question it sends only day totals and targets, never the names of what you ate. A kitchen saved under My kitchen in Settings is sent with every question.</p>
        {dictation.supported && <p className="asst-fine">The mic uses your browser’s own speech service (for example Google in Chrome and Apple in Safari), which hears your voice; this app never receives or stores the audio.</p>}
      </div>
    </div>
  );
}
