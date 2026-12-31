/** The Program tab view an address asks for. `program/tips` is Exercises on its Tips side (ADR 192); `a` and `b` are the editor; a view the screen has no button for falls back to Programs. */
export function programView(asked: string | null, views: readonly string[]): { view: string; tips: boolean } {
  const a = asked === 'a' || asked === 'b' || !asked ? 'program' : asked;
  if (a === 'tips') return { view: 'exercises', tips: true };
  return { view: views.includes(a) ? a : 'program', tips: false };
}
