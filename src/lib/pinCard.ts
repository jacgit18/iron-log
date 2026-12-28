// When the Board's phone week card stays pinned at the top while the page scrolls. The pinned part (week row, Mode line, day tabs, Body weight) is about a quarter of a normal phone screen; with large text or a short screen it grows to most of it and covers the cards under it, and the floating Rest timer button can sit on the card being tapped. Over half the screen, the card scrolls with the page instead (owner, 2026-12-28, preview "E with Fix 2").
export const PIN_LIMIT = 0.5;

export function staysPinned(pinnedPx: number, viewportPx: number): boolean {
  if (!(viewportPx > 0)) return true; // unknown screen: keep the long-standing pinned card
  return pinnedPx <= viewportPx * PIN_LIMIT;
}
