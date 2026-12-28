import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-532', feature: 'Assistant button', title: 'Offline, the chat still opens and shows the existing notices and the earlier conversation', persona: 'assistant-tester', brief: 'ai-assistant-floating-button', edge: true,
  steps: [
    'Needs the assistant key set on QA. Open the chat, ask "Which exercises have stalled?" and wait for the answer. Close the chat.',
    'Switch the browser to offline (DevTools Network, Offline) and press the round assistant button.',
    'Look at the conversation and the question box.',
  ],
  expected: [
    'Step 2: the button is still there and the chat opens.',
    'Step 3: the earlier question and answer are readable, the offline notice the old Assistant page showed is shown (draft: exact sentence not checked) and the box and "Send" are disabled.',
  ],
};

export default scenario;
