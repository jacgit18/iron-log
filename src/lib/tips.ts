import { PHASES, PH_KEYS } from './data.js';
import { hasFilter, matchesQuery } from './experimentFilter.js';
import { TIP_BODY_MAX, TIP_MAX, TIP_TAGS, TIP_TITLE_MAX } from '../shared/tipList.js';
import type { PhaseKey, ProgramCfg, Tip } from '../types.ts';

// The Tips library (brief tips-library): what shows, in what order, what a search keeps. Pure, so the view only wires it.
export { TIP_BODY_MAX, TIP_MAX, TIP_TITLE_MAX };
export { noteParts } from './todoGoals.js';

/** The tag choices in the sheet and the filter: General first, then the app's phases. Value is what is stored. */
export const TIP_TAG_OPTIONS: { value: string; label: string }[] = [{ value: 'gen', label: 'General' }, ...PH_KEYS.map(k => ({ value: k as string, label: PHASES[k as PhaseKey].label }))];

/** The name shown for a stored tag; '' for none or an unknown one. */
export const tagLabel = (tag: string | undefined) => TIP_TAG_OPTIONS.find(o => o.value === tag)?.label ?? '';

/** True when the list is full: New tip says so. */
export const atTipCap = (list: readonly Tip[]) => list.length >= TIP_MAX;

/** The title as typed, ready to store: trimmed and cut to its cap; '' when nothing is left. */
export const tipTitle = (raw: string) => raw.trim().slice(0, TIP_TITLE_MAX).trim();

/** A tag as the sheet holds it: kept only when it is General or a phase, else ''. */
export const cleanTag = (tag: string) => (TIP_TAGS.includes(tag) ? tag : '');

/** The exercise a tip links to, or '' when it has none or the exercise is no longer in the library (the tip keeps its text and drops the link). */
export const tipExercise = (cfg: Pick<ProgramCfg, 'ex'>, t: Tip) => (t.ex && cfg.ex?.[t.ex] ? t.ex : '');

/** The tips a search and a tag keep, in stored order (newest first): the search matches the title and the text. */
export const filterTips = (list: readonly Tip[], q: string, tag: string): Tip[] => list.filter(t => (!tag || t.tag === tag) && matchesQuery(q, t.t, t.body));

/** The shown tips split into Pinned (first) and the rest, each in stored order. */
export function groupTips(shown: readonly Tip[]): { pinned: Tip[]; rest: Tip[] } {
  return { pinned: shown.filter(t => t.pin), rest: shown.filter(t => !t.pin) };
}

/** The Tag filter shows above six tips, like Ideas to try. */
export const showTagFilter = (total: number) => hasFilter(total);

/** The tag filter that applies: the chosen tag only while the Tag filter is shown (above six tips) and some tip still has it; otherwise '' so a hidden or stale choice never hides tips. */
export const activeTag = (list: readonly Tip[], tag: string) => (showTagFilter(list.length) && list.some(t => t.tag === tag) ? tag : '');

/** The tags a filter can offer: only those some tip has, in the order of the sheet's choices, so the list does not jump as you type. */
export const tagsPresent = (list: readonly Tip[]) => TIP_TAG_OPTIONS.filter(o => list.some(t => t.tag === o.value));

/** The text of a tip on one line for the closed row: whitespace collapsed. */
export const tipPreview = (body: string) => body.replace(/\s+/g, ' ').trim();

/** The Program header's Tips button: "Tips · 3". */
export const tipsButtonLabel = (count: number): string => `Tips · ${count}`;
