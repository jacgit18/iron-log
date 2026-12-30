import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-424', feature: 'AI assistant', title: 'The round assistant button is on Progress too and opens the same Assistant sheet', persona: 'assistant-tester', brief: 'ai-assistant',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Open the Progress tab and look for the round assistant button at the bottom-right (a gold spark on a dark circle, no words).',
    'Press the assistant button.',
  ],
  expected: [
    'Step 1: the round assistant button is there.',
    'Step 2: the Assistant opens as a sheet over Progress (the address does not change and Progress stays behind it) with the heading "Assistant" and the "Try one of these" rows.',
  ],
};

export default scenario;
