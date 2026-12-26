import { PH_KEYS } from '../lib/data.js';
import type { Tip } from '../types.ts';
import { LIMITS } from './validate.js';

// The tips list kept in the config document as `tipList` (brief tips-library). Framework-free, so the client and the API clean it the same way.
export const TIP_MAX = 100; // tips kept
export const TIP_TITLE_MAX = 80;
export const TIP_BODY_MAX = 2000;
/** A tag is a phase key or `gen` (General). */
export const TIP_TAGS: readonly string[] = [...PH_KEYS, 'gen'];

/** The list cleaned: rows without a unique id, a title or a text are dropped, text trimmed and cut to its cap, an unknown tag or a bad exercise id removed from its row, at most 100 kept. Empty when nothing is usable. */
export function cleanTipList(v: unknown): Tip[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>(); const out: Tip[] = [];
  for (const r of v) {
    if (out.length >= TIP_MAX) break;
    if (!r || typeof r !== 'object' || Array.isArray(r)) continue;
    const x = r as Record<string, unknown>;
    if (typeof x.id !== 'string' || !x.id || x.id.length > LIMITS.text.id || seen.has(x.id)) continue;
    if (typeof x.t !== 'string' || typeof x.body !== 'string') continue;
    const t = x.t.trim().slice(0, TIP_TITLE_MAX).trim(); const body = x.body.trim().slice(0, TIP_BODY_MAX).trim();
    if (!t || !body) continue;
    seen.add(x.id);
    const tip: Tip = { id: x.id, t, body };
    if (typeof x.tag === 'string' && TIP_TAGS.includes(x.tag)) tip.tag = x.tag;
    if (typeof x.ex === 'string' && x.ex && x.ex.length <= LIMITS.text.id) tip.ex = x.ex;
    if (x.pin === true) tip.pin = true;
    out.push(tip);
  }
  return out;
}
