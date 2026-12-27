/* The Board's one Ideas to try section holds two lists, Exercises and Stretches (brief ideas-to-try-one-section). Pure text and
   memory helpers; the two lists stay two documents. */
export type IdeaKind = 'exercises' | 'stretches';
export const IDEA_KINDS: IdeaKind[] = ['exercises', 'stretches'];
/** Device-only key (under `ironlog:`) for the tab used last. */
export const IDEA_TAB_KEY = 'ideastab';

/** The tab read back from storage; anything else (nothing, a damaged value) is Exercises. */
export const readIdeaKind = (v: unknown): IdeaKind => (v === 'stretches' ? 'stretches' : 'exercises');

/** A switch label: the kind and its count, `Exercises · 3`. */
export const ideaTabLabel = (kind: IdeaKind, count: number) => `${kind === 'stretches' ? 'Stretches' : 'Exercises'} · ${count}`;

const SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** The weekdays (0 Sunday to 6 Saturday) of this week a stretch idea is already on: its one-day rows, by name, each day once, ascending. */
export const stretchIdeaDays = (extra: { n: string; day: number }[], name: string): number[] =>
  [...new Set(extra.filter(x => x.n === name).map(x => x.day))].sort((a, b) => a - b);

/** The status line of a stretch idea card, the way the exercise card says it. */
export const stretchIdeaStatus = (days: number[]) => (days.length ? `On ${days.map(d => SHORT[d] ?? '').filter(Boolean).join(', ')} this week` : 'Not on a day yet');

/** The chip text of a stretch idea: its group, with "moved from Library only" folded in for an entry that came from the old library. */
export const stretchIdeaChips = (e: { group?: string; fromLibrary?: boolean }): string[] =>
  e.fromLibrary ? [`${e.group ? `${e.group} · ` : ''}moved from Library only`] : e.group ? [e.group] : [];
