// Where you were in the app, kept for this browser tab only so a refresh puts you back. A fresh
// open starts clean (board, current week). The week itself is never kept: it always opens on today's.
const KEY = 'ironlog-view';
const TABS = ['board', 'daily', 'progress', 'program', 'plans', 'settings', 'assistant'];

export function loadView(day: string): { tab?: string; mDay?: number } {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    if (!v || typeof v !== 'object') return {};
    const out: { tab?: string; mDay?: number } = {};
    if (TABS.includes(v.tab)) out.tab = v.tab;
    // The phone's day picker only makes sense on the day it was set.
    if (v.day === day && Number.isInteger(v.mDay) && v.mDay >= 1 && v.mDay <= 7) out.mDay = v.mDay;
    return out;
  } catch { return {}; }
}

export function saveView(day: string, { tab, mDay }: { tab?: string; mDay?: number | null }) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ tab, mDay, day })); } catch { /* private mode: just don't remember */ }
}

/** A manifest shortcut opens the app as `./?open=<tab>`; returns that tab when it is a real one. */
export function openFromUrl(search: string): string | undefined {
  const t = new URLSearchParams(search).get('open');
  return t && TABS.includes(t) ? t : undefined;
}
