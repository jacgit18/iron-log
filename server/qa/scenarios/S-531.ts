import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-531', feature: 'Assistant button', title: 'The old Assistant address opens the Board with no error and no chat', persona: 'assistant-tester', brief: 'ai-assistant-floating-button', edge: true,
  steps: [
    'Open the Progress tab. Replace the end of the address bar with #/assistant and press Enter.',
    'Look at the screen, the tab bar, the address bar and the bottom-right corner.',
    'Press the round assistant button ("Open the assistant").',
  ],
  expected: [
    'Step 1: no error page and no blank screen.',
    'Step 2: the Board tab is selected and the address now ends in #/board/workout; there is no Assistant page and no tab named Assistant, the chat is not open, and the round button is at the bottom-right.',
    'Step 3: the chat opens over the Board with the line "Asking from the Board".',
  ],
};

export default scenario;
