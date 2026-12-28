// How far the on-screen keyboard covers the bottom of the page, in px (0 when none): the layout viewport's height minus the visual viewport's bottom edge. iOS Safari and some Android browsers keep
// the layout viewport (and `dvh`) the same when the keyboard opens, so a bottom sheet lifts itself by this much. A gap under `MIN_INSET` is browser chrome, not a keyboard.
export const MIN_KEYBOARD_INSET = 80;
export function keyboardInset(layoutHeight: number, visualHeight: number, visualTop: number): number {
  const inset = Math.round(layoutHeight - visualHeight - visualTop);
  return Number.isFinite(inset) && inset >= MIN_KEYBOARD_INSET ? inset : 0;
}
