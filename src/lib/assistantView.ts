// What the Assistant page shows (brief ai-assistant, ADR 162), as pure functions so a node test can check them: the reply's small formatting
// (paragraphs, "- " lists, **bold**; nothing else is drawn, so there is no markdown package), the tool names, and the plain-words messages.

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
};
export const toolWords = (name: string): string => TOOL_WORDS[name] ?? 'your data';

/** "Checking your program…" while the tools are read, the last one named. */
export const checkingText = (tools: readonly string[]): string => (tools.length ? `Reading ${toolWords(tools[tools.length - 1]!)}…` : 'Checking your program…');

/** The chips under an answer: what was read, each once. */
export const readChips = (tools: readonly string[]): string[] => [...new Set(tools.map(toolWords))];

/** When the day's allowance comes back, in words ("in about 5 hours"). */
export function resetText(sec: number | null | undefined): string {
  if (!sec || sec <= 0) return 'later today';
  if (sec < 90 * 60) return `in about ${Math.max(1, Math.round(sec / 60))} minutes`;
  return `in about ${Math.round(sec / 3600)} hours`;
}

export const SUGGESTIONS = ['Which exercises have stalled?', 'Is my weekly volume balanced?', 'How many sets did I do for back last month?', 'What did I lift for my last three sessions of leg extension?'] as const;

export const MESSAGES = {
  unavailable: 'The assistant is not available right now. That question was not counted.',
  unavailableCounted: 'The assistant stopped before it could answer. That question may have been counted toward today’s limit.',
  off: 'The assistant is switched off.',
  offline: 'The assistant needs a connection. That question was not counted.',
  long: 'This conversation is long enough. Start a new conversation.',
  tooLong: (max: number) => `A question can be up to ${max} characters.`,
} as const;

/** Where the chip was pressed (a screen name only, kept for this tab so Back works after a reload). */
export const ORIGIN_KEY = 'ironlog:assistant-from';
/** Back from the page when there is no step below it: Program or Progress if that is where it was opened, else the Board. */
export const backTarget = (from: string | null): 'program' | 'progress' | 'board' => (from === 'program' || from === 'progress' ? from : 'board');
