// Which screen the assistant was asked from, and the starter suggestions that fit it (brief ai-assistant-floating-button, PR 2). Display only: nothing here is sent to the server or the model.
import { SUGGESTIONS } from './assistantView.js';

export interface AssistantContext { screen: string; line: string; suggestions: readonly string[] }

const SCREENS: Readonly<Record<string, { name: string; suggestions: readonly string[] }>> = {
  board: { name: 'the Board', suggestions: ['What is on my program this week?', 'Which exercises have stalled?', 'What did I lift last session for my first exercise today?'] },
  daily: { name: 'Daily', suggestions: ['How has my training gone this week?', 'Is my weekly volume balanced?', 'When did I last train each muscle group?', 'What is left for me to eat today?', 'What am I cooking this week?', 'Plan my lunches and dinners for the week.'] },
  progress: { name: 'Progress', suggestions: ['Which exercises have stalled?', 'What are my recent personal bests?', 'How often have I trained this month?'] },
  program: { name: 'Program', suggestions: ['Is my program balanced across muscle groups?', 'How many sets per week do I do for each muscle?', 'Which exercises in my program have I not logged lately?'] },
  plans: { name: 'Plans', suggestions: ['What does my current program ask of me each week?', 'Is my weekly volume balanced?', 'Which exercises have stalled?'] },
};

/** The line under the chat's title, naming the screen it was opened from; an unknown or missing screen gets the general line and the general suggestions. */
export function assistantContext(tab: string | null | undefined): AssistantContext {
  const s = tab ? SCREENS[tab] : undefined;
  if (!s) return { screen: 'general', line: 'Ask about your training, food or exercises.', suggestions: SUGGESTIONS };
  return { screen: tab!, line: `Asking from ${s.name}`, suggestions: s.suggestions };
}
