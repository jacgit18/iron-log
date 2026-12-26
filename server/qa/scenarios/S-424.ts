import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-424', feature: 'AI assistant', title: 'The Ask chip is on Progress too and opens the same Assistant page', persona: 'assistant-tester', brief: 'ai-assistant',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Open the Progress tab and look for the button "Ask the assistant" (on a wide screen it sits at the top of the overview; on a phone above the first chart).',
    'Press "Ask the assistant".',
  ],
  expected: [
    'Step 1: the button "Ask the assistant" is there.',
    'Step 2: the address ends in #/assistant and the page has the heading "Assistant" and the "Try one of these:" buttons.',
  ],
};

export default scenario;
