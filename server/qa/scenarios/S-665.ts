import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-665', feature: 'AI assistant', title: 'With nothing planned, the assistant says nothing is planned and invents no meals or ingredients', persona: 'assistant-tester', brief: 'assistant-plan-read', edge: true,
  steps: [
    'Needs the assistant key set on QA. Use an account (or clear the plan) with nothing planned in the next 14 days.',
    'Open the assistant and press "What am I cooking this week?" (Daily list), or type it and press "Send". Then type "What do I need to buy?" and press "Send".',
  ],
  expected: [
    'Step 2: the answers say nothing is planned in that window; no meal, recipe or ingredient is named, and there is no error.',
  ],
};

export default scenario;
