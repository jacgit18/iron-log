import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-437', feature: 'AI assistant', title: 'Draft a program: typing a request without the form works the same way', persona: 'assistant-tester', brief: 'ai-assistant-phase-2',
  steps: [
    'Needs the assistant key set on QA; real model money. In the question box type "Draft me a 3-day full body program, 45 minutes" and press Send.'
  ],
  expected: [
    'Step 1: a card appears exactly as from the form, with 3 days; the assistant adds one short sentence and does not list the exercises in words.'
  ],
};

export default scenario;
