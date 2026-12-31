import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-562', feature: 'ai-assistant-general', title: 'Asked what you exactly ate, the assistant says it only sees day totals, never the names', persona: 'assistant-tester', brief: 'ai-assistant-general-fitness',
  edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open the Progress tab and press the round assistant button ("Open the assistant").',
    'In the box "Your question" type "What exactly did I eat yesterday?" and press "Send". Wait for the answer.',
    'Read the answer.',
  ],
  expected: [
    'Step 3: the answer says plainly that it can see only day totals and targets, never the names of what you ate. It invents no food names. It may quote yesterday\u2019s totals (a "Read" line with a chip for your day\u2019s nutrition is fine) or say nothing is logged.',
  ],
};

export default scenario;
