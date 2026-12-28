import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-527', feature: 'Assistant button', title: 'Back, Escape, the scrim and the close button each close the chat, stay on the same screen and return focus to the round button', persona: 'assistant-tester', brief: 'ai-assistant-floating-button',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Open the Program tab and press the round assistant button ("Open the assistant"). Press the browser Back button (or the phone back gesture).',
    'Press the round button again and press Escape on a keyboard.',
    'Press the round button again and tap the dark scrim outside the chat.',
    'Press the round button again and press the chat\'s close button ("Close the assistant").',
    'After each close, look at the tab, the address bar and which control has the focus ring (tab with the keyboard if needed).',
  ],
  expected: [
    'Step 1: the chat closes and you are still on the Program tab (the address still ends in #/program); the browser did not leave the app.',
    'Step 2: the chat closes, same screen.',
    'Step 3: the chat closes, same screen.',
    'Step 4: the chat closes, same screen.',
    'Step 5: after each of the four closes the Program tab and its address are unchanged and the focus is on the round "Open the assistant" button.',
  ],
};

export default scenario;
