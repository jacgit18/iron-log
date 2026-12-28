import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-533', feature: 'Assistant button', title: 'On a real phone the question box stays visible above the keyboard inside the sheet', persona: 'assistant-tester', brief: 'ai-assistant-floating-button', device: true, edge: true,
  steps: [
    'Needs the assistant key set on QA and a real phone. Open the Progress tab, press the round assistant button ("Open the assistant") and ask two questions so the conversation is long.',
    'Tap the box "Your question" so the keyboard opens.',
    'Type a few lines, then close the keyboard and press the chat\'s close button ("Close the assistant").',
  ],
  expected: [
    'Step 2: the box and the "Send" button stay in view above the keyboard; the latest answer is not hidden behind it.',
    'Step 3: typing works, and the chat closes to the screen you started on with the round button focused.',
  ],
};

export default scenario;
