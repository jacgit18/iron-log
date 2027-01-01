// One synced assistant conversation as the server accepts it (brief assistant-history-sync, ADR 210): a shape and size check, nothing rewritten.
// The app cleans a conversation field by field with `cleanConversation` (lib/assistantHistory.ts) before it sends it and after it pulls it;
// the server only stores and returns it, and the assistant never reads these rows, so a card field the app adds later needs nothing here.

/** What the app cuts a conversation to before it is sent (the command body limit is 100 kb). */
export const CHAT_FIT_BYTES = 80_000;
/** What the server refuses past. */
export const CHAT_MAX_BYTES = 90_000;

export interface ChatRow { id: string; at: number; title: string; turns: unknown[] }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
export const chatBytes = (v: unknown): number => new TextEncoder().encode(JSON.stringify(v)).length;

// What jsonb cannot hold: a NUL, or half of a surrogate pair (half an emoji). JSON.stringify writes both as \\uXXXX escapes, and a whole pair as itself.
const UNSTORABLE = /(?<!\\)(?:\\\\)*\\u(?:0000|d[89a-f][0-9a-f]{2})/;

/** The conversation when it may be stored, else null. */
export function validChatRow(v: unknown): ChatRow | null {
  if (!isObj(v) || typeof v.id !== 'string' || v.id.length < 1 || v.id.length > 100) return null;
  if (typeof v.at !== 'number' || !Number.isFinite(v.at) || typeof v.title !== 'string' || v.title.length > 200) return null;
  if (!Array.isArray(v.turns) || v.turns.length < 1 || v.turns.length > 200) return null;
  if (!v.turns.every(t => isObj(t) && (t.role === 'user' || t.role === 'assistant') && typeof t.content === 'string')) return null;
  const text = JSON.stringify(v);
  if (UNSTORABLE.test(text) || chatBytes(v) > CHAT_MAX_BYTES) return null;
  return v as unknown as ChatRow;
}
