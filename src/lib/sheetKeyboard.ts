// How far the on-screen keyboard covers the bottom of the page, in px (0 when none): the layout viewport's height minus the visual viewport's bottom edge. iOS Safari and some Android browsers keep
// the layout viewport (and `dvh`) the same when the keyboard opens, so a bottom sheet lifts itself by this much. A gap under `MIN_INSET` is browser chrome, not a keyboard, and a zoomed page (scale not 1) also shrinks the visual viewport with no keyboard, so it reads 0.
export const MIN_KEYBOARD_INSET = 80;
export function keyboardInset(layoutHeight: number, visualHeight: number, visualTop: number, scale = 1): number {
  if (!(Math.abs(scale - 1) < 0.01)) return 0;
  const inset = Math.round(layoutHeight - visualHeight - Math.max(0, visualTop)); // an overscroll bounce can make offsetTop negative; that is not keyboard
  return Number.isFinite(inset) && inset >= MIN_KEYBOARD_INSET ? inset : 0;
}
