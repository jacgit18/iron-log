import { atTipCap, cleanTag, tipTitle, TIP_BODY_MAX, TIP_MAX } from '../lib/tips.js';
import type { Tip } from '../types.ts';
import type { Flag, StoreGet, StoreSet, TipListSlice } from './types.ts';

const uid = () => 'T' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const SCOPE = 'tip';
const quote = (t: string) => `“${t.length > 40 ? t.slice(0, 39) + '…' : t}”`;

// Tips live in `cfg.tipList` (ADR 161): saved and synced as part of the config document, so every change goes through mutateCfg.
export const tipListSlice = (_set: StoreSet, get: StoreGet, flag: Flag): TipListSlice => {
  const list = () => get().cfg.tipList || [];
  const write = (next: Tip[]) => get().mutateCfg(c => { if (next.length) c.tipList = next; else delete c.tipList; });
  return {
    saveTip(d) {
      if (get().blocked()) return 'Still loading. Try again in a moment.';
      const t = tipTitle(d.t); if (!t) return 'Type a title for the tip.';
      const body = d.body.trim(); if (!body) return 'Type the text of the tip.';
      if (body.length > TIP_BODY_MAX) return `Keep the text to ${TIP_BODY_MAX} characters.`;
      const tag = cleanTag(d.tag);
      const cur = d.id ? list().find(x => x.id === d.id) : undefined;
      if (d.id && !cur) return 'That tip is gone.';
      const next: Tip = { id: cur ? cur.id : uid(), t, body, ...(tag ? { tag } : {}), ...(d.ex ? { ex: d.ex } : {}), ...(d.pin ? { pin: true } : {}) };
      if (!cur && atTipCap(list())) return `You have ${TIP_MAX} tips, the most the list holds. Delete one first.`;
      if (!write(cur ? list().map(x => (x.id === cur.id ? next : x)) : [next, ...list()])) return 'Could not save the tip. Try again.';
      flag('Tip saved'); get().closeModal();
      return null;
    },
    toggleTipPin(id) {
      if (get().blocked()) return;
      const cur = list().find(x => x.id === id); if (!cur) return;
      const set = (on: boolean) => write(list().map(x => { if (x.id !== id) return x; const { pin: _p, ...rest } = x; return on ? { ...rest, pin: true } : rest; }));
      const on = !cur.pin;
      if (!set(on)) return;
      get().noteRemoved(SCOPE, `${quote(cur.t)} ${on ? 'to Pinned' : 'from Pinned'}`, () => { if (!list().some(x => x.id === id)) return false; return set(!on); }, { verb: on ? 'Pinned' : 'Unpinned', undone: on ? 'Unpinned' : 'Pinned' });
    },
    deleteTip(id) {
      if (get().blocked()) return;
      const all = list(); const i = all.findIndex(x => x.id === id); if (i < 0) return;
      const tip = all[i];
      if (!write(all.filter(x => x.id !== id))) return;
      get().noteRemoved(SCOPE, `the tip ${quote(tip.t)}`, () => {
        if (list().some(x => x.id === id) || atTipCap(list())) return false;
        const now = list(); const at = Math.min(i, now.length);
        return write([...now.slice(0, at), tip, ...now.slice(at)]);
      });
    },
  };
};
