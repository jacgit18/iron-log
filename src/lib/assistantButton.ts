// The round assistant button (brief ai-assistant-floating-button, ADR 179), as pure functions so a node test can check them: where it is drawn, and how far it
// floats above the rest or hold timer bar.

/** The width the Rest timer pill and the New program pill give up when the button sits beside them: the button (44px) plus an 8px gap. Keep in step with `body.asst .fab` in TimerBar.css. */
export const PILL_SHIFT_PX = 52;
/** The button's width and the gap to the pill beside it, for the e2e box checks and the CSS comment above. */
export const BUTTON_PX = 44;

/** The tabs the button never shows on: Settings holds the account and the assistant's own privacy text, and the Assistant page is the chat itself. */
const NO_BUTTON_TABS: readonly string[] = ['settings', 'assistant'];

/** Whether the button is drawn: an admin (the `assistant` flag), not on Settings or the Assistant page, and not while a sheet is open. */
export function showAssistantButton(input: { on: boolean; tab: string; sheetOpen: boolean }): boolean {
  return input.on && !input.sheetOpen && !NO_BUTTON_TABS.includes(input.tab);
}

/** How far the button rises above its resting place: the timer bar's measured height (0 when no bar is up). A bad reading (NaN, negative) counts as no bar. */
export function liftAboveTimerBar(barHeightPx: number): number {
  return Number.isFinite(barHeightPx) && barHeightPx > 0 ? Math.ceil(barHeightPx) : 0;
}
