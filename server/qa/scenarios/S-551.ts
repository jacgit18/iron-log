import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-551', feature: 'AI assistant', title: 'A finished chat shows up in History, grouped under Today, and is still there after the sheet is closed and the page is reloaded', persona: 'assistant-tester', brief: 'ai-assistant-chat-restyle-history',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. History syncs with the account, so chats from earlier runs may be there: first press "History", and if "Clear all" is shown press it, then "Clear all history", then "Back to the chat". Open the Progress tab, press the round assistant button ("Open the assistant") and press the suggestion "Which exercises have stalled?". Wait for the answer.',
    'Press the "History" button in the sheet header.',
    'Look at the list.',
    'Press "Back to the chat", close the sheet, reload the page, open the assistant again and press "History".',
  ],
  expected: [
    'Step 1: the question and the answer show in the chat. (draft: labels not checked)',
    'Step 2: the sheet stays open and its body swaps to the History list; the chat is not lost.',
    'Step 3: one row under the group "Today": the title "Which exercises have stalled?", a short snippet of the answer and a time; no "Draft" tag; the line "Saved to your account and shown on all your devices. Up to 30 conversations."',
    'Step 4: the sheet opens on the chat (empty, with the suggestions), never on History; after "History" the same row is still under "Today".',
  ],
};

export default scenario;
