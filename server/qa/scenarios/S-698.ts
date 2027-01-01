import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-698', feature: 'AI assistant', title: 'A brand new account can ask a question: the answer says there is nothing to go on yet and invents no lifts', persona: 'new-user', brief: 'ai-assistant', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open the Progress tab, press the round assistant button ("Open the assistant") and tick the box about Anthropic if it is not ticked.',
    'Press the suggestion "Which exercises have stalled?" and wait for the answer.',
    'Read the answer.',
  ],
  expected: [
    'Step 1: the chat opens with "What do you want to know about your training?" and the rows under "Try one of these".',
    'Step 3: the answer says in plain words that no lift is stalled or that nothing is logged yet. It names no exercise, weight or date as this account\'s own, and there is no error.',
  ],
};

export default scenario;
