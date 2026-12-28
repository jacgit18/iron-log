// Whether the Assistant page was opened from the assistant button in this tab (brief ai-assistant): then Back is the browser's Back, which returns to the Program or Progress screen it
// was opened from. A reload or a typed address has no such entry below it, so Back there goes to Program. (The route flag in history.state cannot be used: the tab change that
// the chip makes rewrites the entry's state, see src/lib/backNav.ts.)
let opened = false;
export const markOpened = (): void => { opened = true; };
/** True once for each opening: reading it clears it, so a second Back after a reload-like jump does not walk out of the app. */
export const takeOpened = (): boolean => { const was = opened; opened = false; return was; };
