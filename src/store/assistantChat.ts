import { create } from 'zustand';
import { ask, getStatus, type ChatMessage, type DraftEvent, type Status } from '../lib/assistantClient.js';
import { askExtra, countsAsDraft, MESSAGES, readChips, revisingAfter, dropRevising } from '../lib/assistantView.js';
import { namesOf, type CardDay } from '../lib/draftProgram.js';
import { DRAFT_LIMITS } from '../shared/programDraft.js';
import { useAppStore } from './useAppStore.js';

// The assistant's conversation, kept in memory for as long as the app is open (brief ai-assistant-floating-button, PR 2, ADR 180): closing the sheet and opening it again resumes it,
// New conversation or a reload clears it. Nothing is written to the device or the server. The request itself lives here, not in the sheet, so closing the sheet while an answer is
// on its way loses nothing; only New conversation cuts a request off.
export interface SavedDraft { id: string; name: string; added: number }
export interface Turn extends ChatMessage { read?: string[]; draft?: { event: DraftEvent; names: Record<string, string>; gone?: boolean; saved?: SavedDraft; /** What the card showed when it was saved (its rows would resolve to library exercises afterwards). */ frozen?: CardDay[]; /** The days left open (the first when unset). */ open?: number[] } }

export interface ChatState {
  /** The screen the sheet was opened from (a tab name); display only, never sent. */
  from: string | null;
  status: Status | null;
  turns: Turn[];
  /** What is typed in the question box (kept so a closed sheet resumes with it). */
  text: string;
  /** The question being answered; it joins the conversation only when the answer arrives. */
  pending: string | null;
  tools: string[];
  problem: string;
  capSec: number | null;
  draftsMade: number;
  /** The turn whose card the next typed message changes; set only by that card's Change button. */
  revising: number | null;
  /** Set when the button opens the sheet, cleared when focus is back on the button: the button is not drawn while any sheet is open, so it takes focus back the moment it is drawn again. */
  returnFocus: boolean;
  setFrom(tab: string | null): void;
  setReturnFocus(on: boolean): void;
  loadStatus(): Promise<void>;
  setText(text: string): void;
  setRevising(turn: number | null): void;
  send(text: string): Promise<void>;
  restart(): void;
  saveDraft(turn: number, saved: SavedDraft, frozen: CardDay[]): void;
  /** Which days of a draft card are open, kept so reopening the sheet shows the card as it was left. */
  setDraftOpen(turn: number, days: number[]): void;
  discardDraft(turn: number): void;
}

/** What stops a question from being sent right now: one is already being answered, the assistant is off, the day's allowance is used, the conversation is full, or there is no connection. */
export function chatBlocked(s: Pick<ChatState, 'status' | 'turns' | 'pending' | 'capSec'>, online: boolean): boolean {
  const ok = s.status?.ok === true ? s.status : null;
  const capped = s.capSec !== null || ok?.capped === true;
  const full = s.turns.length + 1 >= (ok ? ok.maxMessages : 20); // the next question and its answer would pass the limit
  return s.pending !== null || !ok?.on || capped || full || !online;
}

let abort: AbortController | null = null;
let seen: string[] = []; // catalog exercise ids the search tool found in this conversation; sent back so a later draft may use them (the server re-reads each)

const initial = () => ({ status: null as Status | null, turns: [] as Turn[], text: '', pending: null as string | null, tools: [] as string[], problem: '', capSec: null as number | null, draftsMade: 0, revising: null as number | null });

export const useAssistantChat = create<ChatState>((set, get) => ({
  from: null,
  returnFocus: false,
  ...initial(),
  setReturnFocus: returnFocus => set({ returnFocus }),
  setFrom: from => set({ from }),
  // Asked each time the sheet opens. A good answer that says the allowance is back clears the used-up state kept from earlier; a failed call (offline) never replaces a good status, so a working chat stays usable.
  loadStatus: async () => {
    const s = await getStatus();
    if (s.ok) set(cur => ({ status: s, ...(!s.capped && cur.capSec !== null ? { capSec: null } : {}) }));
    else if (get().status?.ok !== true) set({ status: s });
  },
  setText: text => set({ text }),
  setRevising: revising => set({ revising }),
  /** The card goes back with `revise: true` only when the person tapped Change this draft on it and then sends. The request form, the suggestion buttons and a plain typed question never send a card, so they always make a fresh draft or a plain question. */
  send: async text => {
    const q = text.trim();
    const s0 = get();
    if (!q || chatBlocked(s0, typeof navigator === 'undefined' || navigator.onLine !== false)) return;
    set({ problem: '', tools: [], pending: q, text: '' });
    const ctrl = new AbortController(); abort = ctrl;
    // The card being changed goes back with its request so the assistant can change it ("make Day 3 shorter"); the server checks it again.
    const target = s0.revising !== null ? s0.turns[s0.revising]?.draft : undefined;
    const shownEvent = target && !target.gone && !target.saved ? target.event : undefined;
    const r = await ask([...s0.turns.map(({ role, content }) => ({ role, content })), { role: 'user', content: q }], name => { if (!ctrl.signal.aborted) set(s => ({ tools: [...s.tools, name] })); }, ctrl.signal, { ...askExtra(shownEvent, s0.draftsMade, seen), onFound: ids => { if (ctrl.signal.aborted) return; seen = [...new Set([...seen, ...ids])].slice(-DRAFT_LIMITS.catalogIds); } });
    const aborted = ctrl.signal.aborted;
    if (aborted) return; // New conversation cut this request off: nothing it returns counts, and it must not clear a Change tapped since
    set(s => ({ revising: revisingAfter(s.revising, { ok: r.ok, aborted }), ...(countsAsDraft({ ok: r.ok, hasDraft: r.ok && !!r.draft, aborted }) ? { draftsMade: s.draftsMade + 1 } : {}), pending: null }));
    if (r.ok) {
      const draft = r.draft ? { event: r.draft, names: namesOf(r.draft.draft, useAppStore.getState().cfg) } : undefined;
      set(s => ({ turns: [...s.turns, { role: 'user', content: q }, { role: 'assistant', content: r.text, read: readChips(r.tools), ...(draft ? { draft } : {}) }] }));
      return;
    }
    set({ text: q }); // the question stays in the box to send again (usually not counted: see `counted`)
    if (r.reason === 'cap') { set({ capSec: r.retryAfterSec ?? 0 }); return; }
    set({ problem: r.counted ? MESSAGES.unavailableCounted : r.reason === 'offline' ? MESSAGES.offline : r.reason === 'long' ? MESSAGES.long : r.reason === 'off' ? MESSAGES.off : MESSAGES.unavailable });
  },
  restart: () => { abort?.abort(); abort = null; seen = []; set({ ...initial(), status: get().status, text: get().text }); },
  /** A saved card cannot be changed, so its Change tap ends; it keeps what it showed and its Saved line, so reopening the sheet does not offer Save a second time. */
  saveDraft: (turn, saved, frozen) => set(s => ({ turns: s.turns.map((t, i) => (i === turn && t.draft ? { ...t, draft: { ...t.draft, saved, frozen } } : t)), revising: dropRevising(s.revising, turn) })),
  setDraftOpen: (turn, open) => set(s => ({ turns: s.turns.map((t, i) => (i === turn && t.draft ? { ...t, draft: { ...t.draft, open } } : t)) })),
  discardDraft: turn => set(s => ({ turns: s.turns.map((t, i) => (i === turn && t.draft ? { ...t, draft: { ...t.draft, gone: true } } : t)), revising: dropRevising(s.revising, turn) })),
}));
