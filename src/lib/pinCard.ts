// When the Board's phone week card stays pinned at the top while the page scrolls. The pinned part (week row, Mode line, day tabs, Body weight) is about a quarter of a normal phone screen; with large text or a short screen it grows to most of it and covers the cards under it, and the floating Rest timer button can sit on the card being tapped. Over half the screen, the card scrolls with the page instead (owner, 2026-12-28, preview "E with Fix 2").
export const PIN_LIMIT = 0.5;

export function staysPinned(pinnedPx: number, viewportPx: number): boolean {
  if (!(viewportPx > 0)) return true; // unknown screen: keep the long-standing pinned card
  return pinnedPx <= viewportPx * PIN_LIMIT;
}

export type Screen = { w: number; h: number };

// The screen height to judge by: the tallest seen at this width. The on-screen keyboard and the browser's toolbar only shrink the live height, so judging by it would flip the card between pinned and scrolling while someone types in Body weight or scrolls on a small phone (review of PR 1175). A different width (rotation, a window resize) starts over.
export function tallestScreen(seen: Screen | null, now: Screen): Screen {
  if (!seen || seen.w !== now.w) return { w: now.w, h: now.h };
  return { w: seen.w, h: Math.max(seen.h, now.h) };
}
