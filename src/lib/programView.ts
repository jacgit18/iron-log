/** The Program tab view an address asks for. `program/tips` is the Tips page (ADR 199); `a` and `b` are the editor; a view the screen has no button for (including the retired `exercises`, which route.ts redirects to Settings) falls back to Programs. */
export function programView(asked: string | null, views: readonly string[]): string {
  const a = asked === 'a' || asked === 'b' || !asked ? 'program' : asked;
  if (a === 'tips') return 'tips';
  return views.includes(a) ? a : 'program';
}
