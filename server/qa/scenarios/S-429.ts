import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-429', feature: 'AI assistant', title: 'New conversation clears the chat, and leaving the page keeps nothing', persona: 'assistant-tester', brief: 'ai-assistant',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Open the Assistant page (press the round assistant button at the bottom-right). Note there is no "New conversation" button yet.',
    'Press the suggestion "Which exercises have stalled?" and wait for the answer.',
    'Press "New conversation".',
    'Ask the same suggestion again, wait for the answer, press "Back", then press the assistant button again.',
  ],
  expected: [
    'Step 1: no "New conversation" button is shown, and the page shows "Try one of these".',
    'Step 2: the question and answer show, and the button "New conversation" (with a plus icon) appears at the right of the heading row.',
    'Step 3: the conversation is gone, "Try one of these" is back, and the box "Your question" is ready.',
    'Step 4: on the reopened page there is no earlier question or answer (nothing is saved).',
  ],
};

export default scenario;
