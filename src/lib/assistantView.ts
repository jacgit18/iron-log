// What the Assistant page shows (brief ai-assistant, ADR 162), as pure functions so a node test can check them: the reply's small formatting
// (paragraphs, "- " lists, **bold**; nothing else is drawn, so there is no markdown package), the tool names, and the plain-words messages.

import type { DraftEvent } from './assistantClient.js';
import { DRAFT_LIMITS, type DraftRequest, type ProgramDraft } from '../shared/programDraft.js';

export type Inline = { text: string; bold: boolean };
export type Block = { kind: 'p'; lines: Inline[][] } | { kind: 'ul'; items: Inline[][] };

export function inlineOf(line: string): Inline[] {
  return line.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map(part => (/^\*\*[^*]+\*\*$/.test(part) ? { text: part.slice(2, -2), bold: true } : { text: part, bold: false }));
}

/** The model's reply as blocks: a run of lines is one paragraph, a run of "- " or "* " lines is one list, a blank line ends either. Anything else the model writes is plain text. */
export function blocksOf(text: string): Block[] {
  const blocks: Block[] = [];
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const line = raw.trim();
    if (!line) { blocks.push({ kind: 'p', lines: [] }); continue; } // a blank line ends the block above (the empty paragraph is dropped below)
    const item = /^[-*]\s+(.*)$/.exec(line);
    const last = blocks[blocks.length - 1];
    if (item) {
      if (last?.kind === 'ul') last.items.push(inlineOf(item[1]!));
      else blocks.push({ kind: 'ul', items: [inlineOf(item[1]!)] });
    } else if (last?.kind === 'p' && last.lines.length > 0) {
      last.lines.push(inlineOf(line));
    } else blocks.push({ kind: 'p', lines: [inlineOf(line)] });
  }
  return blocks.filter(b => (b.kind === 'p' ? b.lines.length > 0 : b.items.length > 0));
}

const TOOL_WORDS: Record<string, string> = {
  get_program: 'your program',
  list_exercises: 'your exercises',
  get_exercise_history: 'an exercise\u2019s history',
  get_stalled_exercises: 'which lifts have stalled',
  get_weekly_sets_by_muscle: 'sets by muscle',
  get_recent_personal_bests: 'your recent bests',
  get_training_frequency: 'how often you train',
  search_exercise_catalog: 'the exercise catalog',
  find_saved_foods: 'your saved foods',
  get_nutrition_day: 'your day\u2019s nutrition',
  get_nutrition_week: 'your week\u2019s nutrition',
  get_week_plan: 'your meal plan',
  get_grocery_prices: 'your grocery prices',
  foods_for_remaining: 'foods that fit what is left',
  propose_meal: 'a meal draft',
  propose_prices: 'a price draft',
  propose_week: 'a week draft',
  propose_recipe: 'a recipe draft',
  draft_program: 'a draft program',
};
export const toolWords = (name: string): string => TOOL_WORDS[name] ?? 'your data';

/** "Checking your program…" while the tools are read, the last one named. */
export const checkingText = (tools: readonly string[]): string => (tools.length ? (tools[tools.length - 1] === 'draft_program' ? 'Drafting your program…' : tools[tools.length - 1] === 'propose_recipe' ? 'Writing your recipe…' : `Reading ${toolWords(tools[tools.length - 1]!)}…`) : 'Checking your program…');

/** The chips under an answer: what was read, each once. */
export const readChips = (tools: readonly string[]): string[] => [...new Set(tools.map(toolWords))];

/** When the day's allowance comes back, in words ("in about 5 hours"). */
export function resetText(sec: number | null | undefined): string {
  if (!sec || sec <= 0) return 'later today';
  if (sec < 90 * 60) return `in about ${Math.max(1, Math.round(sec / 60))} minutes`;
  return `in about ${Math.round(sec / 3600)} hours`;
}

export const SUGGESTIONS = ['Which exercises have stalled?', 'Is my weekly volume balanced?', 'How many sets did I do for back last month?', 'What did I lift for my last three sessions of leg extension?'] as const;

/** The request form's limits and words (brief ai-assistant-phase-2). */
export const DRAFT_FORM = { startFrom: [{ id: '', label: 'New program' }, { id: 'A', label: 'Program A' }, { id: 'B', label: 'Program B' }], avoidMax: 200, goalMax: 120, changeMax: 300, days: [2, 3, 4, 5, 6], minutes: [30, 45, 60, 75, 90], cost: 'about $0.10', sent: 'Sent to Anthropic with this request: your answers here, this conversation so far, your library\'s exercises (names, equipment and muscles), anything saved under My kitchen and, if you start from Program A or B, that program\'s days, exercises, sets and reps. The request and reply are kept in History.' } as const;

export interface DraftForm { goal: string; days: number; minutes: number; equipment: string[]; equipmentNames: string[]; avoid: string; /** Start from Program A or B: the goal then says what should change, and days, minutes and equipment are not asked. */ base?: 'A' | 'B' }

/** The form as one ordinary chat message (the model then calls the draft tool with the same facts); never over the question limit. */
export function draftMessage(f: DraftForm, max = 1000): string {
  if (f.base) { // a change to a program the person has (ADR 178): the model then calls the draft tool with this base and the change as the goal
    const avoidB = f.avoid.trim();
    return [`Change my Program ${f.base}: draft a changed copy of it, starting from Program ${f.base}.`, `What should change: ${f.goal.trim() || 'nothing in particular'}.`, avoidB ? `Things to avoid: ${avoidB}.` : ''].filter(Boolean).join(' ').slice(0, max);
  }
  const head = [`Draft me a ${f.days}-day workout program.`, `Goal: ${f.goal.trim() || 'general fitness'}.`, `About ${f.minutes} minutes a session.`];
  const avoid = f.avoid.trim();
  const tail = avoid ? `Things to avoid: ${avoid}.` : '';
  // The equipment gives way, never the avoid note: it gets what the rest leaves (names dropped first, then ids cut at a comma).
  const room = max - [...head, tail].filter(Boolean).join(' ').length - (f.equipment.length ? 1 : 0);
  let eq = '';
  if (f.equipment.length) {
    const withNames = `Equipment I have (ids): ${f.equipment.join(', ')}${f.equipmentNames.length ? ` (${f.equipmentNames.join(', ')})` : ''}.`;
    const idsOnly = `Equipment I have (ids): ${f.equipment.join(', ')}.`;
    eq = withNames.length <= room ? withNames : idsOnly.length <= room ? idsOnly : (idsOnly.slice(0, Math.max(0, room - 1)).replace(/,[^,]*$/, '') + '.');
    if (eq.length > room) eq = '';
  }
  return [...head, eq, tail].filter(Boolean).join(' ').slice(0, max);
}

/** Whether the next message still revises a card: the Change tap stays in force until a send succeeds, so a failed send (offline, cap, upstream error) can be sent again as the same revision, and a request that was cut off (New conversation) never counts as a draft made. */
export function revisingAfter(before: number | null, sent: { ok: boolean; aborted: boolean }): number | null {
  return sent.aborted ? before : sent.ok ? null : before; // a request that was cut off never clears a Change tapped since
}
/** A card that was saved or discarded can no longer be changed: its Change tap ends, any other stays. */
export function dropRevising(current: number | null, turn: number): number | null {
  return current === turn ? null : current;
}
/** Where focus goes when a card goes away or a send fails: the chat box, or the page heading when the box is disabled (a disabled field cannot take focus, so focus would fall to the body). */
export function chatFocus(boxUsable: boolean): 'box' | 'heading' {
  return boxUsable ? 'box' : 'heading';
}
/** A draft counts toward the three a conversation may make only when its answer arrived and the request was not cut off. */
export function countsAsDraft(sent: { ok: boolean; hasDraft: boolean; aborted: boolean }): boolean {
  return sent.ok && sent.hasDraft && !sent.aborted;
}

/** The equipment the person's library uses (a tick for each), by name; bodyweight first is not forced, the order is the library's names. */
export function equipmentChoices(cfg: { ex?: Record<string, { eq?: string }> }, nameOf: (id: string) => string): { id: string; name: string }[] {
  const ids = new Set<string>();
  for (const info of Object.values(cfg.ex ?? {})) ids.add(info?.eq ?? 'other');
  return [...ids].map(id => ({ id, name: nameOf(id) || id })).sort((a, b) => a.name.localeCompare(b.name)); // sort-ok: names
}

/** What goes with a question besides its text: the card being changed (with its request and `revise: true`) only when the person tapped Change on it, and how many drafts this conversation has made. */
export function askExtra(changing: DraftEvent | undefined, draftsMade: number, catalogIds: readonly string[] = []): { draft?: ProgramDraft; draftRequest?: DraftRequest; revise?: boolean; draftsMade: number; catalogIds?: string[] } {
  return { ...(catalogIds.length ? { catalogIds: catalogIds.slice(-DRAFT_LIMITS.catalogIds) } : {}), ...(changing ? { draft: changing.draft, revise: true, ...(changing.request ? { draftRequest: changing.request } : {}) } : {}), draftsMade };
}

export const MESSAGES = {
  drafting: 'Drafting your program…',
  draftNotSaved: 'Not saved yet. Leaving this page or starting a new conversation loses it.',
  unavailable: 'The assistant is not available right now. That question was not counted.',
  unavailableCounted: 'The assistant stopped before it could answer. That question may have been counted toward today’s limit.',
  off: 'The assistant is switched off.',
  offline: 'The assistant needs a connection. That question was not counted.',
  long: 'This conversation is long enough. Start a new conversation.',
  tooLong: (max: number) => `A question can be up to ${max} characters.`,
} as const;

/** The question box grows with what is typed, up to this many rows, then scrolls. */
export const FIELD_MAX_ROWS = 4;
/** The characters-left count shows only when this few are left (it was always on screen before the restyle). */
export const COUNT_SHOWN_UNDER = 50;
export const countShown = (left: number): boolean => left < COUNT_SHOWN_UNDER;
/** The box's height in px: its text height (`scrollHeight`, which includes the vertical padding) capped at `maxRows` lines of `lineHeight` plus that padding, and never under one row. */
export function fieldHeight(scrollHeight: number, lineHeight: number, padY: number, maxRows = FIELD_MAX_ROWS): number {
  const cap = lineHeight * maxRows + padY;
  return Math.round(Math.min(Math.max(scrollHeight, lineHeight + padY), cap));
}
