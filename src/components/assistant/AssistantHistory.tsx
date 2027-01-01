import { useEffect, useMemo, useRef, useState } from 'react';
import { HISTORY_WORDS, hasDraft, removeItem, sections, snippetOf, SYNCED_MAX_BYTES, timeLabel, UNDO_MS, upsert, type Conversation } from '../../lib/assistantHistory.js';
import { clearHistory, readHistory, useAssistantChat, writeHistory } from '../../store/assistantChat.js';
import { useAppStore } from '../../store/useAppStore.js';
import Icon from '../Icon.jsx';
import Notice from '../Notice.jsx';
import './AssistantHistory.css';

// The History view inside the assistant sheet (brief ai-assistant-chat-restyle-history, synced by ADR 210): the saved conversations, searchable, with delete (Undo) and Clear all.
// It is not a screen of its own (no address; Back and Escape close the sheet as for every sheet): the header's Back swaps the sheet back to the chat.
export default function AssistantHistory({ onBack, onOpened, onClose }: { onBack: () => void; onOpened: () => void; onClose: () => void }) {
  const pending = useAssistantChat(s => s.pending !== null);
  const keepFailed = useAssistantChat(s => s.keepFailed);
  const [items, setItems] = useState<Conversation[]>(() => readHistory().items);
  const chats = useAppStore(s => s.chats);
  useEffect(() => { setItems(readHistory().items); }, [chats]); // another device's chats arrive while History is open
  const [query, setQuery] = useState('');
  const [undo, setUndo] = useState<Conversation | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [failed, setFailed] = useState(false);
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => { back.current?.focus({ preventScroll: true }); }, []);
  const [now] = useState(() => Date.now()); // when History was opened: the groups and times are read from it
  const list = useMemo(() => sections(items, now, query), [items, now, query]);
  const open = (c: Conversation) => { if (useAssistantChat.getState().openConversation(c)) onOpened(); };
  const del = (c: Conversation) => { const next = removeItem(readHistory().items, c.id); if (!writeHistory(next)) { setFailed(true); return; } setFailed(false); setItems(next); setUndo(c); }; // a refused write keeps the row and says so
  const restore = () => { if (!undo) return; const next = upsert(readHistory().items, undo, useAppStore.getState().storeMode === 'db' ? SYNCED_MAX_BYTES : undefined); if (!writeHistory(next)) { setFailed(true); return; } setFailed(false); setItems(next); setUndo(null); };
  const clearAll = () => { setFailed(false); clearHistory(); setItems([]); setConfirm(false); setUndo(null); };
  const empty = items.length === 0;
  return (
    <div className="asstchat asst-hist">
      <header className="asst-top">
        <button type="button" className="asst-icon" aria-label="Back to the chat" ref={back} onClick={onBack}><Icon name="chevron-left" /></button>
        <h2 id="asst-h">{HISTORY_WORDS.title}</h2>
        {!empty && <button type="button" className="asst-new" onClick={() => setConfirm(true)}>Clear all<span className="vh"> history</span></button>}
        <button type="button" className="asst-icon" aria-label="Close the assistant" onClick={onClose}><Icon name="close" /></button>
      </header>
      {confirm && (
        <div className="asst-hist-confirm" role="alertdialog" aria-labelledby="asst-clear-q">
          <p id="asst-clear-q">{HISTORY_WORDS.confirmClear}</p>
          <div className="actions"><button type="button" className="btn danger" onClick={clearAll}>Clear all history</button><button type="button" className="btn" onClick={() => setConfirm(false)}>Cancel</button></div>
        </div>
      )}
      {keepFailed && !failed && <p className="notice" role="status">{HISTORY_WORDS.blocked}</p>}
      {failed && <p className="notice" role="status">{HISTORY_WORDS.deleteFailed}</p>}
      {pending && <p className="asst-hist-banner" role="status">{HISTORY_WORDS.busy}</p>}
      {empty ? (
        <div className="asst-hist-empty">
          <b>{HISTORY_WORDS.empty}</b>
          <span>{HISTORY_WORDS.emptyHint}</span>
          <button type="button" className="asst-new" onClick={onBack}><Icon name="plus" /> New conversation</button>
        </div>
      ) : (
        <>
          <div className="asst-hist-search">
            <Icon name="search" />
            <label htmlFor="asst-hs" className="vh">Search conversations</label>
            <input id="asst-hs" type="search" value={query} placeholder="Search conversations" autoComplete="off" onChange={e => setQuery(e.target.value)} />
          </div>
          <div className="asst-hist-list">
            {list.length === 0 && <p className="note">{HISTORY_WORDS.noMatch}</p>}
            {list.map(sec => (
              <section key={sec.group} aria-label={sec.group}>
                <h3 className="asst-hist-grp">{sec.group}</h3>
                <ul>
                  {sec.items.map(c => (
                    <li key={c.id} className="asst-hist-row">
                      <button type="button" className="asst-hist-open" disabled={pending} onClick={() => open(c)}>
                        <b>{c.title}{hasDraft(c) && <span className="asst-hist-tag">Draft</span>}</b>
                        <small>{snippetOf(c)}</small>
                        <i>{timeLabel(c.at, now)}</i>
                      </button>
                      <button type="button" className="asst-icon" aria-label={`Delete ${c.title}`} onClick={() => del(c)}><Icon name="trash" /></button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
      {undo && <Notice kind="undo" expire={{ ms: UNDO_MS, onExpire: () => setUndo(null), key: undo.id }} actions={[{ label: 'Undo', onClick: restore }]}>Deleted “{undo.title}”.</Notice>}
      <p className="asst-hist-foot">{HISTORY_WORDS.foot}</p>
    </div>
  );
}
