import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-556', feature: 'AI assistant', title: 'While an answer is on its way, History can be read but a past conversation cannot be opened', persona: 'assistant-tester', brief: 'ai-assistant-chat-restyle-history', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY) and one saved conversation (see S-551). Open the assistant, type a question in the box "Your question" and press "Send".',
    'At once, before the answer shows, press "History". If the answer was too quick, ask a longer question ("Compare my chest, back and leg volume over the last three months") and try again.',
    'Press the saved conversation\'s row.',
    'Press "Back to the chat" and wait for the answer.',
    'Press "History" and press the saved conversation\'s row again.',
  ],
  expected: [
    'Step 2: History opens and lists the saved conversation; reading the list works. (draft: labels not checked)',
    'Step 3: the row cannot be opened; one line says why (an answer is on its way). Nothing is replaced in the chat.',
    'Step 4: your question and its answer arrive in the chat, not lost.',
    'Step 5: the row opens now and the chat shows the past conversation; the one just answered is a second row in History.',
  ],
};

export default scenario;
